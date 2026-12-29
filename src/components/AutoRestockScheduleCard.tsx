/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Pause,
  PencilLine,
  Play,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';

export type RestockCoverDays = 30 | 45 | 60;
export type RestockPriority = 'normal' | 'urgente';
export type SafetyBufferPct = 0 | 15 | 25;

export interface AutoRestockScheduleRecord {
  id: string;
  uid?: string;
  ownerId?: string;
  name: string;
  establishmentName: string;
  dayOfMonth: number;
  coverDays: RestockCoverDays;
  blendNames: string[];
  totalTins: number;
  enabled: boolean;
  priority: RestockPriority;
  notes?: string;
  lastRunAt?: string;
  nextRunDate?: string;
  createdAt?: string;
  updatedAt?: string;
  source?: 'cloud' | 'local';
}

export interface AutoRestockScheduleCardProps {
  uid?: string | null;
  emailVerified?: boolean;
  cartas: Array<{ id: string; blends?: string[]; customBlendIds?: string[] }>;
  proposals: Array<{
    id: string;
    status: string;
    xicarasDia: number;
    blends?: string[];
  }>;
  resolveBlendNames: (carta: any) => string[];
  establishmentName: string;
  language?: 'pt' | 'en' | 'es';
  onStatusFeedback?: (type: 'success' | 'error', message: string) => void;
}

interface SalonRestockProfile {
  salonDailyCupsOverride: number | null;
  safetyBufferPct: SafetyBufferPct;
  blendOverrides: Record<string, number>;
}

interface ReplenishmentOrderSnapshot {
  id: string;
  blendNames: string[];
  totalTins: number;
  status: string;
  updatedAtMs: number;
}

interface BlendRunwayInfo {
  blendName: string;
  dailyCups: number;
  baseDailyCups: number;
  estimatedTinsLeft: number;
  daysRemaining: number;
  stockoutMs: number;
  inTransit: boolean;
  isBelowMin: boolean;
  isCritical: boolean;
  suggestedMonthlyTins: number;
}

const CUPS_PER_TIN_250G = 100;
const CRITICAL_DAYS_LIMIT = 7;
const MS_PER_DAY = 86_400_000;
const STORAGE_PREFIX = 'talchapidia_auto_restock_schedules_v1_';
const ORDERS_STORAGE_PREFIX = 'talchapidia_stock_replenishments_v1_';
const THRESHOLD_STORAGE_PREFIX = 'talchapidia_stock_threshold_days_v1_';
const PROFILE_STORAGE_PREFIX = 'talchapidia_restock_profile_v1_';
const COVER_OPTIONS: RestockCoverDays[] = [30, 45, 60];
const THRESHOLD_OPTIONS = [7, 14, 21, 30] as const;
const BUFFER_OPTIONS: SafetyBufferPct[] = [0, 15, 25];

function sanitizeId(raw: string | null | undefined, fallback = 'guest'): string {
  const cleaned = String(raw || '')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 128);
  return cleaned || fallback;
}

function generateScheduleId(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return `ars_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
    }
  } catch {
    // Fallback below
  }
  return `ars_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`.slice(0, 48);
}

function computeNextRunIsoDate(dayOfMonth: number): string {
  const safeDay = Math.max(1, Math.min(28, Math.round(Number(dayOfMonth) || 5)));
  const now = new Date();
  const candidate = new Date(now.getFullYear(), now.getMonth(), safeDay, 9, 0, 0, 0);
  if (candidate.getTime() <= now.getTime()) {
    candidate.setMonth(candidate.getMonth() + 1);
  }
  const yyyy = candidate.getFullYear();
  const mm = String(candidate.getMonth() + 1).padStart(2, '0');
  const dd = String(candidate.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function toMs(val: unknown): number {
  if (!val) return NaN;
  if (val instanceof Date) return val.getTime();
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string') {
    const raw = val.length === 10 ? `${val}T12:00:00` : val;
    const parsed = Date.parse(raw);
    return Number.isNaN(parsed) ? NaN : parsed;
  }
  if (typeof val === 'object') {
    const obj = val as { toDate?: () => Date; seconds?: number };
    if (typeof obj.toDate === 'function') {
      const d = obj.toDate();
      return d instanceof Date && !Number.isNaN(d.getTime()) ? d.getTime() : NaN;
    }
    if (typeof obj.seconds === 'number' && Number.isFinite(obj.seconds)) {
      return obj.seconds * 1000;
    }
  }
  return NaN;
}

function toIsoString(val: unknown): string | undefined {
  if (!val) return undefined;
  if (typeof val === 'string') return val.slice(0, 40);
  const ms = toMs(val);
  if (!Number.isNaN(ms)) return new Date(ms).toISOString().slice(0, 40);
  return undefined;
}

function formatDisplayDate(isoOrDate: string | undefined, language: 'pt' | 'en' | 'es'): string {
  if (!isoOrDate) return '—';
  const locale = language === 'en' ? 'en-US' : language === 'es' ? 'es-ES' : 'pt-BR';
  try {
    const raw = isoOrDate.length === 10 ? `${isoOrDate}T12:00:00` : isoOrDate;
    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleDateString(locale, { day: '2-digit', month: '2-digit', year: 'numeric' });
  } catch {
    return '—';
  }
}

function formatShortDate(ms: number, language: 'pt' | 'en' | 'es'): string {
  const locale = language === 'en' ? 'en-US' : language === 'es' ? 'es-ES' : 'pt-BR';
  try {
    return new Date(ms).toLocaleDateString(locale, { day: '2-digit', month: '2-digit' });
  } catch {
    return '—';
  }
}

function normalizeRecord(
  raw: any,
  fallbackId: string,
  source: 'cloud' | 'local'
): AutoRestockScheduleRecord {
  const dayOfMonth = Math.max(1, Math.min(28, Math.round(Number(raw?.dayOfMonth) || 5)));
  const rawCover = Number(raw?.coverDays);
  const coverDays: RestockCoverDays = rawCover === 45 || rawCover === 60 ? rawCover : 30;
  const blendNames = Array.isArray(raw?.blendNames)
    ? raw.blendNames
        .map((b: unknown) => String(b || '').trim().slice(0, 80))
        .filter(Boolean)
        .slice(0, 20)
    : [];
  const totalTins = Math.max(1, Math.min(500, Math.round(Number(raw?.totalTins) || 2)));
  return {
    id: sanitizeId(String(raw?.id || fallbackId), fallbackId),
    uid: raw?.uid ? String(raw.uid) : undefined,
    ownerId: raw?.ownerId ? String(raw.ownerId) : undefined,
    name: String(raw?.name || 'Reposição Mensal Talchá').trim().slice(0, 120),
    establishmentName: String(raw?.establishmentName || 'Estabelecimento Parceiro')
      .trim()
      .slice(0, 150),
    dayOfMonth,
    coverDays,
    blendNames: blendNames.length > 0 ? blendNames : ['Earl Grey Especial'],
    totalTins,
    enabled: raw?.enabled !== false,
    priority: raw?.priority === 'urgente' ? 'urgente' : 'normal',
    notes: raw?.notes ? String(raw.notes).trim().slice(0, 300) : undefined,
    lastRunAt: toIsoString(raw?.lastRunAt),
    nextRunDate:
      typeof raw?.nextRunDate === 'string' && raw.nextRunDate.trim()
        ? raw.nextRunDate.trim().slice(0, 40)
        : computeNextRunIsoDate(dayOfMonth),
    createdAt: toIsoString(raw?.createdAt),
    updatedAt: toIsoString(raw?.updatedAt),
    source,
  };
}

function normalizeOrder(raw: any, fallbackId: string): ReplenishmentOrderSnapshot {
  return {
    id: sanitizeId(String(raw?.id || fallbackId), fallbackId),
    blendNames: Array.isArray(raw?.blendNames)
      ? raw.blendNames.map((b: unknown) => String(b || '').trim()).filter(Boolean)
      : [],
    totalTins: Math.max(0.5, Number(raw?.totalTins) || 2),
    status: String(raw?.status || 'solicitado'),
    updatedAtMs: toMs(raw?.updatedAt ?? raw?.createdAt ?? raw?.updatedAtIso ?? raw?.createdAtIso),
  };
}

function readLocalSchedules(uid?: string | null): AutoRestockScheduleRecord[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${sanitizeId(uid, 'guest')}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((item, idx) => normalizeRecord(item, `local_ars_${idx}`, 'local'));
  } catch {
    return [];
  }
}

function writeLocalSchedules(uid: string | null | undefined, items: AutoRestockScheduleRecord[]) {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(
      `${STORAGE_PREFIX}${sanitizeId(uid, 'guest')}`,
      JSON.stringify(items.slice(0, 25))
    );
  } catch {
    // Ignore storage quota issues
  }
}

function readLocalOrders(uid?: string | null): ReplenishmentOrderSnapshot[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(`${ORDERS_STORAGE_PREFIX}${sanitizeId(uid, 'guest')}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((item, idx) => normalizeOrder(item, `local_ord_${idx}`));
  } catch {
    return [];
  }
}

