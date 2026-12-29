/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  PackageCheck,
  RefreshCw,
  ShoppingBag,
  X,
} from 'lucide-react';
import { collection, getDocs, limit, query, where } from 'firebase/firestore';

export type LowStockSeverity = 'critical' | 'warning' | 'transit';

export interface LowStockBlendAlert {
  blendName: string;
  dailyCups: number;
  estimatedTinsLeft: number;
  daysRemaining: number;
  projectedStockoutDate: string;
  suggestedRefillTins: number;
  sourceLabel: string;
  inTransit: boolean;
  severity: LowStockSeverity;
}

export interface LowStockAlertBannerProps {
  uid?: string | null;
  emailVerified?: boolean;
  variant?: 'banner' | 'panel';
  cartas: Array<{ id: string; blends?: string[]; customBlendIds?: string[] }>;
  proposals: Array<{
    id: string;
    status: string;
    xicarasDia: number;
    blends?: string[];
    orderCreatedAt?: string;
    decisaoEm?: string;
  }>;
  resolveBlendNames: (carta: any) => string[];
  establishmentName: string;
  language?: 'pt' | 'en' | 'es';
  onOpenOrders?: () => void;
  onAlertCountChange?: (totalCount: number, criticalCount: number) => void;
  onStatusFeedback?: (type: 'success' | 'error', message: string) => void;
}

const CUPS_PER_TIN_250G = 100; // 2.5g leaf per cup, 250g tin
const DEFAULT_THRESHOLD_DAYS = 14;
const CRITICAL_DAYS_LIMIT = 7;
const THRESHOLD_OPTIONS = [7, 14, 21, 30] as const;
const TARGET_COVER_DAYS_MIN = 30;
const MS_PER_DAY = 86_400_000;
const ORDERS_STORAGE_PREFIX = 'talchapidia_stock_replenishments_v1_';
const THRESHOLD_STORAGE_PREFIX = 'talchapidia_stock_threshold_days_v1_';
const NOTIFIED_SESSION_PREFIX = 'talcha_low_stock_notified_';

interface ReplenishmentOrderSnapshot {
  id: string;
  blendNames: string[];
  totalTins: number;
  status: string;
  updatedAtMs: number;
  source: 'cloud' | 'local';
}

function sanitizeKey(raw: string | null | undefined, fallback = 'guest'): string {
  const cleaned = String(raw || '')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 128);
  return cleaned || fallback;
}

