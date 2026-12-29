/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  BellRing,
  Calendar,
  CalendarClock,
  CheckCircle2,
  Clock,
  Leaf,
  PencilLine,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import BlendImageOptimized from './BlendImageOptimized';
import {
  enableFcmPushAlerts,
  loadFcmSubscription,
  type FcmSubscriptionState,
} from '../services/talchaFcm';
import {
  buildSuggestedReminderCopy,
  combineDateTimeToIso,
  computePresetScheduleDate,
  computeProximityDate,
  createSeasonalReminder,
  deleteSeasonalReminder,
  dispatchSeasonalReminderNow,
  formatLocalDate,
  formatLocalTime,
  getSeasonProximitySummary,
  saveCatalogSeasonalWindow,
  SEASONAL_REMINDER_CONSTRAINTS,
  subscribeSeasonalCatalog,
  subscribeSeasonalReminders,
  updateSeasonalReminder,
  type ReminderAuthContext,
  type ReminderRecurrence,
  type ReminderScope,
  type ReminderStatus,
  type ReminderTopic,
  type ReminderTriggerType,
  type SeasonalBlendWindow,
  type SeasonalPushReminder,
} from '../services/seasonalRemindersService';

export interface SeasonalPushSchedulerCardProps {
  uid?: string | null;
  emailVerified?: boolean;
  isAdmin?: boolean;
  establishmentName?: string;
  catalogProducts?: Array<{ id?: string; name?: string; [k: string]: any }>;
  language?: 'pt' | 'en' | 'es';
  compact?: boolean;
  onStatusFeedback?: (type: 'success' | 'error', message: string) => void;
}

function formatDateBr(ymd: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd || '');
  if (!m) return ymd || '—';
  return `${m[3]}/${m[2]}/${m[1]}`;
}

function formatCountdown(
  iso: string,
  localize: (pt: string, en?: string, es?: string) => string
): string {
  const target = Date.parse(iso);
  if (Number.isNaN(target)) return '—';
  const diffMs = target - Date.now();
  if (diffMs <= 0) {
    return localize('Disparo imediato pendente', 'Due now', 'Listo para envío');
  }
  const mins = Math.ceil(diffMs / 60000);
  if (mins < 60) {
    return localize(`Em ${mins} min`, `In ${mins}m`, `En ${mins} min`);
  }
  const hours = Math.floor(mins / 60);
  if (hours < 24) {
    const remM = mins % 60;
    return remM > 0
      ? localize(`Em ${hours}h ${remM}m`, `In ${hours}h ${remM}m`, `En ${hours}h ${remM}m`)
      : localize(`Em ${hours}h`, `In ${hours}h`, `En ${hours}h`);
  }
  const days = Math.ceil(hours / 24);
  return localize(`Em ${days} dias`, `In ${days} days`, `En ${days} días`);
}