function readThresholdDays(uid?: string | null): number {
  if (typeof localStorage === 'undefined') return 14;
  try {
    const raw = Number(localStorage.getItem(`${THRESHOLD_STORAGE_PREFIX}${sanitizeId(uid, 'guest')}`));
    if (THRESHOLD_OPTIONS.includes(raw as (typeof THRESHOLD_OPTIONS)[number])) return raw;
  } catch {
    // Ignore
  }
  return 14;
}

function writeThresholdDays(uid: string | null | undefined, days: number) {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(`${THRESHOLD_STORAGE_PREFIX}${sanitizeId(uid, 'guest')}`, String(days));
  } catch {
    // Ignore
  }
}

function readRestockProfile(uid?: string | null): SalonRestockProfile {
  const fallback: SalonRestockProfile = {
    salonDailyCupsOverride: null,
    safetyBufferPct: 15,
    blendOverrides: {},
  };
  if (typeof localStorage === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(`${PROFILE_STORAGE_PREFIX}${sanitizeId(uid, 'guest')}`);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    const buffer = Number(parsed?.safetyBufferPct);
    const overrideTotal = Number(parsed?.salonDailyCupsOverride);
    const rawOverrides =
      parsed?.blendOverrides && typeof parsed.blendOverrides === 'object'
        ? parsed.blendOverrides
        : {};
    const blendOverrides: Record<string, number> = {};
    for (const [k, v] of Object.entries(rawOverrides)) {
      const n = Math.round(Number(v));
      if (k && Number.isFinite(n) && n >= 1 && n <= 200) {
        blendOverrides[k] = n;
      }
    }
    return {
      salonDailyCupsOverride:
        Number.isFinite(overrideTotal) && overrideTotal >= 5 && overrideTotal <= 1000
          ? Math.round(overrideTotal)
          : null,
      safetyBufferPct: buffer === 0 || buffer === 15 || buffer === 25 ? buffer : 15,
      blendOverrides,
    };
  } catch {
    return fallback;
  }
}

function writeRestockProfile(uid: string | null | undefined, profile: SalonRestockProfile) {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(
      `${PROFILE_STORAGE_PREFIX}${sanitizeId(uid, 'guest')}`,
      JSON.stringify(profile)
    );
  } catch {
    // Ignore
  }
}