function toOrderMs(val: unknown): number {
  if (!val) return NaN;
  if (val instanceof Date) return val.getTime();
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string') {
    const parsed = Date.parse(val);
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

function normalizeOrder(raw: any, fallbackId: string, source: 'cloud' | 'local'): ReplenishmentOrderSnapshot {
  const updatedMs = toOrderMs(
    raw?.updatedAt ?? raw?.createdAt ?? raw?.updatedAtIso ?? raw?.createdAtIso
  );
  return {
    id: sanitizeKey(String(raw?.id || fallbackId), fallbackId),
    blendNames: Array.isArray(raw?.blendNames)
      ? raw.blendNames.map((b: unknown) => String(b || '').trim()).filter(Boolean)
      : [],
    totalTins: Math.max(0.5, Number(raw?.totalTins) || 2),
    status: String(raw?.status || 'solicitado'),
    updatedAtMs: updatedMs,
    source,
  };
}

function readStoredOrders(uid?: string | null): ReplenishmentOrderSnapshot[] {
  if (typeof localStorage === 'undefined') return [];
  const safeUid = sanitizeKey(uid, 'guest');
  try {
    const raw = localStorage.getItem(`${ORDERS_STORAGE_PREFIX}${safeUid}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((item, idx) => normalizeOrder(item, `local_${idx}`, 'local'));
  } catch {
    return [];
  }
}

function readThresholdPreference(uid?: string | null): number {
  if (typeof localStorage === 'undefined') return DEFAULT_THRESHOLD_DAYS;
  const safeUid = sanitizeKey(uid, 'guest');
  try {
    const raw = Number(localStorage.getItem(`${THRESHOLD_STORAGE_PREFIX}${safeUid}`));
    if (THRESHOLD_OPTIONS.includes(raw as (typeof THRESHOLD_OPTIONS)[number])) {
      return raw;
    }
  } catch {
    // Ignore storage read errors
  }
  return DEFAULT_THRESHOLD_DAYS;
}

function writeThresholdPreference(uid: string | null | undefined, days: number) {
  if (typeof localStorage === 'undefined') return;
  const safeUid = sanitizeKey(uid, 'guest');
  try {
    localStorage.setItem(`${THRESHOLD_STORAGE_PREFIX}${safeUid}`, String(days));
  } catch {
    // Ignore storage quota errors
  }
}

function formatShortDate(ms: number, language: 'pt' | 'en' | 'es'): string {
  const locale = language === 'en' ? 'en-US' : language === 'es' ? 'es-ES' : 'pt-BR';
  try {
    return new Date(ms).toLocaleDateString(locale, {
      day: '2-digit',
      month: '2-digit',
    });
  } catch {
    return '—';
  }
}

export default function LowStockAlertBanner({
  uid,
  emailVerified,
  variant = 'banner',
  cartas,
  proposals,
  resolveBlendNames,
  establishmentName,
  language = 'pt',
  onOpenOrders,
  onAlertCountChange,
  onStatusFeedback,
}: LowStockAlertBannerProps) {
  const localize = useCallback(
    (pt: string, en: string, es: string) =>
      language === 'en' ? en : language === 'es' ? es : pt,
    [language]
  );

  const safeUid = useMemo(() => sanitizeKey(uid, 'guest'), [uid]);

  const [dismissed, setDismissed] = useState(false);
  const [expanded, setExpanded] = useState(variant === 'panel');
  const [thresholdDays, setThresholdDays] = useState<number>(() => readThresholdPreference(uid));
  const [cloudOrders, setCloudOrders] = useState<ReplenishmentOrderSnapshot[]>([]);
  const [cloudSyncDone, setCloudSyncDone] = useState<boolean>(false);
  const [syncingCloud, setSyncingCloud] = useState<boolean>(false);
  const [ordersTick, setOrdersTick] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [reorderingBlend, setReorderingBlend] = useState<string | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    setThresholdDays(readThresholdPreference(uid));
  }, [uid]);

  useEffect(() => {
    if (variant === 'panel') {
      setExpanded(true);
    }
  }, [variant]);

  const fetchCloudOrders = useCallback(async () => {
    const bridge = (globalThis as any).__TALCHA_DASHBOARD_BRIDGE__;
    const bridgeFb = bridge?.firebase;
    const db = bridgeFb?.db;
    const authUser = bridgeFb?.auth?.currentUser;
    const authUid = authUser?.uid;
    const verified = typeof emailVerified === 'boolean' ? emailVerified : Boolean(authUser?.emailVerified);

    if (!db || !authUid || !verified || safeUid === 'guest' || (uid && uid !== authUid)) {
      if (mountedRef.current) setCloudSyncDone(true);
      return;
    }

    if (mountedRef.current) setSyncingCloud(true);
    try {
      const colRef = collection(db, 'stock_replenishments');
      const q = query(
        colRef,
        where('ownerId', '==', authUid),
        where('uid', '==', authUid),
        limit(50)
      );
      const snap = await getDocs(q);
      const parsed: ReplenishmentOrderSnapshot[] = [];
      for (const docSnap of snap.docs) {
        parsed.push(normalizeOrder(docSnap.data(), docSnap.id, 'cloud'));
      }
      if (mountedRef.current) {
        setCloudOrders(parsed);
      }
    } catch (error) {
      if (typeof bridgeFb?.handleFirestoreError === 'function') {
        try {
          bridgeFb.handleFirestoreError(
            error,
            bridgeFb?.OperationType?.LIST || 'list',
            'stock_replenishments'
          );
        } catch {
          // Structured error logged safely without crashing the banner
        }
      }
    } finally {
      if (mountedRef.current) {
        setSyncingCloud(false);
        setCloudSyncDone(true);
      }
    }
  }, [emailVerified, safeUid, uid]);

  useEffect(() => {
    void fetchCloudOrders();
  }, [fetchCloudOrders]);

  useEffect(() => {
    const onOrderChange = () => setOrdersTick((t) => t + 1);
    const onThresholdSync = (evt: Event) => {
      const days = Number((evt as CustomEvent)?.detail?.days);
      if (THRESHOLD_OPTIONS.includes(days as (typeof THRESHOLD_OPTIONS)[number])) {
        setThresholdDays(days);
      }
    };
    window.addEventListener('talcha_replenishment_recorded', onOrderChange);
    window.addEventListener('storage', onOrderChange);
    window.addEventListener('talcha_threshold_changed', onThresholdSync);
    return () => {
      window.removeEventListener('talcha_replenishment_recorded', onOrderChange);
      window.removeEventListener('storage', onOrderChange);
      window.removeEventListener('talcha_threshold_changed', onThresholdSync);
    };
  }, []);

  const mergedOrders = useMemo<ReplenishmentOrderSnapshot[]>(() => {
    void ordersTick;
    const localOrders = readStoredOrders(uid);
    const map = new Map<string, ReplenishmentOrderSnapshot>();
    for (const order of localOrders) {
      map.set(order.id, order);
    }
    for (const order of cloudOrders) {
      map.set(order.id, order);
    }
    return Array.from(map.values());
  }, [cloudOrders, ordersTick, uid]);

  const alerts = useMemo<LowStockBlendAlert[]>(() => {
    const now = Date.now();
    const demandByBlend = new Map<string, { dailyCups: number; sourceLabel: string }>();

    // 1. Pull real daily cup demand from approved proposals
    const approvedProposals = proposals.filter((p) => p.status === 'aprovada');
    for (const p of approvedProposals) {
      const blends = Array.isArray(p.blends) ? p.blends.filter(Boolean) : [];
      if (blends.length === 0) continue;
      const perBlendCups = Math.max(2, Math.round((Number(p.xicarasDia) || 20) / blends.length));
      for (const b of blends) {
        const key = String(b).trim();
        const prev = demandByBlend.get(key);
        demandByBlend.set(key, {
          dailyCups: (prev?.dailyCups || 0) + perBlendCups,
          sourceLabel: localize('Proposta aprovada', 'Approved proposal', 'Propuesta aprobada'),
        });
      }
    }

    // 2. Complement with blends from active saved menus (cartas)
    for (const c of cartas.slice(0, 8)) {
      const names = resolveBlendNames(c) || [];
      for (const n of names) {
        const key = String(n).trim();
        if (!key || demandByBlend.has(key)) continue;
        demandByBlend.set(key, {
          dailyCups: 9,
          sourceLabel: localize('Carta ativa', 'Active menu', 'Carta activa'),
        });
      }
    }

    if (demandByBlend.size === 0) return [];

    // 3. Reconcile against cloud + local replenishment orders
    const targetCoverDays = Math.max(TARGET_COVER_DAYS_MIN, thresholdDays + 16);
    const results: LowStockBlendAlert[] = [];

    for (const [blendName, demand] of demandByBlend.entries()) {
      const normalized = blendName.toLowerCase();
      let totalTinsStock = 0;
      let latestOrderMs = 0;
      let inTransit = false;

      for (const order of mergedOrders) {
        if (order.status === 'cancelado') continue;
        const list = order.blendNames;
        const matches = list.some((item) => item.toLowerCase() === normalized);
        if (!matches) continue;
        const shareTins = Math.max(0.5, order.totalTins / Math.max(1, list.length));
        if (
          order.status === 'solicitado' ||
          order.status === 'em_separacao' ||
          order.status === 'em_transito'
        ) {
          inTransit = true;
          totalTinsStock += shareTins;
          continue;
        }
        const orderTime = order.updatedAtMs;
        if (!Number.isNaN(orderTime) && orderTime > latestOrderMs) {
          latestOrderMs = orderTime;
        }
        const daysSince = !Number.isNaN(orderTime) ? Math.max(0, (now - orderTime) / MS_PER_DAY) : 14;
        const consumedTins = (daysSince * demand.dailyCups) / CUPS_PER_TIN_250G;
        totalTinsStock += Math.max(0, shareTins - consumedTins);
      }

      // Without prior delivered orders, assume conservative 10-day starter runway
      let daysRemaining: number;
      let estimatedTinsLeft: number;
      if (latestOrderMs === 0 && !inTransit) {
        estimatedTinsLeft = Math.max(
          0.5,
          Number(((demand.dailyCups * 10) / CUPS_PER_TIN_250G).toFixed(1))
        );
        daysRemaining = 10;
      } else {
        estimatedTinsLeft = Math.max(0, Number(totalTinsStock.toFixed(1)));
        daysRemaining = Math.floor(
          (estimatedTinsLeft * CUPS_PER_TIN_250G) / Math.max(1, demand.dailyCups)
        );
      }

      if (daysRemaining < thresholdDays) {
        const neededCups = Math.max(
          CUPS_PER_TIN_250G,
          (targetCoverDays - daysRemaining) * demand.dailyCups
        );
        const suggestedRefillTins = Math.max(1, Math.ceil(neededCups / CUPS_PER_TIN_250G));
        const severity: LowStockSeverity = inTransit
          ? 'transit'
          : daysRemaining < CRITICAL_DAYS_LIMIT
          ? 'critical'
          : 'warning';
        results.push({
          blendName,
          dailyCups: demand.dailyCups,
          estimatedTinsLeft,
          daysRemaining,
          projectedStockoutDate: formatShortDate(now + Math.max(0, daysRemaining) * MS_PER_DAY, language),
          suggestedRefillTins,
          sourceLabel: demand.sourceLabel,
          inTransit,
          severity,
        });
      }
    }

    const rank: Record<LowStockSeverity, number> = {
      critical: 0,
      warning: 1,
      transit: 2,
    };

    return results.sort((a, b) => {
      if (rank[a.severity] !== rank[b.severity]) return rank[a.severity] - rank[b.severity];
      return a.daysRemaining - b.daysRemaining;
    });
  }, [cartas, proposals, resolveBlendNames, mergedOrders, thresholdDays, language, localize]);

  const criticalCount = useMemo(
    () => alerts.filter((a) => a.severity === 'critical').length,
    [alerts]
  );
  const warningCount = useMemo(
    () => alerts.filter((a) => a.severity === 'warning').length,
    [alerts]
  );
  const transitCount = useMemo(
    () => alerts.filter((a) => a.severity === 'transit').length,
    [alerts]
  );
  const urgentUncovered = useMemo(() => alerts.filter((a) => !a.inTransit), [alerts]);
  const totalSuggestedTins = useMemo(
    () => urgentUncovered.reduce((sum, a) => sum + a.suggestedRefillTins, 0),
    [urgentUncovered]
  );

  // Sync alert counts upward for the Orders tab indicator
  useEffect(() => {
    onAlertCountChange?.(alerts.length, criticalCount);
  }, [alerts.length, criticalCount, onAlertCountChange]);

  // One-time automated session notification when low-stock blends are detected
  useEffect(() => {
    if (!cloudSyncDone || !onStatusFeedback || urgentUncovered.length === 0) return;
    if (typeof sessionStorage === 'undefined') return;
    const key = `${NOTIFIED_SESSION_PREFIX}${safeUid}_${thresholdDays}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, '1');
    } catch {
      return;
    }

    if (criticalCount > 0) {
      onStatusFeedback(
        'error',
        localize(
          `Alerta automático: ${criticalCount} blend(s) em risco crítico (<7d) e ${urgentUncovered.length} abaixo de ${thresholdDays} dias.`,
          `Auto alert: ${criticalCount} blend(s) critical (<7d) and ${urgentUncovered.length} under ${thresholdDays} days.`,
          `Alerta automática: ${criticalCount} blend(s) en riesgo crítico (<7d) y ${urgentUncovered.length} bajo ${thresholdDays} días.`
        )
      );
    } else {
      onStatusFeedback(
        'success',
        localize(
          `Monitor de estoque: ${urgentUncovered.length} blend(s) com autonomia abaixo de ${thresholdDays} dias.`,
          `Inventory monitor: ${urgentUncovered.length} blend(s) projected below ${thresholdDays} days.`,
          `Monitor de stock: ${urgentUncovered.length} blend(s) con autonomía bajo ${thresholdDays} días.`
        )
      );
    }
  }, [cloudSyncDone, criticalCount, localize, onStatusFeedback, safeUid, thresholdDays, urgentUncovered.length]);

  const handleThresholdChange = (days: number) => {
    setThresholdDays(days);
    setDismissed(false);
    writeThresholdPreference(uid, days);
    try {
      window.dispatchEvent(new CustomEvent('talcha_threshold_changed', { detail: { days } }));
    } catch {
      // Ignore
    }
  };

  const handleBulkReorder = () => {
    if (urgentUncovered.length === 0) {
      onOpenOrders?.();
      return;
    }
    const targetCoverDays = Math.max(TARGET_COVER_DAYS_MIN, thresholdDays + 16);
    setSubmitting(true);
    try {
      const recorder = (globalThis as any).__TALCHA_RECORD_REPLENISHMENT__;
      if (typeof recorder === 'function') {
        recorder({
          establishmentName: establishmentName || 'Parceiro B2B',
          blendNames: urgentUncovered.map((a) => a.blendName),
          totalTins: totalSuggestedTins,
          priority: criticalCount > 0 ? 'urgente' : 'normal',
          channel: 'monitor_estoque',
          notes: `Alerta automático <${thresholdDays} dias · ${urgentUncovered.length} blend(s) · cobertura ${targetCoverDays} dias`,
        });
        setOrdersTick((t) => t + 1);
        onStatusFeedback?.(
          'success',
          localize(
            `Pedido registrado para ${urgentUncovered.length} blend(s) (${totalSuggestedTins} latas 250g).`,
            `Restock requested for ${urgentUncovered.length} blend(s) (${totalSuggestedTins} 250g tins).`,
            `Reposición creada para ${urgentUncovered.length} blend(s) (${totalSuggestedTins} latas 250g).`
          )
        );
      } else {
        onOpenOrders?.();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSingleBlendReorder = (alert: LowStockBlendAlert) => {
    const targetCoverDays = Math.max(TARGET_COVER_DAYS_MIN, thresholdDays + 16);
    setReorderingBlend(alert.blendName);
    try {
      const recorder = (globalThis as any).__TALCHA_RECORD_REPLENISHMENT__;
      if (typeof recorder === 'function') {
        recorder({
          establishmentName: establishmentName || 'Parceiro B2B',
          blendNames: [alert.blendName],
          totalTins: alert.suggestedRefillTins,
          priority: alert.severity === 'critical' ? 'urgente' : 'normal',
          channel: 'monitor_estoque',
          notes: `Reposição rápida <${thresholdDays}d (${alert.daysRemaining}d rest.) · cobertura ${targetCoverDays} dias`,
        });
        setOrdersTick((t) => t + 1);
        onStatusFeedback?.(
          'success',
          localize(
            `${alert.blendName}: reposição solicitada (${alert.suggestedRefillTins} lata(s) 250g).`,
            `${alert.blendName}: restock requested (${alert.suggestedRefillTins} 250g tin(s)).`,
            `${alert.blendName}: reposición solicitada (${alert.suggestedRefillTins} lata(s) 250g).`
          )
        );
      } else {
        onOpenOrders?.();
      }
    } finally {
      setReorderingBlend(null);
    }
  };

  if (variant === 'banner' && (dismissed || alerts.length === 0)) {
    return null;
  }

  const visibleAlerts = variant === 'panel' || expanded ? alerts : alerts.slice(0, 4);
  const hasMoreAlerts = variant === 'banner' && alerts.length > 4;
  const targetCoverDays = Math.max(TARGET_COVER_DAYS_MIN, thresholdDays + 16);

  const isHealthyPanel = variant === 'panel' && alerts.length === 0;
  const containerClass = isHealthyPanel
    ? 'rounded-2xl border border-[#C9DBC9] dark:border-[#2C4730] bg-[#F4F9F4] dark:bg-[#141F16] p-4 sm:p-5 space-y-3'
    : criticalCount > 0
    ? 'rounded-2xl border border-[#D8A5AC] dark:border-[#6A3038] bg-[#FCF2F3] dark:bg-[#261416] p-4 sm:p-5 space-y-3.5'
    : 'rounded-2xl border border-[#DFC9A8] dark:border-[#554229] bg-[#FBF6EE] dark:bg-[#211B13] p-4 sm:p-5 space-y-3.5';

  const headingId = variant === 'panel' ? 'heading-low-stock-panel' : 'heading-low-stock-alert';
  const sectionId = variant === 'panel' ? 'pedidos-low-stock-threshold-panel' : 'dashboard-low-stock-alert-banner';

  return (
    <section
      id={sectionId}
      role="status"
      aria-labelledby={headingId}
      className={containerClass}
    >
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          {isHealthyPanel ? (
            <CheckCircle2 className="w-5 h-5 text-[#235428] dark:text-[#7FE08A] shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle
              className={`w-5 h-5 shrink-0 mt-0.5 ${
                criticalCount > 0
                  ? 'text-[#8B2635] dark:text-[#F3A1AD]'
                  : 'text-[#8F5F14] dark:text-[#F2C374]'
              }`}
            />
          )}
          <div className="space-y-0.5 min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] tabular-nums">
              <span
                className={`font-bold uppercase tracking-wider ${
                  isHealthyPanel
                    ? 'text-[#235428] dark:text-[#7FE08A]'
                    : criticalCount > 0
                    ? 'text-[#8B2635] dark:text-[#F3D78E]'
                    : 'text-[#8F5F14] dark:text-[#F2C374]'
                }`}
              >
                {isHealthyPanel
                  ? localize('Estoque saudável', 'Healthy runway', 'Stock saludable')
                  : localize(
                      `Autonomia abaixo de ${thresholdDays} dias`,
                      `Under ${thresholdDays}-day runway`,
                      `Autonomía menor a ${thresholdDays} días`
                    )}
              </span>
              {!isHealthyPanel && (
                <>
                  {criticalCount > 0 && (
                    <>
                      <span aria-hidden="true" className="text-[#8E8273]">·</span>
                      <span className="font-semibold text-[#8B2635] dark:text-[#F3A1AD]">
                        {criticalCount}{' '}
                        {criticalCount === 1
                          ? localize('crítico (<7d)', 'critical (<7d)', 'crítico (<7d)')
                          : localize('críticos (<7d)', 'critical (<7d)', 'críticos (<7d)')}
                      </span>
                    </>
                  )}
                  {warningCount > 0 && (
                    <>
                      <span aria-hidden="true" className="text-[#8E8273]">·</span>
                      <span className="text-[#6E5634] dark:text-[#E5C99A]">
                        {warningCount}{' '}
                        {localize('em atenção', 'warning', 'en atención')}
                      </span>
                    </>
                  )}
                  {transitCount > 0 && (
                    <>
                      <span aria-hidden="true" className="text-[#8E8273]">·</span>
                      <span className="text-[#235428] dark:text-[#7FE08A]">
                        {transitCount}{' '}
                        {localize('em rota', 'in transit', 'en camino')}
                      </span>
                    </>
                  )}
                </>
              )}
            </div>
            <h3
              id={headingId}
              className="text-sm font-semibold text-[#1E1B18] dark:text-[#FAF8F5]"
            >
              {isHealthyPanel
                ? localize(
                    `Todos os blends ativos têm autonomia estimada acima de ${thresholdDays} dias.`,
                    `All active blends are projected above ${thresholdDays} days of stock.`,
                    `Todos los blends activos superan los ${thresholdDays} días de autonomía.`
                  )
                : localize(
                    'Reposição preventiva recomendada para manter a carta sem ruptura',
                    'Preventive restock recommended to keep your tea menu in stock',
                    'Reposición preventiva recomendada para evitar quiebres'
                  )}
            </h3>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Threshold selector */}
          <div
            role="group"
            aria-label={localize('Limite de alerta em dias', 'Alert threshold in days', 'Límite de alerta en días')}
            className="inline-flex items-center rounded-xl border border-[#DFD2BF] dark:border-[#493D33] bg-white/80 dark:bg-[#181411] p-0.5 tabular-nums"
          >
            {THRESHOLD_OPTIONS.map((days) => {
              const active = thresholdDays === days;
              return (
                <button
                  key={days}
                  type="button"
                  aria-pressed={active}
                  onClick={() => handleThresholdChange(days)}
                  className={`min-h-[36px] px-2.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#8B2635] text-white'
                      : 'text-[#5C564D] dark:text-[#C2B8AA] hover:text-[#1E1B18] dark:hover:text-white'
                  }`}
                >
                  {days}d
                </button>
              );
            })}
          </div>

          <button
            type="button"
            disabled={syncingCloud}
            onClick={() => void fetchCloudOrders()}
            aria-label={localize('Atualizar projeção de estoque', 'Refresh stock projection', 'Actualizar proyección')}
            title={localize('Sincronizar pedidos na nuvem', 'Sync cloud orders', 'Sincronizar pedidos')}
            className="min-h-[40px] w-[40px] rounded-xl border border-[#DFD2BF] dark:border-[#493D33] bg-white dark:bg-[#181411] text-[#5C564D] dark:text-[#C2B8AA] hover:text-[#1E1B18] dark:hover:text-white inline-flex items-center justify-center cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncingCloud ? 'animate-spin' : ''}`} />
          </button>

          {!isHealthyPanel && (
            <button
              id={variant === 'panel' ? 'btn-low-stock-panel-reorder' : 'btn-low-stock-quick-reorder'}
              type="button"
              disabled={submitting}
              onClick={handleBulkReorder}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-[#8B2635] hover:bg-[#701D2A] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-60 tabular-nums"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>
                {urgentUncovered.length > 0
                  ? localize(
                      `Repor ${urgentUncovered.length} (${totalSuggestedTins}l · ${targetCoverDays}d)`,
                      `Restock ${urgentUncovered.length} (${totalSuggestedTins}t · ${targetCoverDays}d)`,
                      `Reponer ${urgentUncovered.length} (${totalSuggestedTins}l)`
                    )
                  : localize('Ver pedidos em rota', 'View open orders', 'Ver pedidos')}
              </span>
            </button>
          )}

          {!isHealthyPanel && urgentUncovered.length > 0 && (
            <button
              type="button"
              onClick={() => {
                if (variant === 'banner' && onOpenOrders) {
                  onOpenOrders();
                }
                const payload = {
                  blendNames: urgentUncovered.map((a) => a.blendName),
                  thresholdDays,
                  hasCritical: urgentUncovered.some((a) => a.severity === 'critical'),
                };
                setTimeout(() => {
                  try {
                    window.dispatchEvent(
                      new CustomEvent('talcha_low_stock_schedule_prefill', { detail: payload })
                    );
                    document
                      .getElementById('dashboard-auto-restock-anchor')
                      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  } catch {
                    // Ignore
                  }
                }, variant === 'banner' ? 180 : 0);
              }}
              className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#C68A36]/70 bg-white dark:bg-[#181411] hover:bg-[#FAF4E8] dark:hover:bg-[#261E14] text-[#8B2635] dark:text-[#F3D78E] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
            >
              <CalendarClock className="w-3.5 h-3.5 text-[#C68A36]" />
              <span>{localize('Agendar mensal', 'Schedule monthly', 'Agendar mensual')}</span>
            </button>
          )}

          {variant === 'banner' && onOpenOrders && (
            <button
              type="button"
              onClick={onOpenOrders}
              className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#DFD2BF] dark:border-[#493D33] bg-white dark:bg-[#181411] text-[#1E1B18] dark:text-[#FAF8F5] text-xs font-medium inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <span>{localize('Pedidos', 'Orders', 'Pedidos')}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}

          {variant === 'banner' && (
            <button
              type="button"
              aria-label={localize('Dispensar alerta de estoque', 'Dismiss stock alert', 'Cerrar alerta')}
              onClick={() => setDismissed(true)}
              className="min-h-[40px] w-[40px] rounded-xl border border-[#DFD2BF] dark:border-[#493D33] text-[#7A444C] dark:text-[#D5A7AE] hover:text-[#1E1B18] dark:hover:text-white inline-flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {!isHealthyPanel && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs tabular-nums">
            {visibleAlerts.map((item) => {
              const isCritical = item.severity === 'critical';
              const isTransit = item.severity === 'transit';
              const isBusy = reorderingBlend === item.blendName;

              return (
                <div
                  key={item.blendName}
                  className="rounded-xl bg-white dark:bg-[#1A1513] border border-[#E6D6C7] dark:border-[#3E322B] p-3 flex flex-col justify-between gap-2.5"
                >
                  <div className="space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-semibold text-[#1E1B18] dark:text-[#FAF8F5] truncate">
                        {item.blendName}
                      </span>
                      {isTransit ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#235428] dark:text-[#7FE08A] shrink-0 whitespace-nowrap">
                          <PackageCheck className="w-3.5 h-3.5" />
                          <span>{localize('Em rota', 'In transit', 'En ruta')}</span>
                        </span>
                      ) : (
                        <span
                          className={`text-[11px] font-bold whitespace-nowrap shrink-0 ${
                            isCritical
                              ? 'text-[#8B2635] dark:text-[#F3A1AD]'
                              : 'text-[#8F5F14] dark:text-[#F2C374]'
                          }`}
                        >
                          {item.daysRemaining}d
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-[#665F54] dark:text-[#B5AB9D]">
                      <span>
                        {isTransit
                          ? localize('Reposição em andamento', 'Restock in progress', 'Reposición en curso')
                          : localize(
                              `Ruptura: ${item.projectedStockoutDate}`,
                              `Stockout: ${item.projectedStockoutDate}`,
                              `Agota: ${item.projectedStockoutDate}`
                            )}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {item.dailyCups}{' '}
                        {localize('xíc./dia', 'cups/d', 'tazas/d')}
                      </span>
                    </div>

                    <p className="text-[11px] text-[#7A7164] dark:text-[#9D9385]">
                      {localize(
                        `Saldo est.: ${item.estimatedTinsLeft} lata(s) 250g · ${item.sourceLabel}`,
                        `Est. left: ${item.estimatedTinsLeft} 250g tin(s) · ${item.sourceLabel}`,
                        `Restante est.: ${item.estimatedTinsLeft} lata(s) 250g`
                      )}
                    </p>
                  </div>

                  {!isTransit && (
                    <button
                      type="button"
                      disabled={isBusy || submitting}
                      onClick={() => handleSingleBlendReorder(item)}
                      className="min-h-[40px] w-full px-3 py-1.5 rounded-lg border border-[#D8C5B4] dark:border-[#4A3B31] hover:border-[#8B2635] dark:hover:border-[#F3D78E] text-[#1E1B18] dark:text-[#FAF8F5] hover:text-[#8B2635] dark:hover:text-[#F3D78E] text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-60"
                    >
                      {isBusy
                        ? localize('Solicitando…', 'Requesting…', 'Solicitando…')
                        : localize(
                            `Repor blend (${item.suggestedRefillTins}l)`,
                            `Restock blend (${item.suggestedRefillTins}t)`,
                            `Reponer (${item.suggestedRefillTins}l)`
                          )}
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {hasMoreAlerts && (
            <div className="flex justify-center pt-0.5">
              <button
                type="button"
                onClick={() => setExpanded((prev) => !prev)}
                className="min-h-[40px] px-4 py-1.5 rounded-xl border border-[#DFD2BF] dark:border-[#493D33] bg-white/70 dark:bg-[#181411] text-xs font-semibold text-[#5C564D] dark:text-[#C2B8AA] hover:text-[#1E1B18] dark:hover:text-white inline-flex items-center gap-1.5 cursor-pointer tabular-nums"
              >
                {expanded ? (
                  <>
                    <ChevronUp className="w-3.5 h-3.5" />
                    <span>{localize('Mostrar menos', 'Show less', 'Mostrar menos')}</span>
                  </>
                ) : (
                  <>
                    <ChevronDown className="w-3.5 h-3.5" />
                    <span>
                      {localize(
                        `Ver todos os ${alerts.length} blends`,
                        `View all ${alerts.length} blends`,
                        `Ver los ${alerts.length} blends`
                      )}
                    </span>
                  </>
                )}
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