function normalizeSearch(val: string): string {
  return String(val || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export default function SeasonalPushSchedulerCard({
  uid,
  emailVerified = false,
  isAdmin = false,
  establishmentName = '',
  catalogProducts = [],
  language = 'pt',
  compact = false,
  onStatusFeedback,
}: SeasonalPushSchedulerCardProps) {
  const localize = useCallback(
    (pt: string, en?: string, es?: string) => {
      if (language === 'en') return en ?? pt;
      if (language === 'es') return es ?? pt;
      return pt;
    },
    [language]
  );

  const authCtx: ReminderAuthContext = useMemo(
    () => ({
      uid,
      emailVerified,
      isAdmin,
      establishmentName,
    }),
    [uid, emailVerified, isAdmin, establishmentName]
  );

  const [fcmState, setFcmState] = useState<FcmSubscriptionState | null>(null);
  const [enablingPush, setEnablingPush] = useState(false);

  const [seasonalBlends, setSeasonalBlends] = useState<SeasonalBlendWindow[]>([]);
  const [catalogSearch, setCatalogSearch] = useState('');
  const [catalogFilter, setCatalogFilter] = useState<'all' | 'seasonal'>('all');
  const [reminders, setReminders] = useState<SeasonalPushReminder[]>([]);
  const [statusFilter, setStatusFilter] = useState<'all' | ReminderStatus>('all');
  const [showAdminCatalogEditor, setShowAdminCatalogEditor] = useState(false);

  // Create form state
  const [selectedBlendId, setSelectedBlendId] = useState('cherry-rose');
  const [activeProximityKey, setActiveProximityKey] = useState<string>('pre_7d');
  const [triggerType, setTriggerType] = useState<ReminderTriggerType>('pre_season_7d');
  const [scheduledDate, setScheduledDate] = useState(() => formatLocalDate(new Date()));
  const [scheduledTime, setScheduledTime] = useState('09:00');
  const [recurrence, setRecurrence] = useState<ReminderRecurrence>('once');
  const [topic, setTopic] = useState<ReminderTopic>('seasonal_stock_restock');
  const [targetScope, setTargetScope] = useState<ReminderScope>('self');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Admin catalog_seasonal quick editor state
  const [adminSeasonLabel, setAdminSeasonLabel] = useState('');
  const [adminStartDate, setAdminStartDate] = useState('');
  const [adminEndDate, setAdminEndDate] = useState('');
  const [adminIsSeasonal, setAdminIsSeasonal] = useState(true);
  const [adminNotes, setAdminNotes] = useState('');
  const [savingAdminSeason, setSavingAdminSeason] = useState(false);

  // Row interaction state
  const [busyRowId, setBusyRowId] = useState<string | null>(null);
  const [editingRowId, setEditingRowId] = useState<string | null>(null);
  const [editDate, setEditDate] = useState('');
  const [editTime, setEditTime] = useState('');
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [nowTick, setNowTick] = useState(() => Date.now());

  const showNotice = useCallback(
    (type: 'success' | 'error', text: string) => {
      setBanner({ type, text });
      onStatusFeedback?.(type, text);
      setTimeout(() => {
        setBanner((curr) => (curr?.text === text ? null : curr));
      }, 5000);
    },
    [onStatusFeedback]
  );

  // Load FCM opt-in state
  useEffect(() => {
    loadFcmSubscription(uid).then(setFcmState).catch(() => {});
    const onFcmUpdated = (ev: Event) => {
      const detail = (ev as CustomEvent<FcmSubscriptionState>)?.detail;
      if (detail) setFcmState(detail);
    };
    window.addEventListener('talcha_fcm_updated', onFcmUpdated);
    return () => window.removeEventListener('talcha_fcm_updated', onFcmUpdated);
  }, [uid]);

  // Subscribe catalog + Firestore seasonal harvest windows
  useEffect(() => {
    return subscribeSeasonalCatalog(catalogProducts, (windows) => {
      setSeasonalBlends(windows);
    });
  }, [catalogProducts]);

  // Subscribe seasonal push reminders
  useEffect(() => {
    return subscribeSeasonalReminders({
      uid,
      emailVerified,
      isAdmin,
      onUpdate: (list) => {
        setReminders(list);
      },
      onError: (msg) => {
        console.warn('[SeasonalPushSchedulerCard]', msg);
      },
    });
  }, [uid, emailVerified, isAdmin]);

  const selectedBlend = useMemo(() => {
    return (
      seasonalBlends.find((b) => b.blendId === selectedBlendId) ||
      seasonalBlends[0] ||
      null
    );
  }, [seasonalBlends, selectedBlendId]);

  const filteredCatalogBlends = useMemo(() => {
    const q = normalizeSearch(catalogSearch);
    return seasonalBlends.filter((b) => {
      if (catalogFilter === 'seasonal' && !b.isSeasonal) return false;
      if (!q) return true;
      const hay = normalizeSearch(
        [
          b.blendName,
          b.category,
          b.caffeine,
          b.seasonLabel,
          b.profileHeadline,
          b.benefitsText,
        ]
          .filter(Boolean)
          .join(' ')
      );
      return hay.includes(q);
    });
  }, [seasonalBlends, catalogSearch, catalogFilter]);

  // Populate initial & preset values when blend or trigger preset changes
  const initializedRef = useRef(false);
  const applyPresetFromBlend = useCallback(
    (blend: SeasonalBlendWindow | null, trigger: ReminderTriggerType) => {
      if (!blend) return;
      const preset = computePresetScheduleDate(blend, trigger);
      const copy = buildSuggestedReminderCopy(blend, trigger);
      setScheduledDate(preset.date);
      setScheduledTime(preset.time);
      setTitle(copy.title.slice(0, SEASONAL_REMINDER_CONSTRAINTS.MAX_TITLE_LEN));
      setMessage(copy.message.slice(0, SEASONAL_REMINDER_CONSTRAINTS.MAX_MESSAGE_LEN));
      setTopic(copy.topic);
    },
    []
  );

  useEffect(() => {
    if (!initializedRef.current && selectedBlend) {
      initializedRef.current = true;
      applyPresetFromBlend(selectedBlend, triggerType);
      setAdminSeasonLabel(selectedBlend.seasonLabel || '');
      setAdminStartDate(selectedBlend.startDate || '');
      setAdminEndDate(selectedBlend.endDate || '');
      setAdminIsSeasonal(selectedBlend.isSeasonal);
      setAdminNotes(selectedBlend.notes || '');
    }
  }, [selectedBlend, triggerType, applyPresetFromBlend]);

  const handleSelectBlend = (blendId: string) => {
    setSelectedBlendId(blendId);
    const nextBlend = seasonalBlends.find((b) => b.blendId === blendId) || null;
    applyPresetFromBlend(nextBlend, triggerType);
    if (nextBlend) {
      setAdminSeasonLabel(nextBlend.seasonLabel || '');
      setAdminStartDate(nextBlend.startDate || '');
      setAdminEndDate(nextBlend.endDate || '');
      setAdminIsSeasonal(nextBlend.isSeasonal);
      setAdminNotes(nextBlend.notes || '');
    }
  };

  const handleSelectTrigger = (nextTrigger: ReminderTriggerType) => {
    setTriggerType(nextTrigger);
    applyPresetFromBlend(selectedBlend, nextTrigger);
  };

  useEffect(() => {
    const onPrefillBlend = (ev: Event) => {
      const detail = (ev as CustomEvent<{ blendId?: string; blendName?: string }>)?.detail;
      if (!detail || seasonalBlends.length === 0) return;
      const targetId = normalizeSearch(detail.blendId || '');
      const targetName = normalizeSearch((detail.blendName || '').split('(')[0]);
      const match =
        seasonalBlends.find((b) => normalizeSearch(b.blendId) === targetId) ||
        seasonalBlends.find((b) => {
          const bn = normalizeSearch(b.blendName.split('(')[0]);
          return targetName && (bn === targetName || bn.includes(targetName) || targetName.includes(bn));
        });
      if (!match) return;
      setCatalogSearch('');
      setCatalogFilter('all');
      setSelectedBlendId(match.blendId);
      setActiveProximityKey('pre_7d');
      applyPresetFromBlend(match, 'pre_season_7d');
      setTriggerType('pre_season_7d');
      setAdminSeasonLabel(match.seasonLabel || '');
      setAdminStartDate(match.startDate || '');
      setAdminEndDate(match.endDate || '');
      setAdminIsSeasonal(match.isSeasonal);
      setAdminNotes(match.notes || '');
    };
    window.addEventListener('talcha_prefill_seasonal_reminder', onPrefillBlend);
    return () => window.removeEventListener('talcha_prefill_seasonal_reminder', onPrefillBlend);
  }, [seasonalBlends, applyPresetFromBlend]);

  const handleProximityPreset = (
    offsetKey: 'pre_15d' | 'pre_7d' | 'pre_3d' | 'start' | 'mid' | 'end_7d'
  ) => {
    if (!selectedBlend) return;
    setActiveProximityKey(offsetKey);
    const calc = computeProximityDate(selectedBlend, offsetKey);
    setTriggerType(calc.triggerType);
    setScheduledDate(calc.date);
    setScheduledTime(calc.time);

    const shortName = selectedBlend.blendName.split('(')[0].trim();
    const periodText = `${formatDateBr(selectedBlend.startDate)} a ${formatDateBr(
      selectedBlend.endDate
    )}`;

    if (offsetKey === 'pre_15d') {
      setTitle(`Planejamento Sazonal (15 dias): ${shortName}`);
      setMessage(
        `Faltam 15 dias para o ciclo sazonal de ${shortName} (${periodText}). Antecipe seu pedido B2B e prepare a brigada.`
      );
      setTopic('seasonal_stock_restock');
    } else if (offsetKey === 'pre_3d') {
      setTitle(`Contagem Regressiva (3 dias): ${shortName}`);
      setMessage(
        `Em 3 dias inicia a janela sazonal de ${shortName} (${periodText}). Confirme estoque e materiais de carta.`
      );
      setTopic('seasonal_stock_restock');
    } else {
      const copy = buildSuggestedReminderCopy(selectedBlend, calc.triggerType);
      setTitle(copy.title);
      setMessage(copy.message);
      setTopic(copy.topic);
    }
  };

  // Automatic client dispatcher loop + exact next-due timeout
  const dispatchingRef = useRef(false);
  const remindersRef = useRef<SeasonalPushReminder[]>([]);
  remindersRef.current = reminders;

  useEffect(() => {
    const runDueCheck = async () => {
      setNowTick(Date.now());
      if (dispatchingRef.current) return;
      const nowMs = Date.now();
      const dueList = remindersRef.current.filter((r) => {
        if (r.status !== 'agendado') return false;
        const t = Date.parse(r.scheduledForIso);
        return !Number.isNaN(t) && t <= nowMs;
      });
      if (dueList.length === 0) return;

      dispatchingRef.current = true;
      try {
        for (const item of dueList) {
          const res = await dispatchSeasonalReminderNow(item, authCtx, {
            isManualTrigger: false,
          });
          if (res.deliveredNotification || res.loggedToHistory) {
            showNotice(
              'success',
              localize(
                `Lembrete sazonal "${item.title}" disparado via Firebase Messaging.`,
                `Seasonal reminder "${item.title}" dispatched via Firebase Messaging.`,
                `Recordatorio "${item.title}" enviado por Firebase Messaging.`
              )
            );
          }
        }
      } finally {
        dispatchingRef.current = false;
      }
    };

    runDueCheck();
    const intervalId = window.setInterval(runDueCheck, 15000);

    let nearestTimer: number | null = null;
    const futureTimes = reminders
      .filter((r) => r.status === 'agendado')
      .map((r) => Date.parse(r.scheduledForIso))
      .filter((t) => !Number.isNaN(t) && t > Date.now())
      .sort((a, b) => a - b);

    if (futureTimes.length > 0) {
      const waitMs = Math.min(futureTimes[0] - Date.now() + 250, 2147483000);
      nearestTimer = window.setTimeout(() => {
        runDueCheck();
      }, Math.max(250, waitMs));
    }

    return () => {
      window.clearInterval(intervalId);
      if (nearestTimer !== null) window.clearTimeout(nearestTimer);
    };
  }, [reminders, authCtx, localize, showNotice]);

  const handleEnablePush = async () => {
    if (enablingPush) return;
    setEnablingPush(true);
    try {
      const next = await enableFcmPushAlerts({
        uid,
        seasonalStockAlerts: true,
        newBlendLaunches: true,
        monthlyReorder: true,
      });
      setFcmState(next);
      if (next.permissionStatus === 'granted') {
        showNotice(
          'success',
          localize(
            'Firebase Messaging ativado para notificações push de sazonalidade.',
            'Firebase Messaging enabled for seasonal push notifications.',
            'Firebase Messaging activado para notificaciones estacionales.'
          )
        );
      } else {
        showNotice(
          'error',
          next.statusMessage ||
            localize(
              'Autorize as notificações no navegador para receber alertas push.',
              'Allow browser notifications to receive push alerts.',
              'Permite las notificaciones en el navegador.'
            )
        );
      }
    } finally {
      setEnablingPush(false);
    }
  };

  const handleOneMinutePreset = () => {
    const soon = new Date(Date.now() + 60 * 1000);
    setActiveProximityKey('test_1m');
    setTriggerType('custom_date');
    setScheduledDate(formatLocalDate(soon));
    setScheduledTime(formatLocalTime(soon));
    if (selectedBlend && !title.trim()) {
      const copy = buildSuggestedReminderCopy(selectedBlend, 'custom_date');
      setTitle(copy.title);
      setMessage(copy.message);
    }
    showNotice(
      'success',
      localize(
        `Horário definido para ${formatLocalTime(soon)} (~1 min) para disparo automático via Push.`,
        `Scheduled for ${formatLocalTime(soon)} (~1m) for automatic test push.`,
        `Programado para las ${formatLocalTime(soon)} (~1 min).`
      )
    );
  };

  const handleCreateReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || !selectedBlend) return;
    if (!title.trim() || !message.trim()) {
      showNotice(
        'error',
        localize(
          'Informe o título e a mensagem da notificação push.',
          'Provide notification title and message.',
          'Ingresa título y mensaje.'
        )
      );
      return;
    }

    setSubmitting(true);
    try {
      if (
        typeof window !== 'undefined' &&
        'Notification' in window &&
        Notification.permission === 'default'
      ) {
        enableFcmPushAlerts({
          uid,
          seasonalStockAlerts: true,
          newBlendLaunches: true,
        })
          .then(setFcmState)
          .catch(() => {});
      }

      const res = await createSeasonalReminder(
        {
          blendId: selectedBlend.blendId,
          blendName: selectedBlend.blendName,
          seasonLabel: selectedBlend.seasonLabel,
          seasonStartDate: selectedBlend.startDate,
          seasonEndDate: selectedBlend.endDate,
          triggerType,
          scheduledDate,
          scheduledTime,
          recurrence,
          targetScope: isAdmin ? targetScope : 'self',
          topic,
          title: title.trim(),
          message: message.trim(),
          establishmentName,
        },
        authCtx
      );

      setReminders((prev) => [
        res.reminder,
        ...prev.filter((item) => item.id !== res.reminder.id),
      ]);

      showNotice(
        'success',
        res.syncedToCloud
          ? localize(
              `Lembrete para "${selectedBlend.blendName.split('(')[0].trim()}" configurado no Firebase Messaging para ${formatDateBr(
                res.reminder.scheduledDate
              )} às ${res.reminder.scheduledTime}.`,
              `Reminder configured in Firebase Messaging for ${res.reminder.scheduledDate} ${res.reminder.scheduledTime}.`,
              `Recordatorio configurado en Firebase Messaging para ${res.reminder.scheduledDate}.`
            )
          : localize(
              `Lembrete configurado para ${formatDateBr(
                res.reminder.scheduledDate
              )} às ${res.reminder.scheduledTime} no navegador.`,
              `Reminder configured locally for ${res.reminder.scheduledDate}.`,
              `Recordatorio configurado localmente.`
            )
      );
    } catch (err: any) {
      showNotice(
        'error',
        err?.message ||
          localize(
            'Não foi possível salvar o lembrete no Firebase.',
            'Could not save reminder in Firebase.',
            'No se pudo guardar el recordatorio.'
          )
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendNow = async (item: SeasonalPushReminder) => {
    if (busyRowId) return;
    setBusyRowId(item.id);
    try {
      const res = await dispatchSeasonalReminderNow(item, authCtx, {
        isManualTrigger: true,
      });
      setReminders((prev) =>
        prev.map((r) => (r.id === item.id ? res.reminder : r))
      );
      showNotice(
        'success',
        res.deliveredNotification
          ? localize(
              `Notificação push "${item.title}" enviada via Firebase Messaging.`,
              `Push notification "${item.title}" sent via Firebase Messaging.`,
              `Notificación push "${item.title}" enviada.`
            )
          : localize(
              `Alerta "${item.title}" registrada no histórico. Autorize o navegador para pop-ups de push.`,
              `Alert recorded in history. Grant browser permission for OS popups.`,
              `Alerta registrada en el historial.`
            )
      );
    } catch (err: any) {
      showNotice('error', err?.message || 'Falha ao disparar notificação.');
    } finally {
      setBusyRowId(null);
    }
  };

  const handleToggleCancel = async (item: SeasonalPushReminder) => {
    if (busyRowId) return;
    setBusyRowId(item.id);
    try {
      const nextStatus: ReminderStatus =
        item.status === 'cancelado' ? 'agendado' : 'cancelado';
      const updated = await updateSeasonalReminder(
        item,
        { status: nextStatus },
        authCtx
      );
      setReminders((prev) => prev.map((r) => (r.id === item.id ? updated : r)));
      showNotice(
        'success',
        nextStatus === 'cancelado'
          ? localize('Lembrete cancelado.', 'Reminder cancelled.', 'Recordatorio cancelado.')
          : localize('Lembrete reativado.', 'Reminder reactivated.', 'Recordatorio reactivado.')
      );
    } catch (err: any) {
      showNotice('error', err?.message || 'Erro ao alterar status.');
    } finally {
      setBusyRowId(null);
    }
  };

  const handleSaveReschedule = async (item: SeasonalPushReminder) => {
    if (busyRowId || !editDate || !editTime) return;
    setBusyRowId(item.id);
    try {
      const updated = await updateSeasonalReminder(
        item,
        {
          scheduledDate: editDate,
          scheduledTime: editTime,
          scheduledForIso: combineDateTimeToIso(editDate, editTime),
          status: 'agendado',
        },
        authCtx
      );
      setReminders((prev) => prev.map((r) => (r.id === item.id ? updated : r)));
      setEditingRowId(null);
      showNotice(
        'success',
        localize(
          `Disparo reagendado para ${formatDateBr(editDate)} às ${editTime}.`,
          `Rescheduled to ${editDate} ${editTime}.`,
          `Reprogramado para ${editDate} ${editTime}.`
        )
      );
    } catch (err: any) {
      showNotice('error', err?.message || 'Não foi possível reagendar.');
    } finally {
      setBusyRowId(null);
    }
  };

  const handleDeleteRow = async (item: SeasonalPushReminder) => {
    if (busyRowId) return;
    setBusyRowId(item.id);
    try {
      await deleteSeasonalReminder(item, authCtx);
      setReminders((prev) => prev.filter((r) => r.id !== item.id));
      showNotice(
        'success',
        localize('Lembrete excluído.', 'Reminder deleted.', 'Recordatorio eliminado.')
      );
    } catch (err: any) {
      showNotice('error', err?.message || 'Sem permissão para excluir lembrete.');
    } finally {
      setBusyRowId(null);
    }
  };

  const handleSaveAdminCatalogSeason = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !selectedBlend || savingAdminSeason) return;
    setSavingAdminSeason(true);
    try {
      await saveCatalogSeasonalWindow(
        {
          blendId: selectedBlend.blendId,
          blendName: selectedBlend.blendName,
          isSeasonal: adminIsSeasonal,
          seasonLabel: adminSeasonLabel,
          startDate: adminStartDate,
          endDate: adminEndDate,
          notes: adminNotes,
        },
        authCtx
      );
      showNotice(
        'success',
        localize(
          `Período sazonal de "${selectedBlend.blendName}" atualizado no catálogo Firestore.`,
          `Seasonal window for "${selectedBlend.blendName}" updated in Firestore.`,
          `Período estacional actualizado en Firestore.`
        )
      );
      setShowAdminCatalogEditor(false);
    } catch (err: any) {
      showNotice('error', err?.message || 'Falha ao atualizar período sazonal.');
    } finally {
      setSavingAdminSeason(false);
    }
  };

  const counts = useMemo(() => {
    const agendado = reminders.filter((r) => r.status === 'agendado').length;
    const enviado = reminders.filter((r) => r.status === 'enviado').length;
    const cancelado = reminders.filter((r) => r.status === 'cancelado').length;
    return { all: reminders.length, agendado, enviado, cancelado };
  }, [reminders]);

  const filteredReminders = useMemo(() => {
    const base =
      statusFilter === 'all'
        ? reminders
        : reminders.filter((r) => r.status === statusFilter);
    return compact ? base.slice(0, 6) : base;
  }, [reminders, statusFilter, compact]);

  const isPushReady = Boolean(
    fcmState?.enabled && fcmState?.permissionStatus === 'granted'
  );

  const selectedProximity = useMemo(() => {
    if (!selectedBlend) return null;
    return getSeasonProximitySummary(
      selectedBlend.startDate,
      selectedBlend.endDate,
      localize
    );
  }, [selectedBlend, localize]);

  void nowTick;

  return (
    <section
      id="seasonal-push-scheduler-section"
      aria-labelledby="heading-seasonal-push-scheduler"
      className="rounded-xl bg-white dark:bg-[#1A1613] border border-[#E5DACB] dark:border-[#352C23] p-5 sm:p-6 space-y-6"
    >
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-[#EDE3D5] dark:border-[#2E251D]">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#6E6659] dark:text-[#A89E90]">
            <span className="font-semibold text-[#8B2635] dark:text-[#E88E9B]">
              Firebase Messaging
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {seasonalBlends.length}{' '}
              {localize('blends no catálogo', 'catalog blends', 'blends en catálogo')}
            </span>
            <span aria-hidden="true">·</span>
            <span
              className={`font-semibold tabular-nums ${
                isPushReady
                  ? 'text-[#235428] dark:text-[#7FE08A]'
                  : 'text-[#8F5F14] dark:text-[#F2C374]'
              }`}
            >
              {isPushReady
                ? localize('Push FCM ativo', 'FCM Push active', 'Push FCM activo')
                : localize('Push aguardando ativação', 'Push awaiting opt-in', 'Push pendiente')}
            </span>
          </div>

          <h3
            id="heading-seasonal-push-scheduler"
            className="font-serif-editorial text-xl sm:text-2xl font-bold text-[#1E1B18] dark:text-[#FAF8F5] text-balance"
          >
            {localize(
              'Lembretes Push por Sazonalidade de Blends',
              'Seasonal Tea Blend Push Reminders',
              'Recordatorios Push por Estacionalidad de Blends'
            )}
          </h3>
          <p className="text-xs sm:text-sm text-[#6E6659] dark:text-[#A89E90] max-w-2xl leading-relaxed">
            {localize(
              'Selecione qualquer blend do catálogo Talchá e configure notificações push no Firebase Messaging para receber avisos automáticos em datas próximas ao início, meio ou encerramento da safra.',
              'Select any blend from the Talchá catalog and configure Firebase Messaging push reminders near its seasonal harvest dates.',
              'Selecciona un blend del catálogo y configura recordatorios push en Firebase Messaging cerca de su temporada.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {!isPushReady && (
            <button
              type="button"
              onClick={handleEnablePush}
              disabled={enablingPush}
              className="px-4 py-2 rounded-lg bg-[#2E6B34] hover:bg-[#235428] text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60 transition-colors"
            >
              {enablingPush ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <BellRing className="w-3.5 h-3.5" />
              )}
              <span>
                {localize(
                  'Ativar Push Firebase Messaging',
                  'Enable Firebase Push',
                  'Activar Push Firebase'
                )}
              </span>
            </button>
          )}

          {isAdmin && selectedBlend && (
            <button
              type="button"
              onClick={() => setShowAdminCatalogEditor((v) => !v)}
              className="px-4 py-2 rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] bg-[#FAF7F2] dark:bg-[#221C17] hover:border-[#C68A36] text-xs font-semibold text-[#1E1B18] dark:text-[#FAF8F5] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
            >
              <PencilLine className="w-3.5 h-3.5 text-[#C68A36]" />
              <span>
                {localize(
                  'Definir Janela Sazonal (Admin)',
                  'Edit Season Window (Admin)',
                  'Editar Temporada (Admin)'
                )}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Feedback Banner */}
      {banner && (
        <div
          role="status"
          className={`px-4 py-2.5 rounded-lg border text-xs font-medium flex items-center gap-2 ${
            banner.type === 'error'
              ? 'bg-[#FDF2F2] dark:bg-[#2A181A] border-[#8B2635]/40 text-[#8B2635] dark:text-[#F4A2AD]'
              : 'bg-[#F3FAF4] dark:bg-[#162719] border-[#2E6B34]/35 text-[#235428] dark:text-[#7FE08A]'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{banner.text}</span>
        </div>
      )}

      {/* Admin-only Catalog Seasonal Window Editor */}
      {isAdmin && showAdminCatalogEditor && selectedBlend && (
        <form
          onSubmit={handleSaveAdminCatalogSeason}
          className="rounded-lg border border-[#C68A36]/45 bg-[#FAF7F2] dark:bg-[#221C17] p-4 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-bold text-[#8F5F14] dark:text-[#F2C374]">
              {localize(
                `Período Sazonal no Catálogo (${selectedBlend.blendName})`,
                `Catalog Seasonal Window (${selectedBlend.blendName})`,
                `Ventana Estacional (${selectedBlend.blendName})`
              )}
            </div>
            <button
              type="button"
              onClick={() => setShowAdminCatalogEditor(false)}
              aria-label={localize('Fechar editor sazonal', 'Close editor', 'Cerrar')}
              className="text-[#6E6659] hover:text-[#1E1B18] dark:hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-[#5C564D] dark:text-[#C2B8AA] mb-1">
                {localize('Rótulo da Safra', 'Season Label', 'Etiqueta')}
              </label>
              <input
                type="text"
                maxLength={80}
                value={adminSeasonLabel}
                onChange={(e) => setAdminSeasonLabel(e.target.value)}
                placeholder="Ex: Safra Primavera"
                className="w-full rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#171310] px-3 py-2 text-xs text-[#1E1B18] dark:text-[#FAF8F5]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#5C564D] dark:text-[#C2B8AA] mb-1">
                {localize('Início', 'Start Date', 'Inicio')}
              </label>
              <input
                type="date"
                required
                value={adminStartDate}
                onChange={(e) => setAdminStartDate(e.target.value)}
                className="w-full rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#171310] px-3 py-2 text-xs text-[#1E1B18] dark:text-[#FAF8F5] tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#5C564D] dark:text-[#C2B8AA] mb-1">
                {localize('Encerramento', 'End Date', 'Fin')}
              </label>
              <input
                type="date"
                required
                min={adminStartDate}
                value={adminEndDate}
                onChange={(e) => setAdminEndDate(e.target.value)}
                className="w-full rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#171310] px-3 py-2 text-xs text-[#1E1B18] dark:text-[#FAF8F5] tabular-nums"
              />
            </div>
            <div className="flex items-end">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#1E1B18] dark:text-[#FAF8F5] pb-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={adminIsSeasonal}
                  onChange={(e) => setAdminIsSeasonal(e.target.checked)}
                  className="rounded border-[#C68A36] text-[#8B2635]"
                />
                <span>{localize('Marcar como Sazonal', 'Mark as Seasonal', 'Marcar Estacional')}</span>
              </label>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <input
              type="text"
              maxLength={240}
              value={adminNotes}
              onChange={(e) => setAdminNotes(e.target.value)}
              placeholder={localize(
                'Observações sobre disponibilidade ou lote (opcional)',
                'Seasonal availability notes (optional)',
                'Notas comerciales (opcional)'
              )}
              className="flex-1 rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#171310] px-3 py-2 text-xs text-[#1E1B18] dark:text-[#FAF8F5]"
            />
            <button
              type="submit"
              disabled={savingAdminSeason}
              className="px-4 py-2 rounded-lg bg-[#C68A36] hover:bg-[#AE7629] text-white text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              {savingAdminSeason
                ? localize('Salvando...', 'Saving...', 'Guardando...')
                : localize('Salvar no Catálogo', 'Save to Catalog', 'Guardar')}
            </button>
          </div>
        </form>
      )}

      {/* Main Split: 1. Catalog Blend Picker (Left) + 2. Firebase Messaging Reminder Configurator (Right) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left Column: Interactive Catalog Blend Picker */}
        <div className="xl:col-span-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-bold uppercase tracking-wider text-[#5C564D] dark:text-[#C2B8AA]">
              1. {localize('Selecionar Blend do Catálogo', 'Select Catalog Tea Blend', '1. Elegir Blend del Catálogo')}
            </div>

            <div
              role="tablist"
              aria-label={localize('Filtrar blends do catálogo', 'Filter catalog blends', 'Filtrar blends')}
              className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-[#FAF7F2] dark:bg-[#221C17] border border-[#E5DACB] dark:border-[#352C23]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={catalogFilter === 'all'}
                onClick={() => setCatalogFilter('all')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  catalogFilter === 'all'
                    ? 'bg-[#8B2635] text-white'
                    : 'text-[#5C564D] dark:text-[#C2B8AA] hover:text-[#1E1B18] dark:hover:text-white'
                }`}
              >
                {localize('Todos', 'All', 'Todos')} ({seasonalBlends.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={catalogFilter === 'seasonal'}
                onClick={() => setCatalogFilter('seasonal')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  catalogFilter === 'seasonal'
                    ? 'bg-[#8B2635] text-white'
                    : 'text-[#5C564D] dark:text-[#C2B8AA] hover:text-[#1E1B18] dark:hover:text-white'
                }`}
              >
                {localize('Sazonais', 'Seasonal', 'Estacionales')} (
                {seasonalBlends.filter((b) => b.isSeasonal).length})
              </button>
            </div>
          </div>

          {/* Search input within catalog */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#8A7F70] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={catalogSearch}
              onChange={(e) => setCatalogSearch(e.target.value)}
              placeholder={localize(
                'Buscar blend por nome, categoria ou ingrediente...',
                'Search blend by name, category, or ingredient...',
                'Buscar blend por nombre o categoría...'
              )}
              aria-label={localize('Buscar blend no catálogo', 'Search blend in catalog', 'Buscar blend')}
              className="w-full rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] bg-[#FAF7F2]/60 dark:bg-[#171310] pl-9 pr-3 py-2 text-xs text-[#1E1B18] dark:text-[#FAF8F5] placeholder:text-[#8A7F70]"
            />
          </div>

          {/* Scrollable Catalog List */}
          <div className="max-h-[380px] overflow-y-auto pr-1 divide-y divide-[#EDE3D5] dark:divide-[#2E251D] border border-[#E5DACB] dark:border-[#352C23] rounded-lg bg-[#FAF7F2]/35 dark:bg-[#16120F]">
            {filteredCatalogBlends.length === 0 ? (
              <div className="p-6 text-center text-xs text-[#6E6659] dark:text-[#A89E90]">
                {localize(
                  'Nenhum blend encontrado para esta busca no catálogo.',
                  'No catalog blends matched your filter.',
                  'No se encontraron blends.'
                )}
              </div>
            ) : (
              filteredCatalogBlends.map((blend) => {
                const isSelected = selectedBlend?.blendId === blend.blendId;
                const prox = getSeasonProximitySummary(
                  blend.startDate,
                  blend.endDate,
                  localize
                );
                const shortName = blend.blendName.split('(')[0].trim();
                return (
                  <button
                    key={blend.blendId}
                    type="button"
                    onClick={() => handleSelectBlend(blend.blendId)}
                    className={`w-full text-left p-3 flex items-center gap-3 transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#8B2635]/8 dark:bg-[#8B2635]/18'
                        : 'hover:bg-[#FAF7F2] dark:hover:bg-[#211B17]'
                    }`}
                  >
                    <div className="w-11 h-11 rounded-lg overflow-hidden shrink-0 border border-[#E5DACB] dark:border-[#352C23] bg-[#F3EDE2] dark:bg-[#221C17] flex items-center justify-center">
                      {blend.imageUrl ? (
                        <BlendImageOptimized
                          src={blend.imageUrl}
                          alt={shortName}
                          width={88}
                          height={88}
                          wrapperClassName="w-full h-full"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Leaf className="w-4 h-4 text-[#2E6B34] dark:text-[#7FE08A]" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-xs font-bold truncate ${
                            isSelected
                              ? 'text-[#8B2635] dark:text-[#F099A5]'
                              : 'text-[#1E1B18] dark:text-[#FAF8F5]'
                          }`}
                        >
                          {shortName}
                        </span>
                        <span
                          className={`text-[11px] font-semibold tabular-nums shrink-0 ${
                            blend.isSeasonal
                              ? prox.phase === 'ending_soon'
                                ? 'text-[#8B2635] dark:text-[#F099A5]'
                                : 'text-[#8F5F14] dark:text-[#F2C374]'
                              : 'text-[#6E6659] dark:text-[#A89E90]'
                          }`}
                        >
                          {blend.isSeasonal
                            ? prox.label
                            : localize('Sob demanda', 'On demand', 'Bajo demanda')}
                        </span>
                      </div>

                      <div className="text-[11px] text-[#6E6659] dark:text-[#A89E90] truncate mt-0.5">
                        {[
                          blend.category,
                          blend.seasonLabel,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </div>

                      <div className="text-[11px] text-[#5C564D] dark:text-[#C2B8AA] mt-0.5 tabular-nums flex items-center gap-1.5">
                        <Calendar className="w-3 h-3 text-[#C68A36] shrink-0" />
                        <span>
                          {formatDateBr(blend.startDate)} – {formatDateBr(blend.endDate)}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right Column: Firebase Messaging Seasonal Reminder Configurator */}
        <form
          onSubmit={handleCreateReminder}
          className="xl:col-span-7 space-y-4 rounded-lg border border-[#E5DACB] dark:border-[#352C23] bg-[#FAF7F2]/55 dark:bg-[#1E1915] p-4 sm:p-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#EDE3D5] dark:border-[#2E251D]">
            <div className="min-w-0">
              <div className="text-xs font-bold uppercase tracking-wider text-[#5C564D] dark:text-[#C2B8AA]">
                2.{' '}
                {localize(
                  'Configurar Lembrete no Firebase Messaging',
                  'Configure Firebase Messaging Reminder',
                  '2. Configurar Recordatorio Firebase'
                )}
              </div>
              {selectedBlend && (
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#1E1B18] dark:text-[#FAF8F5]">
                  <strong className="font-semibold">
                    {selectedBlend.blendName.split('(')[0].trim()}
                  </strong>
                  <span aria-hidden="true" className="text-[#8A7F70]">
                    ·
                  </span>
                  <span className="text-[#6E6659] dark:text-[#A89E90] tabular-nums">
                    {formatDateBr(selectedBlend.startDate)} – {formatDateBr(selectedBlend.endDate)}
                  </span>
                  {selectedProximity && (
                    <>
                      <span aria-hidden="true" className="text-[#8A7F70]">
                        ·
                      </span>
                      <span className="font-semibold text-[#235428] dark:text-[#7FE08A] tabular-nums">
                        {selectedProximity.label}
                      </span>
                    </>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleOneMinutePreset}
              className="px-3 py-1.5 rounded-lg border border-[#8B2635]/35 bg-white dark:bg-[#171310] hover:border-[#8B2635] text-[11px] font-semibold text-[#8B2635] dark:text-[#E88E9B] cursor-pointer whitespace-nowrap shrink-0"
            >
              {localize('Disparar em 1 min (teste)', 'Trigger in 1m (test)', 'Probar en 1 min')}
            </button>
          </div>

          {/* Quick Proximity Chips (Dates Near Seasonality) */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold text-[#5C564D] dark:text-[#C2B8AA]">
              {localize(
                'Atalhos de proximidade da sazonalidade:',
                'Seasonal proximity presets:',
                'Atajos de cercanía estacional:'
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  ['pre_15d', localize('15 dias antes', '15d before', '15d antes')],
                  ['pre_7d', localize('7 dias antes', '7d before', '7d antes')],
                  ['pre_3d', localize('3 dias antes', '3d before', '3d antes')],
                  ['start', localize('Início da safra', 'Season start', 'Inicio')],
                  ['mid', localize('Meio da safra', 'Mid-season', 'Mitad')],
                  ['end_7d', localize('7 dias antes do fim', '7d before end', '7d antes del fin')],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleProximityPreset(key)}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    activeProximityKey === key
                      ? 'bg-[#8B2635] border-[#8B2635] text-white'
                      : 'bg-white dark:bg-[#171310] border-[#DFD2BF] dark:border-[#3A3027] text-[#1E1B18] dark:text-[#FAF8F5] hover:border-[#C68A36]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Blend select fallback + Trigger + Date/Time */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label
                htmlFor="scheduler-blend-select"
                className="block text-[11px] font-semibold text-[#5C564D] dark:text-[#C2B8AA] mb-1"
              >
                {localize('Blend do Catálogo', 'Catalog Blend', 'Blend del Catálogo')}
              </label>
              <select
                id="scheduler-blend-select"
                value={selectedBlend?.blendId || selectedBlendId}
                onChange={(e) => handleSelectBlend(e.target.value)}
                className="w-full rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#171310] px-3 py-2 text-xs text-[#1E1B18] dark:text-[#FAF8F5]"
              >
                {seasonalBlends.map((b) => (
                  <option key={b.blendId} value={b.blendId}>
                    {b.blendName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="scheduler-trigger-select"
                className="block text-[11px] font-semibold text-[#5C564D] dark:text-[#C2B8AA] mb-1"
              >
                {localize('Tipo de Gatilho', 'Trigger Type', 'Tipo de Disparador')}
              </label>
              <select
                id="scheduler-trigger-select"
                value={triggerType}
                onChange={(e) =>
                  handleSelectTrigger(e.target.value as ReminderTriggerType)
                }
                className="w-full rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#171310] px-3 py-2 text-xs text-[#1E1B18] dark:text-[#FAF8F5]"
              >
                <option value="pre_season_7d">
                  {localize('7 dias antes do início', '7 days before start', '7 días antes del inicio')}
                </option>
                <option value="season_start">
                  {localize('Início do período sazonal', 'Season start date', 'Inicio del período')}
                </option>
                <option value="mid_season_restock">
                  {localize('Reposição meio de safra', 'Mid-season restock', 'Reposición mitad')}
                </option>
                <option value="season_ending_7d">
                  {localize('7 dias antes do encerramento', '7 days before ending', '7 días antes cierre')}
                </option>
                <option value="custom_date">
                  {localize('Data próxima personalizada', 'Custom proximity date', 'Fecha personalizada')}
                </option>
              </select>
            </div>

            <div>
              <label
                htmlFor="scheduler-date-input"
                className="block text-[11px] font-semibold text-[#5C564D] dark:text-[#C2B8AA] mb-1"
              >
                {localize('Data do Push', 'Push Date', 'Fecha Push')}
              </label>
              <input
                id="scheduler-date-input"
                type="date"
                required
                value={scheduledDate}
                onChange={(e) => {
                  setActiveProximityKey('custom');
                  setScheduledDate(e.target.value);
                }}
                className="w-full rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#171310] px-3 py-2 text-xs text-[#1E1B18] dark:text-[#FAF8F5] tabular-nums"
              />
            </div>

            <div>
              <label
                htmlFor="scheduler-time-input"
                className="block text-[11px] font-semibold text-[#5C564D] dark:text-[#C2B8AA] mb-1"
              >
                {localize('Horário', 'Time', 'Hora')}
              </label>
              <input
                id="scheduler-time-input"
                type="time"
                required
                value={scheduledTime}
                onChange={(e) => setScheduledTime(e.target.value)}
                className="w-full rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#171310] px-3 py-2 text-xs text-[#1E1B18] dark:text-[#FAF8F5] tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label
                htmlFor="scheduler-recurrence-select"
                className="block text-[11px] font-semibold text-[#5C564D] dark:text-[#C2B8AA] mb-1"
              >
                {localize('Recorrência', 'Recurrence', 'Recurrencia')}
              </label>
              <select
                id="scheduler-recurrence-select"
                value={recurrence}
                onChange={(e) => setRecurrence(e.target.value as ReminderRecurrence)}
                className="w-full rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#171310] px-3 py-2 text-xs text-[#1E1B18] dark:text-[#FAF8F5]"
              >
                <option value="once">
                  {localize('Disparo Único', 'One-time', 'Única vez')}
                </option>
                <option value="weekly">
                  {localize('Semanal durante a safra', 'Weekly reminder', 'Semanal')}
                </option>
                <option value="monthly">
                  {localize('Mensal de reposição', 'Monthly reminder', 'Mensual')}
                </option>
              </select>
            </div>

            <div>
              <label
                htmlFor="scheduler-topic-select"
                className="block text-[11px] font-semibold text-[#5C564D] dark:text-[#C2B8AA] mb-1"
              >
                {localize('Tópico Firebase Messaging', 'FCM Topic', 'Tópico FCM')}
              </label>
              <select
                id="scheduler-topic-select"
                value={topic}
                onChange={(e) => setTopic(e.target.value as ReminderTopic)}
                className="w-full rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#171310] px-3 py-2 text-xs text-[#1E1B18] dark:text-[#FAF8F5]"
              >
                <option value="seasonal_stock_restock">
                  {localize(
                    'Reposição Sazonal (seasonal_stock_restock)',
                    'Seasonal Stock (seasonal_stock_restock)',
                    'Reposición Estacional'
                  )}
                </option>
                <option value="new_blend_launches">
                  {localize(
                    'Novos Lançamentos (new_blend_launches)',
                    'Blend Launches (new_blend_launches)',
                    'Lanzamientos de Blends'
                  )}
                </option>
              </select>
            </div>

            {isAdmin ? (
              <div>
                <label
                  htmlFor="scheduler-scope-select"
                  className="block text-[11px] font-semibold text-[#5C564D] dark:text-[#C2B8AA] mb-1"
                >
                  {localize('Destinatários (Admin)', 'Audience (Admin)', 'Audiencia')}
                </label>
                <select
                  id="scheduler-scope-select"
                  value={targetScope}
                  onChange={(e) => setTargetScope(e.target.value as ReminderScope)}
                  className="w-full rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#171310] px-3 py-2 text-xs text-[#1E1B18] dark:text-[#FAF8F5]"
                >
                  <option value="all_partners">
                    {localize('Todos os Parceiros B2B', 'All B2B Partners', 'Todos los Socios B2B')}
                  </option>
                  <option value="self">
                    {localize('Somente Minha Conta', 'My Account Only', 'Solo Mi Cuenta')}
                  </option>
                </select>
              </div>
            ) : (
              <div className="flex flex-col justify-end">
                <div className="rounded-lg border border-[#E5DACB] dark:border-[#352C23] bg-white/80 dark:bg-[#171310] px-3 py-2 text-[11px] text-[#5C564D] dark:text-[#C2B8AA] flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#2E6B34] dark:text-[#7FE08A] shrink-0" />
                  <span className="truncate">
                    {localize('Alerta da sua conta B2B', 'Private B2B alert', 'Alerta privada B2B')}
                  </span>
                </div>
              </div>
            )}
          </div>

          <div className="space-y-3">
            <div>
              <label
                htmlFor="scheduler-title-input"
                className="block text-[11px] font-semibold text-[#5C564D] dark:text-[#C2B8AA] mb-1"
              >
                {localize('Título da Notificação Push', 'Push Title', 'Título Push')}
              </label>
              <input
                id="scheduler-title-input"
                type="text"
                required
                maxLength={SEASONAL_REMINDER_CONSTRAINTS.MAX_TITLE_LEN}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#171310] px-3 py-2 text-xs font-medium text-[#1E1B18] dark:text-[#FAF8F5]"
              />
            </div>

            <div>
              <label
                htmlFor="scheduler-message-input"
                className="block text-[11px] font-semibold text-[#5C564D] dark:text-[#C2B8AA] mb-1"
              >
                {localize('Mensagem do Lembrete', 'Reminder Message', 'Mensaje')}
              </label>
              <textarea
                id="scheduler-message-input"
                required
                rows={2}
                maxLength={SEASONAL_REMINDER_CONSTRAINTS.MAX_MESSAGE_LEN}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="w-full rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#171310] px-3 py-2 text-xs text-[#1E1B18] dark:text-[#FAF8F5]"
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <span className="text-[11px] text-[#6E6659] dark:text-[#A89E90]">
              {uid && emailVerified
                ? localize(
                    'Salvo em tempo real no Firestore e entregue via Firebase Messaging / Service Worker.',
                    'Synced to Firestore & delivered via Firebase Messaging / Service Worker.',
                    'Sincronizado en Firestore y Firebase Messaging.'
                  )
                : localize(
                    'Lembrete ativo neste navegador (faça login verificado para sincronizar na nuvem).',
                    'Active in browser (sign in verified for cloud sync).',
                    'Activo en navegador.'
                  )}
            </span>

            <button
              type="submit"
              id="scheduler-submit-btn"
              disabled={submitting}
              className="px-4 py-2 rounded-lg bg-[#8B2635] hover:bg-[#721F2B] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0 transition-colors"
            >
              {submitting ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Bell className="w-3.5 h-3.5" />
              )}
              <span>
                {submitting
                  ? localize('Salvando...', 'Scheduling...', 'Programando...')
                  : localize(
                      'Salvar Lembrete no Firebase Messaging',
                      'Save Firebase Messaging Reminder',
                      'Guardar en Firebase Messaging'
                    )}
              </span>
            </button>
          </div>
        </form>
      </div>

      {/* Scheduled Reminders List */}
      <div className="space-y-3 pt-2 border-t border-[#EDE3D5] dark:border-[#2E251D]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <span className="text-xs font-bold uppercase tracking-wider text-[#5C564D] dark:text-[#C2B8AA]">
              {localize('Lembretes Configurados', 'Configured Reminders', 'Recordatorios Configurados')}
            </span>

            <div
              role="tablist"
              aria-label={localize('Filtrar lembretes', 'Filter reminders', 'Filtrar recordatorios')}
              className="inline-flex flex-wrap items-center gap-1 p-0.5 rounded-lg bg-[#FAF7F2] dark:bg-[#221C17] border border-[#E5DACB] dark:border-[#352C23]"
            >
              {(
                [
                  ['all', localize('Todos', 'All', 'Todos'), counts.all],
                  ['agendado', localize('Agendados', 'Scheduled', 'Programados'), counts.agendado],
                  ['enviado', localize('Enviados', 'Sent', 'Enviados'), counts.enviado],
                  ['cancelado', localize('Cancelados', 'Cancelled', 'Cancelados'), counts.cancelado],
                ] as const
              ).map(([key, label, count]) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={statusFilter === key}
                  onClick={() => setStatusFilter(key)}
                  className={`talcha-tab-pill px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer tabular-nums whitespace-nowrap shrink-0 ${
                    statusFilter === key
                      ? 'bg-[#8B2635] text-white shadow-sm'
                      : 'text-[#5C564D] dark:text-[#C2B8AA] hover:text-[#1E1B18] dark:hover:text-white'
                  }`}
                >
                  {label} ({count})
                </button>
              ))}
            </div>
          </div>

          <span className="text-[11px] text-[#6E6659] dark:text-[#A89E90] tabular-nums">
            {counts.agendado} {localize('pendentes', 'pending', 'pendientes')} · {counts.enviado}{' '}
            {localize('disparados', 'sent', 'enviados')}
          </span>
        </div>

        {filteredReminders.length === 0 ? (
          <div
            key={`reminders-empty-${statusFilter}`}
            className="talcha-empty-state rounded-2xl border border-dashed border-[#D9C8B0] dark:border-[#3A3027] bg-[#FAF7F2]/75 dark:bg-[#1D1813] py-10 px-5 text-center space-y-3.5"
          >
            <div className="talcha-empty-icon w-12 h-12 rounded-2xl bg-white dark:bg-[#26201A] border border-[#E5DACB] dark:border-[#3B3229] shadow-sm flex items-center justify-center mx-auto text-[#C68A36]">
              <CalendarClock className="w-5 h-5" />
            </div>
            <div className="space-y-1 max-w-md mx-auto">
              <div className="font-serif-editorial text-base font-bold text-[#1E1B18] dark:text-[#FAF8F5]">
                {localize(
                  'Nenhum lembrete configurado neste filtro',
                  'No reminders in this filter',
                  'Sin recordatorios en este filtro'
                )}
              </div>
              <p className="text-xs text-[#6E6659] dark:text-[#A89E90] leading-relaxed">
                {localize(
                  'Escolha um blend do catálogo acima e salve um lembrete para receber alertas antes da sazonalidade.',
                  'Select a catalog blend above and save a reminder to receive alerts before seasonality.',
                  'Selecciona un blend arriba para configurar alertas push.'
                )}
              </p>
            </div>
            {statusFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setStatusFilter('all')}
                className="talcha-tactile inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#171310] hover:border-[#8B2635] text-xs font-semibold text-[#1E1B18] dark:text-[#FAF8F5] cursor-pointer"
              >
                <span>{localize('Ver todos os lembretes', 'Show all reminders', 'Ver todos')}</span>
              </button>
            )}
          </div>
        ) : (
          <div
            key={`reminders-list-${statusFilter}`}
            className="talcha-panel-enter divide-y divide-[#EDE3D5] dark:divide-[#2E251D] border border-[#E5DACB] dark:border-[#352C23] rounded-lg bg-white dark:bg-[#171310]"
          >
            {filteredReminders.map((item) => {
              const canMutate =
                isAdmin ||
                !uid ||
                item._source === 'local' ||
                item.ownerId === uid.replace(/[^a-zA-Z0-9_-]/g, '');
              const isBusy = busyRowId === item.id;
              const isEditing = editingRowId === item.id;

              const statusColorClass =
                item.status === 'agendado'
                  ? 'text-[#8F5F14] dark:text-[#F2C374]'
                  : item.status === 'enviado'
                  ? 'text-[#235428] dark:text-[#7FE08A]'
                  : 'text-[#6E6659] dark:text-[#A89E90]';

              const statusLabel =
                item.status === 'agendado'
                  ? localize('Agendado', 'Scheduled', 'Programado')
                  : item.status === 'enviado'
                  ? localize('Enviado', 'Dispatched', 'Enviado')
                  : localize('Cancelado', 'Cancelled', 'Cancelado');

              const recurrenceLabel =
                item.recurrence === 'weekly'
                  ? localize('Semanal', 'Weekly', 'Semanal')
                  : item.recurrence === 'monthly'
                  ? localize('Mensal', 'Monthly', 'Mensual')
                  : localize('Disparo único', 'One-time', 'Único');

              return (
                <article key={item.id} className="p-4 space-y-2">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#6E6659] dark:text-[#A89E90]">
                        <span className={`font-bold uppercase tracking-wide ${statusColorClass}`}>
                          {statusLabel}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-[#1E1B18] dark:text-[#FAF8F5]">
                          {item.blendName.split('(')[0].trim()}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{recurrenceLabel}</span>
                        {item.targetScope === 'all_partners' && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-semibold text-[#8B2635] dark:text-[#E88E9B]">
                              {localize('Todos os Parceiros B2B', 'All B2B Partners', 'Todos los Socios')}
                            </span>
                          </>
                        )}
                      </div>

                      <h4 className="text-sm font-bold text-[#1E1B18] dark:text-[#FAF8F5]">
                        {item.title}
                      </h4>
                      <p className="text-xs text-[#5C564D] dark:text-[#C2B8AA] leading-relaxed">
                        {item.message}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleSendNow(item)}
                        className="px-3 py-1.5 rounded-lg bg-[#8B2635] hover:bg-[#721F2B] text-white text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
                      >
                        <Send className="w-3 h-3" />
                        <span>{localize('Enviar Agora', 'Send Now', 'Enviar Ahora')}</span>
                      </button>

                      {canMutate && (
                        <>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => {
                              if (isEditing) {
                                setEditingRowId(null);
                              } else {
                                setEditingRowId(item.id);
                                setEditDate(item.scheduledDate);
                                setEditTime(item.scheduledTime);
                              }
                            }}
                            className="px-3 py-1.5 rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#221C17] hover:border-[#C68A36] text-[11px] font-semibold text-[#1E1B18] dark:text-[#FAF8F5] cursor-pointer whitespace-nowrap shrink-0"
                          >
                            {localize('Reagendar', 'Reschedule', 'Reprogramar')}
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleToggleCancel(item)}
                            className="px-3 py-1.5 rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#221C17] hover:border-[#8B2635] text-[11px] font-semibold text-[#5C564D] dark:text-[#C2B8AA] cursor-pointer whitespace-nowrap shrink-0"
                          >
                            {item.status === 'cancelado'
                              ? localize('Reativar', 'Reactivate', 'Reactivar')
                              : localize('Cancelar', 'Cancel', 'Cancelar')}
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            aria-label={localize('Excluir lembrete', 'Delete reminder', 'Eliminar')}
                            onClick={() => handleDeleteRow(item)}
                            className="p-1.5 rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#221C17] hover:border-[#8B2635] text-[#8B2635] dark:text-[#E88E9B] cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {isEditing && (
                    <div className="flex flex-wrap items-center gap-2 pt-2">
                      <input
                        type="date"
                        value={editDate}
                        onChange={(e) => setEditDate(e.target.value)}
                        className="rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] bg-[#FAF7F2] dark:bg-[#1A1613] px-2.5 py-1.5 text-xs text-[#1E1B18] dark:text-[#FAF8F5] tabular-nums"
                      />
                      <input
                        type="time"
                        value={editTime}
                        onChange={(e) => setEditTime(e.target.value)}
                        className="rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] bg-[#FAF7F2] dark:bg-[#1A1613] px-2.5 py-1.5 text-xs text-[#1E1B18] dark:text-[#FAF8F5] tabular-nums"
                      />
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleSaveReschedule(item)}
                        className="px-3 py-1.5 rounded-lg bg-[#2E6B34] hover:bg-[#235428] text-white text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                      >
                        {localize('Confirmar', 'Confirm', 'Confirmar')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingRowId(null)}
                        className="px-2.5 py-1.5 rounded-lg text-xs text-[#6E6659] cursor-pointer whitespace-nowrap shrink-0"
                      >
                        {localize('Fechar', 'Close', 'Cerrar')}
                      </button>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#6E6659] dark:text-[#A89E90] tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3 text-[#C68A36]" />
                      <span>
                        {localize('Disparo:', 'Scheduled:', 'Programado:')}{' '}
                        <strong className="text-[#1E1B18] dark:text-[#FAF8F5]">
                          {formatDateBr(item.scheduledDate)} · {item.scheduledTime}
                        </strong>
                      </span>
                    </span>

                    {item.status === 'agendado' && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-[#8B2635] dark:text-[#E88E9B]">
                          {formatCountdown(item.scheduledForIso, localize)}
                        </span>
                      </>
                    )}

                    <span aria-hidden="true">·</span>
                    <span>
                      {localize('Safra:', 'Season:', 'Temporada:')}{' '}
                      {formatDateBr(item.seasonStartDate)} – {formatDateBr(item.seasonEndDate)}
                    </span>

                    {item.dispatchCount > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#235428] dark:text-[#7FE08A] font-medium">
                          {localize(
                            `Enviado ${item.dispatchCount}x`,
                            `Sent ${item.dispatchCount}x`,
                            `Enviado ${item.dispatchCount}x`
                          )}
                        </span>
                      </>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