export default function AutoRestockScheduleCard({
  uid,
  emailVerified,
  cartas,
  proposals,
  resolveBlendNames,
  establishmentName,
  language = 'pt',
  onStatusFeedback,
}: AutoRestockScheduleCardProps) {
  const localize = useCallback(
    (pt: string, en: string, es: string) =>
      language === 'en' ? en : language === 'es' ? es : pt,
    [language]
  );

  const safeUid = useMemo(() => sanitizeId(uid, 'guest'), [uid]);
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const [schedules, setSchedules] = useState<AutoRestockScheduleRecord[]>(() =>
    readLocalSchedules(uid)
  );
  const [cloudOrders, setCloudOrders] = useState<ReplenishmentOrderSnapshot[]>([]);
  const [ordersTick, setOrdersTick] = useState(0);
  const [minStockDays, setMinStockDays] = useState<number>(() => readThresholdDays(uid));
  const [profile, setProfile] = useState<SalonRestockProfile>(() => readRestockProfile(uid));
  const [showSalonConfig, setShowSalonConfig] = useState(false);

  const [loadingCloud, setLoadingCloud] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Form fields
  const [formName, setFormName] = useState('');
  const [formDay, setFormDay] = useState(5);
  const [formCoverDays, setFormCoverDays] = useState<RestockCoverDays>(30);
  const [formPriority, setFormPriority] = useState<RestockPriority>('normal');
  const [formBlends, setFormBlends] = useState<string[]>([]);
  const [formNotes, setFormNotes] = useState('');

  useEffect(() => {
    setMinStockDays(readThresholdDays(uid));
    setProfile(readRestockProfile(uid));
  }, [uid]);

  const updateProfile = useCallback(
    (patch: Partial<SalonRestockProfile>) => {
      setProfile((prev) => {
        const next: SalonRestockProfile = { ...prev, ...patch };
        writeRestockProfile(uid, next);
        return next;
      });
    },
    [uid]
  );

  const handleMinStockChange = useCallback(
    (days: number) => {
      setMinStockDays(days);
      writeThresholdDays(uid, days);
      try {
        window.dispatchEvent(new CustomEvent('talcha_threshold_changed', { detail: { days } }));
      } catch {
        // Ignore
      }
    },
    [uid]
  );

  const getFirebaseContext = useCallback(() => {
    const bridge = (globalThis as any).__TALCHA_DASHBOARD_BRIDGE__;
    const bridgeFb = bridge?.firebase;
    const db = bridgeFb?.db;
    const authUser = bridgeFb?.auth?.currentUser;
    const authUid = authUser?.uid ? String(authUser.uid) : '';
    const verified =
      typeof emailVerified === 'boolean' ? emailVerified : Boolean(authUser?.emailVerified);
    const canUseCloud =
      Boolean(db && authUid && verified && safeUid !== 'guest') && (!uid || uid === authUid);
    return { bridgeFb, db, authUid, canUseCloud };
  }, [emailVerified, safeUid, uid]);

  // Base demand per blend from approved proposals & active saved menus
  const baseDemandMap = useMemo(() => {
    const map = new Map<string, number>();

    const approved = proposals.filter((p) => p.status === 'aprovada');
    for (const p of approved) {
      const blends = Array.isArray(p.blends) ? p.blends.filter(Boolean) : [];
      if (blends.length === 0) continue;
      const perBlend = Math.max(2, Math.round((Number(p.xicarasDia) || 20) / blends.length));
      for (const b of blends) {
        const clean = String(b).trim().slice(0, 80);
        if (!clean) continue;
        map.set(clean, (map.get(clean) || 0) + perBlend);
      }
    }

    for (const c of cartas.slice(0, 8)) {
      const resolved = resolveBlendNames(c);
      for (const rawName of resolved) {
        const clean = String(rawName || '').trim().slice(0, 80);
        if (!clean || map.has(clean)) continue;
        map.set(clean, 9);
      }
    }

    return map;
  }, [cartas, proposals, resolveBlendNames]);

  const baseSalonTotalDailyCups = useMemo(() => {
    let total = 0;
    for (const v of baseDemandMap.values()) total += v;
    return Math.max(total, baseDemandMap.size > 0 ? 10 : 0);
  }, [baseDemandMap]);

  const effectiveSalonScale = useMemo(() => {
    if (!profile.salonDailyCupsOverride || baseSalonTotalDailyCups <= 0) return 1;
    return Math.max(0.2, Math.min(10, profile.salonDailyCupsOverride / baseSalonTotalDailyCups));
  }, [baseSalonTotalDailyCups, profile.salonDailyCupsOverride]);

  const mergedOrders = useMemo<ReplenishmentOrderSnapshot[]>(() => {
    void ordersTick;
    const localOrders = readLocalOrders(uid);
    const map = new Map<string, ReplenishmentOrderSnapshot>();
    for (const o of localOrders) map.set(o.id, o);
    for (const o of cloudOrders) map.set(o.id, o);
    return Array.from(map.values());
  }, [cloudOrders, ordersTick, uid]);

  // Real consumption + runway per blend reconciling orders & safety buffer
  const blendRunways = useMemo<BlendRunwayInfo[]>(() => {
    const now = Date.now();
    const bufferMultiplier = 1 + profile.safetyBufferPct / 100;
    const out: BlendRunwayInfo[] = [];

    for (const [blendName, baseDaily] of baseDemandMap.entries()) {
      const overrideCups = profile.blendOverrides[blendName];
      const dailyCups = Math.max(
        1,
        Math.round(
          typeof overrideCups === 'number' && overrideCups >= 1
            ? overrideCups
            : baseDaily * effectiveSalonScale
        )
      );

      const normalized = blendName.toLowerCase();
      let totalTinsStock = 0;
      let latestOrderMs = 0;
      let inTransit = false;

      for (const order of mergedOrders) {
        if (order.status === 'cancelado') continue;
        const matches = order.blendNames.some((n) => n.toLowerCase() === normalized);
        if (!matches) continue;
        const shareTins = Math.max(0.5, order.totalTins / Math.max(1, order.blendNames.length));
        if (
          order.status === 'solicitado' ||
          order.status === 'em_separacao' ||
          order.status === 'em_transito'
        ) {
          inTransit = true;
          totalTinsStock += shareTins;
          continue;
        }
        if (!Number.isNaN(order.updatedAtMs) && order.updatedAtMs > latestOrderMs) {
          latestOrderMs = order.updatedAtMs;
        }
        const daysSince = !Number.isNaN(order.updatedAtMs)
          ? Math.max(0, (now - order.updatedAtMs) / MS_PER_DAY)
          : 14;
        const consumedTins = (daysSince * dailyCups) / CUPS_PER_TIN_250G;
        totalTinsStock += Math.max(0, shareTins - consumedTins);
      }

      let daysRemaining: number;
      let estimatedTinsLeft: number;
      if (latestOrderMs === 0 && !inTransit) {
        estimatedTinsLeft = Math.max(
          0.5,
          Number(((dailyCups * 10) / CUPS_PER_TIN_250G).toFixed(1))
        );
        daysRemaining = Math.round(
          (estimatedTinsLeft * CUPS_PER_TIN_250G) / Math.max(1, dailyCups)
        );
      } else {
        estimatedTinsLeft = Math.max(0, Number(totalTinsStock.toFixed(1)));
        daysRemaining = Math.floor(
          (estimatedTinsLeft * CUPS_PER_TIN_250G) / Math.max(1, dailyCups)
        );
      }

      const isBelowMin = daysRemaining < minStockDays;
      const isCritical = !inTransit && daysRemaining < CRITICAL_DAYS_LIMIT;
      const suggestedMonthlyTins = Math.max(
        1,
        Math.ceil(((dailyCups * 30) / CUPS_PER_TIN_250G) * bufferMultiplier)
      );

      out.push({
        blendName,
        dailyCups,
        baseDailyCups: baseDaily,
        estimatedTinsLeft,
        daysRemaining,
        stockoutMs: now + Math.max(0, daysRemaining) * MS_PER_DAY,
        inTransit,
        isBelowMin,
        isCritical,
        suggestedMonthlyTins,
      });
    }

    return out
      .sort((a, b) => {
        if (a.isBelowMin !== b.isBelowMin) return a.isBelowMin ? -1 : 1;
        return a.daysRemaining - b.daysRemaining || b.dailyCups - a.dailyCups;
      })
      .slice(0, 20);
  }, [baseDemandMap, effectiveSalonScale, mergedOrders, minStockDays, profile.blendOverrides, profile.safetyBufferPct]);

  const runwayLookup = useMemo(
    () => new Map(blendRunways.map((r) => [r.blendName.toLowerCase(), r])),
    [blendRunways]
  );

  const lowStockUncovered = useMemo(
    () => blendRunways.filter((r) => r.isBelowMin && !r.inTransit),
    [blendRunways]
  );

  const totalSalonDailyCups = useMemo(
    () => blendRunways.reduce((sum, r) => sum + r.dailyCups, 0),
    [blendRunways]
  );

  const totalMonthlyTinsNeeded = useMemo(() => {
    if (blendRunways.length === 0) return 0;
    const bufferMultiplier = 1 + profile.safetyBufferPct / 100;
    return Math.max(
      1,
      Math.ceil(((totalSalonDailyCups * 30) / CUPS_PER_TIN_250G) * bufferMultiplier)
    );
  }, [blendRunways.length, profile.safetyBufferPct, totalSalonDailyCups]);

  const estimateTinsForBlends = useCallback(
    (selectedBlends: string[], coverDays: RestockCoverDays) => {
      if (selectedBlends.length === 0) return 1;
      const bufferMultiplier = 1 + profile.safetyBufferPct / 100;
      const totalCups = selectedBlends.reduce((sum, name) => {
        const info = runwayLookup.get(name.toLowerCase());
        return sum + (info?.dailyCups || 9) * coverDays;
      }, 0);
      return Math.max(
        1,
        Math.min(500, Math.ceil((totalCups / CUPS_PER_TIN_250G) * bufferMultiplier))
      );
    },
    [profile.safetyBufferPct, runwayLookup]
  );

  const estimatedFormTins = useMemo(
    () => estimateTinsForBlends(formBlends, formCoverDays),
    [estimateTinsForBlends, formBlends, formCoverDays]
  );

  const fetchCloudData = useCallback(async () => {
    const localItems = readLocalSchedules(uid);
    const { bridgeFb, db, authUid, canUseCloud } = getFirebaseContext();
    if (!canUseCloud) {
      if (mountedRef.current) setSchedules(localItems);
      return;
    }

    if (mountedRef.current) setLoadingCloud(true);
    try {
      const [schedSnap, ordersSnap] = await Promise.all([
        getDocs(
          query(
            collection(db, 'auto_restock_schedules'),
            where('ownerId', '==', authUid),
            where('uid', '==', authUid),
            limit(25)
          )
        ),
        getDocs(
          query(
            collection(db, 'stock_replenishments'),
            where('ownerId', '==', authUid),
            where('uid', '==', authUid),
            limit(50)
          )
        ).catch(() => null),
      ]);

      const mergedSched = new Map<string, AutoRestockScheduleRecord>();
      for (const item of localItems) mergedSched.set(item.id, item);
      for (const docSnap of schedSnap.docs) {
        mergedSched.set(docSnap.id, normalizeRecord(docSnap.data(), docSnap.id, 'cloud'));
      }
      const nextList = Array.from(mergedSched.values()).sort((a, b) =>
        (a.nextRunDate || '').localeCompare(b.nextRunDate || '')
      );
      writeLocalSchedules(uid, nextList);

      if (mountedRef.current) {
        setSchedules(nextList);
        if (ordersSnap) {
          setCloudOrders(ordersSnap.docs.map((d) => normalizeOrder(d.data(), d.id)));
        }
      }
    } catch (err) {
      if (typeof bridgeFb?.handleFirestoreError === 'function') {
        try {
          bridgeFb.handleFirestoreError(
            err,
            bridgeFb?.OperationType?.LIST || 'list',
            'auto_restock_schedules'
          );
        } catch {
          // Safe structured error logging
        }
      }
      if (mountedRef.current) setSchedules(localItems);
    } finally {
      if (mountedRef.current) setLoadingCloud(false);
    }
  }, [getFirebaseContext, uid]);

  useEffect(() => {
    void fetchCloudData();
  }, [fetchCloudData]);

  // Keep synced with LowStockAlertBanner & HistoricoPedidosDashboard
  useEffect(() => {
    const onOrderRecorded = () => setOrdersTick((t) => t + 1);
    const onThresholdChanged = (evt: Event) => {
      const days = Number((evt as CustomEvent)?.detail?.days);
      if (THRESHOLD_OPTIONS.includes(days as (typeof THRESHOLD_OPTIONS)[number])) {
        setMinStockDays(days);
      }
    };
    const onPrefillSchedule = (evt: Event) => {
      const detail = (evt as CustomEvent)?.detail;
      const incomingBlends = Array.isArray(detail?.blendNames)
        ? detail.blendNames.map((b: unknown) => String(b || '').trim()).filter(Boolean).slice(0, 20)
        : [];
      const hasCritical = Boolean(detail?.hasCritical);
      const suggestedDay = Math.max(1, Math.min(28, Number(new Date().getDate()) || 5));

      setEditingId(null);
      setFormName(
        hasCritical
          ? localize(
              'Reposição Prioritária · Estoque Mínimo',
              'Priority Restock · Minimum Stock',
              'Reposición Prioritaria · Stock Mínimo'
            )
          : localize(
              'Reposição Mensal por Consumo do Salão',
              'Monthly Salon Consumption Restock',
              'Reposición Mensual por Consumo'
            )
      );
      setFormDay(suggestedDay);
      setFormCoverDays(30);
      setFormPriority(hasCritical ? 'urgente' : 'normal');
      setFormBlends(
        incomingBlends.length > 0
          ? incomingBlends
          : lowStockUncovered.slice(0, 8).map((r) => r.blendName)
      );
      setFormNotes(
        localize(
          `Baseada em alerta de estoque mínimo (${detail?.thresholdDays || minStockDays}d)`,
          `Based on minimum stock alert (${detail?.thresholdDays || minStockDays}d)`,
          `Basada en alerta de stock mínimo (${detail?.thresholdDays || minStockDays}d)`
        )
      );
      setFormOpen(true);
    };

    window.addEventListener('talcha_replenishment_recorded', onOrderRecorded);
    window.addEventListener('storage', onOrderRecorded);
    window.addEventListener('talcha_threshold_changed', onThresholdChanged);
    window.addEventListener('talcha_low_stock_schedule_prefill', onPrefillSchedule);
    return () => {
      window.removeEventListener('talcha_replenishment_recorded', onOrderRecorded);
      window.removeEventListener('storage', onOrderRecorded);
      window.removeEventListener('talcha_threshold_changed', onThresholdChanged);
      window.removeEventListener('talcha_low_stock_schedule_prefill', onPrefillSchedule);
    };
  }, [localize, lowStockUncovered, minStockDays]);

  const openCreateForm = () => {
    setEditingId(null);
    setFormName(
      localize('Reposição Mensal do Salão', 'Monthly Salon Restock', 'Reposición Mensual del Salón')
    );
    setFormDay(5);
    setFormCoverDays(30);
    setFormPriority('normal');
    setFormBlends(blendRunways.slice(0, 6).map((d) => d.blendName));
    setFormNotes('');
    setFormOpen(true);
  };

  const openFromLowStockAlerts = () => {
    if (lowStockUncovered.length === 0) {
      openCreateForm();
      return;
    }
    const hasCritical = lowStockUncovered.some((r) => r.isCritical);
    setEditingId(null);
    setFormName(
      hasCritical
        ? localize(
            'Reposição Prioritária · Estoque Mínimo',
            'Priority Restock · Minimum Stock',
            'Reposición Prioritaria · Stock Mínimo'
          )
        : localize(
            'Reposição Automática · Alerta de Estoque',
            'Auto-Restock · Low Stock Alert',
            'Reposición Automática · Alerta'
          )
    );
    setFormDay(Math.max(1, Math.min(28, new Date().getDate())));
    setFormCoverDays(30);
    setFormPriority(hasCritical ? 'urgente' : 'normal');
    setFormBlends(lowStockUncovered.slice(0, 20).map((r) => r.blendName));
    setFormNotes(
      localize(
        `Alerta ativo (<${minStockDays}d) · margem +${profile.safetyBufferPct}%`,
        `Active alert (<${minStockDays}d) · buffer +${profile.safetyBufferPct}%`,
        `Alerta activa (<${minStockDays}d) · margen +${profile.safetyBufferPct}%`
      )
    );
    setFormOpen(true);
  };

  const openEditForm = (item: AutoRestockScheduleRecord) => {
    setEditingId(item.id);
    setFormName(item.name);
    setFormDay(item.dayOfMonth);
    setFormCoverDays(item.coverDays);
    setFormPriority(item.priority);
    setFormBlends(item.blendNames);
    setFormNotes(item.notes || '');
    setFormOpen(true);
  };

  const toggleBlendSelection = (blendName: string) => {
    setFormBlends((prev) => {
      if (prev.includes(blendName)) {
        return prev.length > 1 ? prev.filter((b) => b !== blendName) : prev;
      }
      if (prev.length >= 20) return prev;
      return [...prev, blendName];
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;

    const cleanName = formName.trim().slice(0, 120);
    const cleanVenue = (establishmentName || 'Estabelecimento Parceiro').trim().slice(0, 150);
    const cleanBlends = formBlends
      .map((b) => b.trim().slice(0, 80))
      .filter(Boolean)
      .slice(0, 20);
    const safeDay = Math.max(1, Math.min(28, Math.round(Number(formDay) || 5)));

    const selectedDailyCups = cleanBlends.reduce(
      (sum, name) => sum + (runwayLookup.get(name.toLowerCase())?.dailyCups || 9),
      0
    );
    const metaTag = `${selectedDailyCups} xíc/d · mín ${minStockDays}d · +${profile.safetyBufferPct}%`;
    const userNote = formNotes.trim();
    const safeNotes = (userNote.includes('xíc/d') ? userNote : [userNote, metaTag].filter(Boolean).join(' · ')).slice(0, 300);

    if (!cleanName || cleanBlends.length === 0) {
      onStatusFeedback?.(
        'error',
        localize(
          'Informe um nome e selecione ao menos um blend.',
          'Provide a name and select at least one blend.',
          'Indique un nombre y seleccione al menos un blend.'
        )
      );
      return;
    }

    const totalTins = estimateTinsForBlends(cleanBlends, formCoverDays);
    const nextRunDate = computeNextRunIsoDate(safeDay);
    const nowIso = new Date().toISOString();
    const id = editingId || generateScheduleId();
    const existing = editingId ? schedules.find((s) => s.id === editingId) : null;

    setSaving(true);
    const { bridgeFb, db, authUid, canUseCloud } = getFirebaseContext();
    let savedSource: 'cloud' | 'local' = 'local';

    if (canUseCloud) {
      const payloadBase: Record<string, any> = {
        name: cleanName,
        establishmentName: cleanVenue,
        dayOfMonth: safeDay,
        coverDays: formCoverDays,
        blendNames: cleanBlends,
        totalTins,
        enabled: existing ? existing.enabled : true,
        priority: formPriority,
        nextRunDate,
        updatedAt: serverTimestamp(),
      };
      if (safeNotes) payloadBase.notes = safeNotes;
      if (existing?.lastRunAt) payloadBase.lastRunAt = existing.lastRunAt.slice(0, 40);

      try {
        const ref = doc(db, 'auto_restock_schedules', id);
        if (existing && existing.source === 'cloud') {
          await updateDoc(ref, payloadBase);
        } else {
          await setDoc(ref, {
            id,
            uid: authUid,
            ownerId: authUid,
            ...payloadBase,
            createdAt: serverTimestamp(),
          });
        }
        savedSource = 'cloud';
      } catch (err) {
        if (typeof bridgeFb?.handleFirestoreError === 'function') {
          try {
            bridgeFb.handleFirestoreError(
              err,
              existing?.source === 'cloud'
                ? bridgeFb?.OperationType?.UPDATE || 'update'
                : bridgeFb?.OperationType?.CREATE || 'create',
              `auto_restock_schedules/${id}`
            );
          } catch {
            // Safe error logging
          }
        }
      }
    }

    const record: AutoRestockScheduleRecord = {
      id,
      uid: canUseCloud ? authUid : undefined,
      ownerId: canUseCloud ? authUid : undefined,
      name: cleanName,
      establishmentName: cleanVenue,
      dayOfMonth: safeDay,
      coverDays: formCoverDays,
      blendNames: cleanBlends,
      totalTins,
      enabled: existing ? existing.enabled : true,
      priority: formPriority,
      notes: safeNotes || undefined,
      lastRunAt: existing?.lastRunAt,
      nextRunDate,
      createdAt: existing?.createdAt || nowIso,
      updatedAt: nowIso,
      source: savedSource,
    };

    const nextList = editingId
      ? schedules.map((s) => (s.id === id ? record : s))
      : [record, ...schedules];
    writeLocalSchedules(uid, nextList);
    if (mountedRef.current) {
      setSchedules(nextList);
      setFormOpen(false);
      setEditingId(null);
      setSaving(false);
    }
    try {
      window.dispatchEvent(new CustomEvent('talcha_automation_rules_dirty', { detail: { source: 'auto_restock_schedules', action: 'save' } }));
    } catch {}

    onStatusFeedback?.(
      'success',
      editingId
        ? localize(
            `Agenda "${cleanName}" atualizada (${totalTins} latas/ciclo).`,
            `Schedule "${cleanName}" updated (${totalTins} tins/cycle).`,
            `Agenda "${cleanName}" actualizada (${totalTins} latas/ciclo).`
          )
        : localize(
            `Reposição mensal "${cleanName}" agendada (${totalTins} latas · ${formCoverDays}d).`,
            `Monthly restock "${cleanName}" scheduled (${totalTins} tins · ${formCoverDays}d).`,
            `Reposición mensual "${cleanName}" programada (${totalTins} latas · ${formCoverDays}d).`
          )
    );
  };

  const handleToggleEnabled = async (item: AutoRestockScheduleRecord) => {
    if (busyId) return;
    setBusyId(item.id);
    const nextEnabled = !item.enabled;
    const { bridgeFb, db, canUseCloud } = getFirebaseContext();

    if (canUseCloud && item.source === 'cloud') {
      try {
        await updateDoc(doc(db, 'auto_restock_schedules', item.id), {
          enabled: nextEnabled,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        if (typeof bridgeFb?.handleFirestoreError === 'function') {
          try {
            bridgeFb.handleFirestoreError(
              err,
              bridgeFb?.OperationType?.UPDATE || 'update',
              `auto_restock_schedules/${item.id}`
            );
          } catch {
            // Logged safely
          }
        }
      }
    }

    const nextList = schedules.map((s) =>
      s.id === item.id
        ? { ...s, enabled: nextEnabled, updatedAt: new Date().toISOString() }
        : s
    );
    writeLocalSchedules(uid, nextList);
    if (mountedRef.current) {
      setSchedules(nextList);
      setBusyId(null);
    }
    try {
      window.dispatchEvent(new CustomEvent('talcha_automation_rules_dirty', { detail: { source: 'auto_restock_schedules', action: 'toggle' } }));
    } catch {}
    onStatusFeedback?.(
      'success',
      nextEnabled
        ? localize(`Agenda "${item.name}" reativada.`, `Schedule "${item.name}" resumed.`, `Agenda "${item.name}" reactivada.`)
        : localize(`Agenda "${item.name}" pausada.`, `Schedule "${item.name}" paused.`, `Agenda "${item.name}" pausada.`)
    );
  };

  const handleDelete = async (item: AutoRestockScheduleRecord) => {
    if (busyId) return;
    setBusyId(item.id);
    const { bridgeFb, db, canUseCloud } = getFirebaseContext();

    if (canUseCloud && item.source === 'cloud') {
      try {
        await deleteDoc(doc(db, 'auto_restock_schedules', item.id));
      } catch (err) {
        if (typeof bridgeFb?.handleFirestoreError === 'function') {
          try {
            bridgeFb.handleFirestoreError(
              err,
              bridgeFb?.OperationType?.DELETE || 'delete',
              `auto_restock_schedules/${item.id}`
            );
          } catch {
            // Logged safely
          }
        }
      }
    }

    const nextList = schedules.filter((s) => s.id !== item.id);
    writeLocalSchedules(uid, nextList);
    if (mountedRef.current) {
      setSchedules(nextList);
      setBusyId(null);
    }
    try {
      window.dispatchEvent(new CustomEvent('talcha_automation_rules_dirty', { detail: { source: 'auto_restock_schedules', action: 'delete' } }));
    } catch {}
    onStatusFeedback?.(
      'success',
      localize(`Agenda "${item.name}" removida.`, `Schedule "${item.name}" deleted.`, `Agenda "${item.name}" eliminada.`)
    );
  };

  const handleExecuteNow = async (item: AutoRestockScheduleRecord) => {
    if (busyId) return;
    const recorder = (globalThis as any).__TALCHA_RECORD_REPLENISHMENT__;
    if (typeof recorder !== 'function') {
      onStatusFeedback?.(
        'error',
        localize(
          'Histórico de pedidos indisponível no momento.',
          'Order history is currently unavailable.',
          'El historial de pedidos no está disponible.'
        )
      );
      return;
    }

    setBusyId(item.id);
    const nowIso = new Date().toISOString().slice(0, 40);
    const nextRunDate = computeNextRunIsoDate(item.dayOfMonth);
    try {
      await recorder({
        establishmentName: item.establishmentName || establishmentName || 'Parceiro B2B',
        blendNames: item.blendNames,
        totalTins: item.totalTins,
        priority: item.priority,
        notes: [
          `Auto-restock (${item.name}, ${item.coverDays}d)`,
          item.notes || '',
        ]
          .filter(Boolean)
          .join(' — ')
          .slice(0, 300),
      });

      const { bridgeFb, db, canUseCloud } = getFirebaseContext();
      if (canUseCloud && item.source === 'cloud') {
        try {
          await updateDoc(doc(db, 'auto_restock_schedules', item.id), {
            lastRunAt: nowIso,
            nextRunDate,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          if (typeof bridgeFb?.handleFirestoreError === 'function') {
            try {
              bridgeFb.handleFirestoreError(
                err,
                bridgeFb?.OperationType?.UPDATE || 'update',
                `auto_restock_schedules/${item.id}`
              );
            } catch {
              // Logged safely
            }
          }
        }
      }

      const nextList = schedules.map((s) =>
        s.id === item.id
          ? { ...s, lastRunAt: nowIso, nextRunDate, updatedAt: nowIso }
          : s
      );
      writeLocalSchedules(uid, nextList);
      if (mountedRef.current) setSchedules(nextList);

      try {
        window.dispatchEvent(new CustomEvent('talcha_replenishment_recorded'));
      } catch {
        // Ignore
      }

      onStatusFeedback?.(
        'success',
        localize(
          `Pedido de reposição gerado (${item.totalTins} latas · ${item.blendNames.length} blends).`,
          `Replenishment order created (${item.totalTins} tins · ${item.blendNames.length} blends).`,
          `Pedido de reposición creado (${item.totalTins} latas · ${item.blendNames.length} blends).`
        )
      );
    } catch {
      onStatusFeedback?.(
        'error',
        localize(
          'Não foi possível executar a reposição agora.',
          'Could not execute replenishment right now.',
          'No fue posible ejecutar la reposición ahora.'
        )
      );
    } finally {
      if (mountedRef.current) setBusyId(null);
    }
  };

  const activeSchedules = useMemo(() => schedules.filter((s) => s.enabled), [schedules]);
  const nextScheduledRun = useMemo(() => {
    const sorted = activeSchedules
      .map((s) => s.nextRunDate)
      .filter((d): d is string => Boolean(d))
      .sort();
    return sorted[0];
  }, [activeSchedules]);

  return (
    <section
      id="dashboard-auto-restock-anchor"
      className="rounded-2xl border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#1E1A16] shadow-sm overflow-hidden"
    >
      {/* Header */}
      <div className="px-5 py-4 border-b border-[#EFE6D8] dark:border-[#2F2720] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#FAF4E8] dark:bg-[#2A2218] border border-[#E6D5BA] dark:border-[#4A3B28] flex items-center justify-center shrink-0">
            <CalendarClock className="w-5 h-5 text-[#8B2635] dark:text-[#F3D78E]" />
          </div>
          <div>
            <h3 className="font-serif text-base sm:text-lg font-bold text-[#1E1B18] dark:text-[#FAF8F5] leading-tight">
              {localize(
                'Reposição Mensal por Consumo do Salão',
                'Monthly Auto-Restock from Salon Consumption',
                'Reposición Mensual por Consumo del Salón'
              )}
            </h3>
            <p className="text-xs text-[#6B6256] dark:text-[#B5AA9A] mt-0.5 tabular-nums">
              {localize(
                `${activeSchedules.length} agenda(s) ativa(s) · rendimento 100 xícaras/lata (250g) · alerta mínimo: ${minStockDays} dias`,
                `${activeSchedules.length} active schedule(s) · 100 cups/tin (250g) · min stock alert: ${minStockDays} days`,
                `${activeSchedules.length} agenda(s) activa(s) · 100 tazas/lata (250g) · alerta mínima: ${minStockDays} días`
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowSalonConfig((v) => !v)}
            className="min-h-[40px] px-3 rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#1A1613] hover:bg-[#FAF4E8] dark:hover:bg-[#261E14] text-xs font-semibold text-[#1E1B18] dark:text-[#FAF8F5] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <PencilLine className="w-3.5 h-3.5 text-[#C68A36]" />
            <span>{localize('Média do salão', 'Salon avg', 'Promedio salón')}</span>
          </button>
          <button
            type="button"
            onClick={() => void fetchCloudData()}
            disabled={loadingCloud}
            className="min-h-[40px] px-3 rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#1A1613] hover:bg-[#FAF4E8] dark:hover:bg-[#261E14] text-xs font-semibold text-[#5C564D] dark:text-[#C7BFB2] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            title={localize('Atualizar agendas e estoque', 'Refresh schedules and stock', 'Actualizar')}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingCloud ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">
              {localize('Atualizar', 'Refresh', 'Actualizar')}
            </span>
          </button>
          <button
            type="button"
            onClick={openCreateForm}
            className="min-h-[40px] px-4 rounded-lg bg-[#8B2635] hover:bg-[#6E1D28] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>
              {localize('Nova Agenda Mensal', 'New Monthly Schedule', 'Nueva Agenda Mensual')}
            </span>
          </button>
        </div>
      </div>

      {/* Operational KPI strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#EFE6D8] dark:divide-[#2F2720] bg-[#FCF9F4] dark:bg-[#181411] border-b border-[#EFE6D8] dark:border-[#2F2720] tabular-nums">
        <div className="px-4 py-3">
          <span className="block text-[10px] font-bold uppercase tracking-wider text-[#70675A] dark:text-[#A89E90]">
            {localize('Consumo médio do salão', 'Avg salon consumption', 'Consumo medio salón')}
          </span>
          <span className="block text-sm sm:text-base font-bold text-[#1E1B18] dark:text-[#FAF8F5] mt-0.5">
            {totalSalonDailyCups} {localize('xíc./dia', 'cups/day', 'tz/día')}
          </span>
          <span className="block text-[11px] text-[#6B6256] dark:text-[#B5AA9A]">
            {totalSalonDailyCups * 30} {localize('xíc./mês', 'cups/mo', 'tz/mes')}
          </span>
        </div>

        <div className="px-4 py-3">
          <span className="block text-[10px] font-bold uppercase tracking-wider text-[#70675A] dark:text-[#A89E90]">
            {localize('Demanda mensal estimada', 'Est. monthly volume', 'Volumen mensual est.')}
          </span>
          <span className="block text-sm sm:text-base font-bold text-[#1E1B18] dark:text-[#FAF8F5] mt-0.5">
            {totalMonthlyTinsNeeded} {localize('latas 250g', 'tins 250g', 'latas 250g')}
          </span>
          <span className="block text-[11px] text-[#6B6256] dark:text-[#B5AA9A]">
            {localize(
              `margem de segurança +${profile.safetyBufferPct}%`,
              `safety buffer +${profile.safetyBufferPct}%`,
              `margen seguridad +${profile.safetyBufferPct}%`
            )}
          </span>
        </div>

        <div className="px-4 py-3">
          <span className="block text-[10px] font-bold uppercase tracking-wider text-[#70675A] dark:text-[#A89E90]">
            {localize('Abaixo do estoque mínimo', 'Below min stock', 'Bajo stock mínimo')}
          </span>
          <span
            className={`block text-sm sm:text-base font-bold mt-0.5 ${
              lowStockUncovered.length > 0
                ? 'text-[#8B2635] dark:text-[#F3A1AD]'
                : 'text-[#2D6A4F] dark:text-[#74C69D]'
            }`}
          >
            {lowStockUncovered.length}{' '}
            {lowStockUncovered.length === 1
              ? localize('blend', 'blend', 'blend')
              : localize('blends', 'blends', 'blends')}
          </span>
          <span className="block text-[11px] text-[#6B6256] dark:text-[#B5AA9A]">
            {localize(`limite: <${minStockDays} dias`, `threshold: <${minStockDays} days`, `límite: <${minStockDays} días`)}
          </span>
        </div>

        <div className="px-4 py-3">
          <span className="block text-[10px] font-bold uppercase tracking-wider text-[#70675A] dark:text-[#A89E90]">
            {localize('Próximo envio agendado', 'Next scheduled run', 'Próximo envío')}
          </span>
          <span className="block text-sm sm:text-base font-bold text-[#1E1B18] dark:text-[#FAF8F5] mt-0.5">
            {nextScheduledRun ? formatDisplayDate(nextScheduledRun, language) : '—'}
          </span>
          <span className="block text-[11px] text-[#6B6256] dark:text-[#B5AA9A]">
            {activeSchedules.length > 0
              ? localize(
                  `${activeSchedules.length} agenda(s) ativa(s)`,
                  `${activeSchedules.length} active`,
                  `${activeSchedules.length} activa(s)`
                )
              : localize('sem agenda ativa', 'no active schedule', 'sin agenda')}
          </span>
        </div>
      </div>

      {/* Collapsible Salon Average Consumption & Min Stock Config */}
      {showSalonConfig && (
        <div className="px-5 py-4 bg-[#FAF6EE] dark:bg-[#191511] border-b border-[#EFE6D8] dark:border-[#2F2720] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-[#8B2635] dark:text-[#F3D78E]">
              {localize(
                'Calibrar consumo médio do salão & alerta de estoque mínimo',
                'Calibrate salon average consumption & min stock alert',
                'Calibrar consumo medio y alerta de stock mínimo'
              )}
            </span>
            <button
              type="button"
              onClick={() =>
                updateProfile({ salonDailyCupsOverride: null, blendOverrides: {}, safetyBufferPct: 15 })
              }
              className="text-xs font-semibold text-[#70675A] hover:text-[#8B2635] dark:text-[#A89E90] cursor-pointer"
            >
              {localize('Restaurar automático', 'Reset auto', 'Restaurar')}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 tabular-nums">
            <label className="block">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-[#70675A] dark:text-[#A89E90] mb-1">
                {localize('Média do salão (xíc./dia)', 'Salon avg (cups/day)', 'Promedio salón (tz/día)')}
              </span>
              <input
                type="number"
                min={5}
                max={1000}
                value={profile.salonDailyCupsOverride ?? baseSalonTotalDailyCups}
                onChange={(e) => {
                  const val = Math.round(Number(e.target.value));
                  if (Number.isFinite(val) && val >= 5 && val <= 1000) {
                    updateProfile({ salonDailyCupsOverride: val });
                  }
                }}
                className="w-full min-h-[40px] px-3 rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#221D18] text-sm text-[#1E1B18] dark:text-[#FAF8F5] focus:outline-none focus:border-[#8B2635]"
              />
            </label>

            <div>
              <span className="block text-[11px] font-bold uppercase tracking-wider text-[#70675A] dark:text-[#A89E90] mb-1">
                {localize('Estoque mínimo (alerta)', 'Min stock threshold', 'Stock mínimo (alerta)')}
              </span>
              <div className="grid grid-cols-4 gap-1 rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#221D18] p-0.5">
                {THRESHOLD_OPTIONS.map((days) => (
                  <button
                    key={days}
                    type="button"
                    onClick={() => handleMinStockChange(days)}
                    className={`min-h-[36px] rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                      minStockDays === days
                        ? 'bg-[#8B2635] text-white'
                        : 'text-[#5C564D] dark:text-[#C7BFB2] hover:bg-[#FAF4E8] dark:hover:bg-[#2A2218]'
                    }`}
                  >
                    {days}d
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="block text-[11px] font-bold uppercase tracking-wider text-[#70675A] dark:text-[#A89E90] mb-1">
                {localize('Margem sazonal / reserva', 'Safety buffer', 'Margen de seguridad')}
              </span>
              <div className="grid grid-cols-3 gap-1 rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#221D18] p-0.5">
                {BUFFER_OPTIONS.map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => updateProfile({ safetyBufferPct: pct })}
                    className={`min-h-[36px] rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                      profile.safetyBufferPct === pct
                        ? 'bg-[#8B2635] text-white'
                        : 'text-[#5C564D] dark:text-[#C7BFB2] hover:bg-[#FAF4E8] dark:hover:bg-[#2A2218]'
                    }`}
                  >
                    +{pct}%
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Proactive Low-Stock Suggestion Bar */}
      {lowStockUncovered.length > 0 && !formOpen && (
        <div className="px-5 py-3 bg-[#FFF8F1] dark:bg-[#261B16] border-b border-[#EFE0D0] dark:border-[#422E24] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
          <div className="flex items-start gap-2.5 min-w-0">
            <AlertTriangle className="w-4 h-4 text-[#8B2635] dark:text-[#F3D78E] shrink-0 mt-0.5" />
            <p className="text-xs text-[#4C342B] dark:text-[#EED9C4] tabular-nums">
              {localize(
                `${lowStockUncovered.length} blend(s) abaixo do mínimo de ${minStockDays} dias (${lowStockUncovered.slice(0, 3).map((b) => `${b.blendName} ${b.daysRemaining}d`).join(', ')}${lowStockUncovered.length > 3 ? '…' : ''}).`,
                `${lowStockUncovered.length} blend(s) below the ${minStockDays}-day minimum (${lowStockUncovered.slice(0, 3).map((b) => `${b.blendName} ${b.daysRemaining}d`).join(', ')}${lowStockUncovered.length > 3 ? '…' : ''}).`,
                `${lowStockUncovered.length} blend(s) bajo el mínimo de ${minStockDays} días.`
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={openFromLowStockAlerts}
            className="min-h-[38px] px-3.5 rounded-lg border border-[#8B2635]/40 bg-white dark:bg-[#1E1714] hover:bg-[#8B2635] hover:text-white text-xs font-semibold text-[#8B2635] dark:text-[#F3D78E] inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
          >
            <CalendarClock className="w-3.5 h-3.5" />
            <span>
              {localize('Agendar blends em alerta', 'Schedule flagged blends', 'Agendar alertas')}
            </span>
          </button>
        </div>
      )}

      {/* Create / Edit Form */}
      {formOpen && (
        <form
          onSubmit={handleSave}
          className="px-5 py-4 bg-[#FCF8F1] dark:bg-[#191511] border-b border-[#EFE6D8] dark:border-[#2F2720] space-y-4"
        >
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold text-[#1E1B18] dark:text-[#FAF8F5]">
              {editingId
                ? localize('Editar Agenda de Reposição', 'Edit Restock Schedule', 'Editar Agenda')
                : localize('Configurar Nova Agenda Mensal', 'Configure Monthly Schedule', 'Configurar Nueva Agenda')}
            </h4>
            <button
              type="button"
              onClick={() => {
                setFormOpen(false);
                setEditingId(null);
              }}
              className="w-10 h-10 rounded-lg inline-flex items-center justify-center text-[#70675A] hover:text-[#8B2635] hover:bg-[#8B2635]/10 cursor-pointer"
              aria-label={localize('Fechar formulário', 'Close form', 'Cerrar formulario')}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <label className="block sm:col-span-2">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-[#70675A] dark:text-[#A89E90] mb-1">
                {localize('Nome da agenda', 'Schedule name', 'Nombre de la agenda')}
              </span>
              <input
                type="text"
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                maxLength={120}
                required
                className="w-full min-h-[40px] px-3 rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#221D18] text-sm text-[#1E1B18] dark:text-[#FAF8F5] focus:outline-none focus:border-[#8B2635]"
                placeholder={localize('Ex.: Reposição Salão Principal', 'e.g. Main Dining Restock', 'Ej.: Reposición Salón')}
              />
            </label>

            <label className="block">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-[#70675A] dark:text-[#A89E90] mb-1">
                {localize('Dia do mês (1–28)', 'Day of month (1–28)', 'Día del mes (1–28)')}
              </span>
              <input
                type="number"
                min={1}
                max={28}
                value={formDay}
                onChange={(e) =>
                  setFormDay(Math.max(1, Math.min(28, Number(e.target.value) || 1)))
                }
                className="w-full min-h-[40px] px-3 rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#221D18] text-sm text-[#1E1B18] dark:text-[#FAF8F5] tabular-nums focus:outline-none focus:border-[#8B2635]"
              />
            </label>

            <label className="block">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-[#70675A] dark:text-[#A89E90] mb-1">
                {localize('Cobertura', 'Coverage', 'Cobertura')}
              </span>
              <select
                value={formCoverDays}
                onChange={(e) => setFormCoverDays(Number(e.target.value) as RestockCoverDays)}
                className="w-full min-h-[40px] px-3 rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#221D18] text-sm text-[#1E1B18] dark:text-[#FAF8F5] focus:outline-none focus:border-[#8B2635]"
              >
                {COVER_OPTIONS.map((days) => (
                  <option key={days} value={days}>
                    {localize(`${days} dias de estoque`, `${days} days cover`, `${days} días`)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#70675A] dark:text-[#A89E90]">
                {localize(
                  'Blends e consumo médio diário (xíc./dia)',
                  'Blends & average daily cups',
                  'Blends y consumo diario'
                )}
              </span>
              <span className="text-xs font-semibold text-[#8B2635] dark:text-[#F3D78E] tabular-nums">
                {localize(
                  `Volume estimado: ${estimatedFormTins} latas (250g) · +${profile.safetyBufferPct}% reserva`,
                  `Estimated volume: ${estimatedFormTins} tins (250g) · +${profile.safetyBufferPct}% buffer`,
                  `Volumen estimado: ${estimatedFormTins} latas (250g)`
                )}
              </span>
            </div>

            {blendRunways.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {blendRunways.map((item) => {
                  const selected = formBlends.includes(item.blendName);
                  return (
                    <div
                      key={item.blendName}
                      className={`rounded-lg border px-2.5 py-2 flex items-center justify-between gap-2 transition-colors ${
                        selected
                          ? 'border-[#8B2635] bg-[#8B2635]/8 dark:bg-[#8B2635]/20'
                          : 'border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#221D18]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => toggleBlendSelection(item.blendName)}
                        className="min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <span className="block text-xs font-semibold text-[#1E1B18] dark:text-[#FAF8F5] truncate">
                          {item.blendName}
                        </span>
                        <span
                          className={`block text-[10px] tabular-nums ${
                            item.isCritical
                              ? 'text-[#8B2635] dark:text-[#F3A1AD] font-bold'
                              : item.isBelowMin && !item.inTransit
                              ? 'text-[#8F5F14] dark:text-[#F2C374] font-semibold'
                              : 'text-[#70675A] dark:text-[#A89E90]'
                          }`}
                        >
                          {item.inTransit
                            ? localize('Em rota', 'In transit', 'En ruta')
                            : localize(
                                `Autonomia: ${item.daysRemaining}d`,
                                `Runway: ${item.daysRemaining}d`,
                                `Autonomía: ${item.daysRemaining}d`
                              )}
                        </span>
                      </button>

                      <input
                        type="number"
                        min={1}
                        max={200}
                        aria-label={`${item.blendName} ${localize('xícaras por dia', 'cups per day', 'tazas por día')}`}
                        value={item.dailyCups}
                        onChange={(e) => {
                          const n = Math.round(Number(e.target.value));
                          if (Number.isFinite(n) && n >= 1 && n <= 200) {
                            updateProfile({
                              blendOverrides: {
                                ...profile.blendOverrides,
                                [item.blendName]: n,
                              },
                            });
                          }
                        }}
                        className="w-16 min-h-[34px] px-2 rounded-md border border-[#DFD2BF] dark:border-[#493D33] bg-white dark:bg-[#171310] text-xs font-semibold text-right text-[#1E1B18] dark:text-[#FAF8F5] tabular-nums shrink-0"
                        title={localize('Xícaras/dia neste blend', 'Cups/day for this blend', 'Tazas/día')}
                      />
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-[#6B6256] dark:text-[#B5AA9A]">
                {localize(
                  'Salve uma carta ou aprove uma proposta para calcular o consumo real por blend.',
                  'Save a tea menu or approve a proposal to compute real per-blend demand.',
                  'Guarde una carta o apruebe una propuesta para calcular la demanda.'
                )}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="block">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-[#70675A] dark:text-[#A89E90] mb-1">
                {localize('Prioridade', 'Priority', 'Prioridad')}
              </span>
              <select
                value={formPriority}
                onChange={(e) => setFormPriority(e.target.value as RestockPriority)}
                className="w-full min-h-[40px] px-3 rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#221D18] text-sm text-[#1E1B18] dark:text-[#FAF8F5] focus:outline-none focus:border-[#8B2635]"
              >
                <option value="normal">{localize('Normal', 'Normal', 'Normal')}</option>
                <option value="urgente">{localize('Urgente', 'Urgent', 'Urgente')}</option>
              </select>
            </label>

            <label className="block sm:col-span-2">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-[#70675A] dark:text-[#A89E90] mb-1">
                {localize('Observações de entrega (opcional)', 'Delivery notes (optional)', 'Notas de entrega (opcional)')}
              </span>
              <input
                type="text"
                value={formNotes}
                onChange={(e) => setFormNotes(e.target.value)}
                maxLength={240}
                className="w-full min-h-[40px] px-3 rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#221D18] text-sm text-[#1E1B18] dark:text-[#FAF8F5] focus:outline-none focus:border-[#8B2635]"
                placeholder={localize(
                  'Ex.: Entregar pela manhã na doca lateral',
                  'e.g. Morning delivery at side dock',
                  'Ej.: Entregar por la mañana'
                )}
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                setFormOpen(false);
                setEditingId(null);
              }}
              className="min-h-[40px] px-4 rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] text-xs font-semibold text-[#5C564D] dark:text-[#C7BFB2] hover:bg-[#FAF4E8] dark:hover:bg-[#261E14] cursor-pointer"
            >
              {localize('Cancelar', 'Cancel', 'Cancelar')}
            </button>
            <button
              type="submit"
              disabled={saving || formBlends.length === 0}
              className="min-h-[40px] px-5 rounded-lg bg-[#8B2635] hover:bg-[#6E1D28] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>
                {saving
                  ? localize('Salvando...', 'Saving...', 'Guardando...')
                  : localize('Salvar Agenda', 'Save Schedule', 'Guardar Agenda')}
              </span>
            </button>
          </div>
        </form>
      )}

      {/* Schedules List */}
      <div className="divide-y divide-[#EFE6D8] dark:divide-[#2F2720]">
        {schedules.length === 0 ? (
          <div className="px-5 py-8 text-center">
            <p className="text-sm font-medium text-[#1E1B18] dark:text-[#FAF8F5]">
              {localize(
                'Nenhuma reposição recorrente agendada ainda.',
                'No recurring restock schedules configured yet.',
                'Aún no hay reposiciones recurrentes programadas.'
              )}
            </p>
            <p className="text-xs text-[#6B6256] dark:text-[#B5AA9A] mt-1 max-w-md mx-auto">
              {localize(
                'Configure a média de xícaras por dia do salão acima e crie uma agenda mensal automática conectada aos seus alertas de estoque mínimo.',
                'Set your salon average cups per day above and create a monthly schedule connected to your minimum stock alerts.',
                'Configure el consumo medio del salón y cree una agenda mensual conectada a sus alertas.'
              )}
            </p>
          </div>
        ) : (
          schedules.map((item) => {
            const isBusy = busyId === item.id;
            const nextRunMs = toMs(item.nextRunDate);
            const blendInfos = item.blendNames
              .map((name) => runwayLookup.get(name.toLowerCase()))
              .filter((r): r is BlendRunwayInfo => Boolean(r));
            const atRiskBeforeRun =
              item.enabled &&
              !Number.isNaN(nextRunMs) &&
              blendInfos.filter((r) => !r.inTransit && r.stockoutMs < nextRunMs);
            const earliestRisk =
              Array.isArray(atRiskBeforeRun) && atRiskBeforeRun.length > 0
                ? atRiskBeforeRun.sort((a, b) => a.stockoutMs - b.stockoutMs)[0]
                : null;
            const belowMinInSchedule = blendInfos.filter((r) => !r.inTransit && r.isBelowMin);

            return (
              <div
                key={item.id}
                className="px-5 py-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="text-sm font-bold text-[#1E1B18] dark:text-[#FAF8F5]">
                      {item.name}
                    </span>
                    <span
                      className={`text-[11px] font-bold uppercase tracking-wider ${
                        item.enabled
                          ? 'text-[#2D6A4F] dark:text-[#74C69D]'
                          : 'text-[#8A8072] dark:text-[#A89E90]'
                      }`}
                    >
                      {item.enabled
                        ? localize('Ativa', 'Active', 'Activa')
                        : localize('Pausada', 'Paused', 'Pausada')}
                    </span>
                    {item.priority === 'urgente' && (
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#8B2635] dark:text-[#F095A1]">
                        {localize('Urgente', 'Urgent', 'Urgente')}
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-[#5C564D] dark:text-[#C7BFB2] tabular-nums">
                    {localize(
                      `Todo dia ${item.dayOfMonth} · ${item.totalTins} latas (250g) · cobertura ${item.coverDays}d · próximo envio: ${formatDisplayDate(item.nextRunDate, language)}`,
                      `Every day ${item.dayOfMonth} · ${item.totalTins} tins (250g) · ${item.coverDays}d cover · next run: ${formatDisplayDate(item.nextRunDate, language)}`,
                      `Cada día ${item.dayOfMonth} · ${item.totalTins} latas (250g) · cobertura ${item.coverDays}d · próximo envío: ${formatDisplayDate(item.nextRunDate, language)}`
                    )}
                  </p>

                  {earliestRisk ? (
                    <p className="text-xs font-semibold text-[#8B2635] dark:text-[#F3A1AD] flex items-center gap-1.5 tabular-nums">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {localize(
                          `Risco de ruptura antes do envio: ${earliestRisk.blendName} (${earliestRisk.daysRemaining}d · ${formatShortDate(earliestRisk.stockoutMs, language)}). Antecipe clicando em "Executar agora".`,
                          `Stockout risk before next run: ${earliestRisk.blendName} (${earliestRisk.daysRemaining}d · ${formatShortDate(earliestRisk.stockoutMs, language)}). Click "Run now" to dispatch early.`,
                          `Riesgo antes del envío: ${earliestRisk.blendName} (${earliestRisk.daysRemaining}d). Use "Ejecutar ahora".`
                        )}
                      </span>
                    </p>
                  ) : belowMinInSchedule.length > 0 ? (
                    <p className="text-xs font-semibold text-[#8F5F14] dark:text-[#F2C374] flex items-center gap-1.5 tabular-nums">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {localize(
                          `${belowMinInSchedule.length} blend(s) abaixo do estoque mínimo (${minStockDays}d) nesta agenda.`,
                          `${belowMinInSchedule.length} blend(s) below min stock (${minStockDays}d) in this schedule.`,
                          `${belowMinInSchedule.length} blend(s) bajo el stock mínimo (${minStockDays}d).`
                        )}
                      </span>
                    </p>
                  ) : null}

                  <p className="text-xs text-[#70675A] dark:text-[#A89E90] truncate">
                    {item.blendNames.join(' · ')}
                    {item.lastRunAt
                      ? ` — ${localize('Último envio', 'Last run', 'Último envío')}: ${formatDisplayDate(item.lastRunAt, language)}`
                      : ''}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleExecuteNow(item)}
                    className="min-h-[40px] px-3.5 rounded-lg bg-[#8B2635] hover:bg-[#6E1D28] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 transition-colors"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>{localize('Executar agora', 'Run now', 'Ejecutar ahora')}</span>
                  </button>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleToggleEnabled(item)}
                    className="min-h-[40px] px-3 rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#1A1613] hover:bg-[#FAF4E8] dark:hover:bg-[#261E14] text-xs font-semibold text-[#1E1B18] dark:text-[#FAF8F5] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    <Pause className="w-3.5 h-3.5 text-[#C68A36]" />
                    <span>
                      {item.enabled
                        ? localize('Pausar', 'Pause', 'Pausar')
                        : localize('Ativar', 'Resume', 'Activar')}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => openEditForm(item)}
                    className="min-h-[40px] px-3 rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#1A1613] hover:bg-[#FAF4E8] dark:hover:bg-[#261E14] text-xs font-semibold text-[#5C564D] dark:text-[#C7BFB2] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                    aria-label={localize('Editar agenda', 'Edit schedule', 'Editar agenda')}
                  >
                    <PencilLine className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleDelete(item)}
                    className="min-h-[40px] px-3 rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#1A1613] hover:bg-[#8B2635]/10 hover:text-[#8B2635] dark:hover:text-[#F095A1] text-xs font-semibold text-[#70675A] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                    aria-label={localize('Remover agenda', 'Delete schedule', 'Eliminar agenda')}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
