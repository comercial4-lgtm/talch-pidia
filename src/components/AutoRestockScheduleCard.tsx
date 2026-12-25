/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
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

const CUPS_PER_TIN_250G = 100;
const STORAGE_PREFIX = 'talchapidia_auto_restock_schedules_v1_';
const COVER_OPTIONS: RestockCoverDays[] = [30, 45, 60];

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
  const candidate = new Date(now.getFullYear(), now.getMonth(), safeDay);
  if (candidate.getTime() <= now.getTime()) {
    candidate.setMonth(candidate.getMonth() + 1);
  }
  const yyyy = candidate.getFullYear();
  const mm = String(candidate.getMonth() + 1).padStart(2, '0');
  const dd = String(candidate.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function toIsoString(val: unknown): string | undefined {
  if (!val) return undefined;
  if (typeof val === 'string') return val.slice(0, 40);
  if (val instanceof Date && !Number.isNaN(val.getTime())) return val.toISOString().slice(0, 40);
  if (typeof val === 'object') {
    const obj = val as { toDate?: () => Date; seconds?: number };
    if (typeof obj.toDate === 'function') {
      const d = obj.toDate();
      if (d instanceof Date && !Number.isNaN(d.getTime())) return d.toISOString().slice(0, 40);
    }
    if (typeof obj.seconds === 'number' && Number.isFinite(obj.seconds)) {
      return new Date(obj.seconds * 1000).toISOString().slice(0, 40);
    }
  }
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

function normalizeRecord(
  raw: any,
  fallbackId: string,
  source: 'cloud' | 'local'
): AutoRestockScheduleRecord {
  const dayOfMonth = Math.max(1, Math.min(28, Math.round(Number(raw?.dayOfMonth) || 5)));
  const rawCover = Number(raw?.coverDays);
  const coverDays: RestockCoverDays =
    rawCover === 45 || rawCover === 60 ? rawCover : 30;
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

function readLocalSchedules(uid?: string | null): AutoRestockScheduleRecord[] {
  if (typeof localStorage === 'undefined') return [];
  const key = `${STORAGE_PREFIX}${sanitizeId(uid, 'guest')}`;
  try {
    const raw = localStorage.getItem(key);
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
  const key = `${STORAGE_PREFIX}${sanitizeId(uid, 'guest')}`;
  try {
    localStorage.setItem(key, JSON.stringify(items.slice(0, 25)));
  } catch {
    // Ignore storage quota issues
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

  // Compute daily consumption per blend from approved proposals & saved cartas
  const demandByBlend = useMemo(() => {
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

    for (const c of cartas) {
      const resolved = resolveBlendNames(c);
      for (const rawName of resolved) {
        const clean = String(rawName || '').trim().slice(0, 80);
        if (!clean) continue;
        if (!map.has(clean)) {
          map.set(clean, 8);
        }
      }
    }

    return Array.from(map.entries())
      .map(([blendName, dailyCups]) => ({ blendName, dailyCups }))
      .sort((a, b) => b.dailyCups - a.dailyCups)
      .slice(0, 20);
  }, [cartas, proposals, resolveBlendNames]);

  const estimateTinsForBlends = useCallback(
    (selectedBlends: string[], coverDays: RestockCoverDays) => {
      if (selectedBlends.length === 0) return 1;
      const lookup = new Map(demandByBlend.map((d) => [d.blendName, d.dailyCups]));
      const totalCups = selectedBlends.reduce(
        (sum, name) => sum + (lookup.get(name) || 8) * coverDays,
        0
      );
      return Math.max(1, Math.min(500, Math.ceil(totalCups / CUPS_PER_TIN_250G)));
    },
    [demandByBlend]
  );

  const estimatedFormTins = useMemo(
    () => estimateTinsForBlends(formBlends, formCoverDays),
    [estimateTinsForBlends, formBlends, formCoverDays]
  );

  const fetchSchedules = useCallback(async () => {
    const localItems = readLocalSchedules(uid);
    const { bridgeFb, db, authUid, canUseCloud } = getFirebaseContext();
    if (!canUseCloud) {
      if (mountedRef.current) setSchedules(localItems);
      return;
    }

    if (mountedRef.current) setLoadingCloud(true);
    try {
      const q = query(
        collection(db, 'auto_restock_schedules'),
        where('ownerId', '==', authUid),
        where('uid', '==', authUid),
        limit(25)
      );
      const snap = await getDocs(q);
      const merged = new Map<string, AutoRestockScheduleRecord>();
      for (const item of localItems) merged.set(item.id, item);
      for (const docSnap of snap.docs) {
        merged.set(docSnap.id, normalizeRecord(docSnap.data(), docSnap.id, 'cloud'));
      }
      const nextList = Array.from(merged.values()).sort((a, b) =>
        (a.nextRunDate || '').localeCompare(b.nextRunDate || '')
      );
      writeLocalSchedules(uid, nextList);
      if (mountedRef.current) setSchedules(nextList);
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
    void fetchSchedules();
  }, [fetchSchedules]);

  const openCreateForm = () => {
    setEditingId(null);
    setFormName(
      localize('Reposição Mensal da Carta', 'Monthly Menu Restock', 'Reposición Mensual')
    );
    setFormDay(5);
    setFormCoverDays(30);
    setFormPriority('normal');
    setFormBlends(demandByBlend.slice(0, 6).map((d) => d.blendName));
    setFormNotes('');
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
    const safeNotes = formNotes.trim().slice(0, 300);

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

    onStatusFeedback?.(
      'success',
      editingId
        ? localize(
            `Agenda "${cleanName}" atualizada.`,
            `Schedule "${cleanName}" updated.`,
            `Agenda "${cleanName}" actualizada.`
          )
        : localize(
            `Reposição mensal "${cleanName}" agendada (${totalTins} latas).`,
            `Monthly restock "${cleanName}" scheduled (${totalTins} tins).`,
            `Reposición mensual "${cleanName}" programada (${totalTins} latas).`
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

  const activeCount = useMemo(
    () => schedules.filter((s) => s.enabled).length,
    [schedules]
  );

  return (
    <section className="rounded-2xl border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#1E1A16] shadow-sm overflow-hidden">
      <div className="px-5 py-4 border-b border-[#EFE6D8] dark:border-[#2F2720] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#FAF4E8] dark:bg-[#2A2218] border border-[#E6D5BA] dark:border-[#4A3B28] flex items-center justify-center shrink-0">
            <CalendarClock className="w-5 h-5 text-[#8B2635] dark:text-[#F3D78E]" />
          </div>
          <div>
            <h3 className="font-serif text-base sm:text-lg font-bold text-[#1E1B18] dark:text-[#FAF8F5] leading-tight">
              {localize(
                'Reposição Mensal Automática',
                'Monthly Auto-Restock Schedule',
                'Reposición Mensual Automática'
              )}
            </h3>
            <p className="text-xs text-[#6B6256] dark:text-[#B5AA9A] mt-0.5 tabular-nums">
              {localize(
                `${activeCount} agenda(s) ativa(s) · cálculo por consumo de xícaras/dia (100 xícaras por lata 250g)`,
                `${activeCount} active schedule(s) · calculated from daily cup consumption (100 cups per 250g tin)`,
                `${activeCount} agenda(s) activa(s) · calculado por consumo diario (100 tazas por lata 250g)`
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void fetchSchedules()}
            disabled={loadingCloud}
            className="min-h-[40px] px-3 rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#1A1613] hover:bg-[#FAF4E8] dark:hover:bg-[#261E14] text-xs font-semibold text-[#5C564D] dark:text-[#C7BFB2] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            title={localize('Atualizar agendas', 'Refresh schedules', 'Actualizar agendas')}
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
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#70675A] dark:text-[#A89E90]">
                {localize(
                  'Blends incluídos na reposição',
                  'Blends included in restock',
                  'Blends incluidos'
                )}
              </span>
              <span className="text-xs font-semibold text-[#8B2635] dark:text-[#F3D78E] tabular-nums">
                {localize(
                  `Volume estimado: ${estimatedFormTins} latas (250g)`,
                  `Estimated volume: ${estimatedFormTins} tins (250g)`,
                  `Volumen estimado: ${estimatedFormTins} latas (250g)`
                )}
              </span>
            </div>

            {demandByBlend.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {demandByBlend.map(({ blendName, dailyCups }) => {
                  const selected = formBlends.includes(blendName);
                  return (
                    <button
                      key={blendName}
                      type="button"
                      onClick={() => toggleBlendSelection(blendName)}
                      className={`min-h-[40px] px-3 py-2 rounded-lg border text-left text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                        selected
                          ? 'border-[#8B2635] bg-[#8B2635]/8 text-[#1E1B18] dark:text-[#FAF8F5] dark:bg-[#8B2635]/20'
                          : 'border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#221D18] text-[#5C564D] dark:text-[#C7BFB2] hover:bg-[#FAF4E8] dark:hover:bg-[#2A2218]'
                      }`}
                    >
                      <span className="font-medium truncate">{blendName}</span>
                      <span className="text-[11px] text-[#70675A] dark:text-[#A89E90] tabular-nums shrink-0">
                        {dailyCups} {localize('xíc/d', 'cups/d', 'tz/d')}
                      </span>
                    </button>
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
                maxLength={300}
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
                'Crie uma agenda mensal com base no consumo real das suas cartas e propostas aprovadas para gerar pedidos em um clique.',
                'Create a monthly schedule based on real consumption from saved menus and approved proposals to trigger orders in one click.',
                'Cree una agenda mensual según el consumo real para generar pedidos en un clic.'
              )}
            </p>
          </div>
        ) : (
          schedules.map((item) => {
            const isBusy = busyId === item.id;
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
