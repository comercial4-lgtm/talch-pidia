/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BellOff,
  BellRing,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  History,
  KeyRound,
  Moon,
  PackageCheck,
  RefreshCw,
  Send,
  Settings2,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  clearFcmHistory,
  enableFcmPushAlerts,
  getFcmDiagnostics,
  loadFcmAutomationConfig,
  loadFcmHistory,
  loadFcmSubscription,
  refreshFcmToken,
  revokeFcmToken,
  saveFcmAutomationConfig,
  triggerFcmPreviewNotification,
  updateFcmTopicPreferences,
  type FcmAutomationConfig,
  type FcmDiagnostics,
  type FcmDigestFrequency,
  type FcmHistoryItem,
  type FcmSubscriptionState,
  type FcmTopicId,
} from '../services/talchaFcm';

export interface FcmPushAlertsCardProps {
  uid?: string | null;
  language?: 'pt' | 'en' | 'es';
  compact?: boolean;
  defaultTab?: 'regras' | 'simulador' | 'diagnostico';
  onStatusFeedback?: (type: 'success' | 'error', message: string) => void;
}

type PanelTab = 'regras' | 'simulador' | 'diagnostico';
type PreviewChannel = 'seasonal_restock' | 'new_blend' | 'monthly_reorder';

const THRESHOLD_DAYS_OPTIONS: Array<7 | 14 | 21 | 30> = [7, 14, 21, 30];
const SEASONAL_LEAD_OPTIONS: Array<0 | 7 | 14> = [0, 7, 14];

const TOPIC_META: Record<
  FcmTopicId,
  { pt: string; en: string; es: string; colorClass: string }
> = {
  seasonal_stock_restock: {
    pt: 'Reposição de Estoque',
    en: 'Stock Restock',
    es: 'Reposición de Stock',
    colorClass: 'bg-[#C68A36]/15 text-[#8F5F14] dark:text-[#F2C374] border-[#C68A36]/30',
  },
  new_blend_launches: {
    pt: 'Lançamentos Sazonais',
    en: 'Seasonal Launches',
    es: 'Lanzamientos Estacionales',
    colorClass: 'bg-[#8B2635]/12 text-[#8B2635] dark:text-[#E88E9B] border-[#8B2635]/25',
  },
  monthly_reorder: {
    pt: 'Reposição Mensal',
    en: 'Monthly Reorder',
    es: 'Reposición Mensual',
    colorClass: 'bg-[#2E6B34]/12 text-[#235428] dark:text-[#7FE08A] border-[#2E6B34]/25',
  },
};

function formatTimeAgo(iso: string): string {
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return '—';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'Agora';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} min atrás`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h atrás`;
  return new Date(ts).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function FcmPushAlertsCard({
  uid,
  language = 'pt',
  compact = false,
  defaultTab = 'regras',
  onStatusFeedback,
}: FcmPushAlertsCardProps) {
  const localize = useCallback(
    (pt: string, en?: string, es?: string) => {
      if (language === 'en') return en ?? pt;
      if (language === 'es') return es ?? pt;
      return pt;
    },
    [language]
  );

  const [subState, setSubState] = useState<FcmSubscriptionState | null>(null);
  const [config, setConfig] = useState<FcmAutomationConfig>(() =>
    loadFcmAutomationConfig(uid)
  );
  const [history, setHistory] = useState<FcmHistoryItem[]>(() =>
    loadFcmHistory(uid)
  );
  const [diagnostics, setDiagnostics] = useState<FcmDiagnostics | null>(null);
  const [diagLoading, setDiagLoading] = useState(false);

  const [busy, setBusy] = useState(false);
  const [tokenBusy, setTokenBusy] = useState(false);
  const [testingKind, setTestingKind] = useState<PreviewChannel | null>(null);
  const [previewChannel, setPreviewChannel] =
    useState<PreviewChannel>('seasonal_restock');
  const [activeTab, setActiveTab] = useState<PanelTab>(defaultTab);
  const [expandedCompact, setExpandedCompact] = useState(!compact);
  const [copiedToken, setCopiedToken] = useState(false);
  const [localBanner, setLocalBanner] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const refreshState = useCallback(async () => {
    const loaded = await loadFcmSubscription(uid);
    setSubState(loaded);
    setConfig(loadFcmAutomationConfig(uid));
    setHistory(loadFcmHistory(uid));
  }, [uid]);

  const runDiagnostics = useCallback(async () => {
    setDiagLoading(true);
    try {
      const diag = await getFcmDiagnostics();
      setDiagnostics(diag);
    } finally {
      setDiagLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshState();
    runDiagnostics();

    const onSync = (ev: Event) => {
      const detail = (ev as CustomEvent<FcmSubscriptionState>)?.detail;
      if (detail) setSubState(detail);
    };
    const onConfigSync = (ev: Event) => {
      const detail = (ev as CustomEvent<FcmAutomationConfig>)?.detail;
      if (detail) setConfig(detail);
    };
    const onThresholdSync = (ev: Event) => {
      const days = Number((ev as CustomEvent)?.detail?.days);
      if ([7, 14, 21, 30].includes(days)) {
        setConfig((prev) =>
          prev.thresholdDays === days
            ? prev
            : { ...prev, thresholdDays: days as 7 | 14 | 21 | 30 }
        );
      }
    };
    const onHistorySync = (ev: Event) => {
      const detail = (ev as CustomEvent<FcmHistoryItem[]>)?.detail;
      if (Array.isArray(detail)) setHistory(detail);
    };

    window.addEventListener('talcha_fcm_updated', onSync);
    window.addEventListener('talcha_fcm_config_updated', onConfigSync);
    window.addEventListener('talcha_threshold_changed', onThresholdSync);
    window.addEventListener('talcha_fcm_history_updated', onHistorySync);
    return () => {
      window.removeEventListener('talcha_fcm_updated', onSync);
      window.removeEventListener('talcha_fcm_config_updated', onConfigSync);
      window.removeEventListener('talcha_threshold_changed', onThresholdSync);
      window.removeEventListener('talcha_fcm_history_updated', onHistorySync);
    };
  }, [refreshState, runDiagnostics]);

  const showMsg = (msg: string, isError = false) => {
    setLocalBanner({ type: isError ? 'error' : 'success', text: msg });
    onStatusFeedback?.(isError ? 'error' : 'success', msg);
    setTimeout(() => {
      setLocalBanner((curr) => (curr?.text === msg ? null : curr));
    }, 4500);
  };

  const handleToggleGlobalPush = async () => {
    if (busy || !subState) return;
    setBusy(true);
    try {
      if (!subState.enabled || subState.permissionStatus !== 'granted') {
        const next = await enableFcmPushAlerts({
          uid,
          seasonalStockAlerts: subState.seasonalStockAlerts,
          newBlendLaunches: subState.newBlendLaunches,
          monthlyReorder: subState.monthlyReorder,
        });
        setSubState(next);
        runDiagnostics();
        if (next.permissionStatus === 'granted') {
          showMsg(
            localize(
              'Notificações Push via Firebase Cloud Messaging ativadas.',
              'Firebase Cloud Messaging push alerts enabled.',
              'Notificaciones Push FCM activadas.'
            )
          );
        } else {
          showMsg(
            next.statusMessage ||
              localize(
                'Libere as notificações no navegador para ativar o FCM.',
                'Allow browser notifications to activate FCM.',
                'Habilita las notificaciones del navegador para activar FCM.'
              ),
            true
          );
        }
      } else {
        const next = await updateFcmTopicPreferences({ enabled: false }, uid);
        setSubState(next);
        showMsg(
          localize(
            'Alertas push pausados. Suas preferências permanecem salvas.',
            'Push alerts paused. Your preferences remain saved.',
            'Alertas push pausadas.'
          )
        );
      }
    } finally {
      setBusy(false);
    }
  };

  const handleToggleTopic = async (
    field: 'seasonalStockAlerts' | 'newBlendLaunches' | 'monthlyReorder'
  ) => {
    if (busy || !subState) return;
    setBusy(true);
    try {
      const nextVal = !subState[field];
      const next = await updateFcmTopicPreferences(
        {
          [field]: nextVal,
          enabled: nextVal ? true : subState.enabled,
        },
        uid
      );
      setSubState(next);
      showMsg(
        localize(
          'Canais de notificação atualizados e sincronizados.',
          'Notification channels updated and synced.',
          'Canales de notificación actualizados.'
        )
      );
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateConfig = (partial: Partial<FcmAutomationConfig>) => {
    const saved = saveFcmAutomationConfig(uid, partial);
    setConfig(saved);
    if (typeof partial.thresholdDays === 'number') {
      showMsg(
        localize(
          `Gatilho de estoque crítico sincronizado para ${saved.thresholdDays} dias.`,
          `Low-stock trigger synced to ${saved.thresholdDays} days.`,
          `Umbral de stock sincronizado a ${saved.thresholdDays} días.`
        )
      );
    } else {
      showMsg(
        localize(
          'Regras de automação push salvas.',
          'Push automation rules saved.',
          'Reglas de automatización guardadas.'
        )
      );
    }
  };

  const handleTestPush = async (kind: PreviewChannel) => {
    if (testingKind) return;
    setTestingKind(kind);
    try {
      const delivered = await triggerFcmPreviewNotification(kind, uid);
      setHistory(loadFcmHistory(uid));
      await refreshState();
      if (delivered) {
        showMsg(
          kind === 'seasonal_restock'
            ? localize(
                'Teste de alerta de reposição de estoque enviado.',
                'Stock replenishment test alert sent.',
                'Prueba de alerta de reposición enviada.'
              )
            : kind === 'monthly_reorder'
            ? localize(
                'Teste de lembrete mensal de reposição enviado.',
                'Monthly reorder test alert sent.',
                'Prueba de recordatorio mensual enviada.'
              )
            : localize(
                'Teste de lançamento sazonal enviado.',
                'Seasonal launch test alert sent.',
                'Prueba de lanzamiento estacional enviada.'
              )
        );
      } else {
        showMsg(
          localize(
            'Alerta registrado no histórico. Conceda permissão no navegador para receber pop-up push.',
            'Alert logged in history. Grant browser permission for live pop-up pushes.',
            'Alerta registrada. Permite notificaciones para recibir el pop-up.'
          ),
          false
        );
      }
    } finally {
      setTestingKind(null);
    }
  };

  const handleRefreshToken = async () => {
    if (tokenBusy) return;
    setTokenBusy(true);
    try {
      const next = await refreshFcmToken(uid);
      setSubState(next);
      await runDiagnostics();
      showMsg(
        next.statusMessage ||
          localize(
            'Status do token FCM atualizado.',
            'FCM token status refreshed.',
            'Estado del token FCM actualizado.'
          ),
        !next.fcmToken && next.permissionStatus !== 'granted'
      );
    } finally {
      setTokenBusy(false);
    }
  };

  const handleRevokeToken = async () => {
    if (tokenBusy) return;
    setTokenBusy(true);
    try {
      const next = await revokeFcmToken(uid);
      setSubState(next);
      await runDiagnostics();
      showMsg(
        localize(
          'Dispositivo desconectado e token FCM revogado.',
          'Device unsubscribed and FCM token revoked.',
          'Token FCM revocado en este dispositivo.'
        )
      );
    } finally {
      setTokenBusy(false);
    }
  };

  const handleCopyToken = async () => {
    if (!subState?.fcmToken) return;
    try {
      await navigator.clipboard.writeText(subState.fcmToken);
      setCopiedToken(true);
      setTimeout(() => setCopiedToken(false), 2000);
    } catch {
      showMsg(
        localize(
          'Não foi possível copiar o token.',
          'Could not copy token.',
          'No se pudo copiar el token.'
        ),
        true
      );
    }
  };

  const isActive = Boolean(
    subState?.enabled && subState?.permissionStatus === 'granted'
  );
  const activeTopicsCount = subState
    ? [
        subState.seasonalStockAlerts,
        subState.newBlendLaunches,
        subState.monthlyReorder,
      ].filter(Boolean).length
    : 0;

  const maskedToken =
    subState?.fcmToken && subState.fcmToken.length > 16
      ? `${subState.fcmToken.slice(0, 10)}…${subState.fcmToken.slice(-8)}`
      : subState?.fcmToken || '';

  const previewData = useMemo(() => {
    if (previewChannel === 'seasonal_restock') {
      return {
        topic: 'seasonal_stock_restock' as FcmTopicId,
        badge: localize('Estoque Crítico', 'Low Stock', 'Stock Crítico'),
        title: localize(
          'Reposição Crítica: Doce Amêndoa & Earl Grey',
          'Critical Restock: Doce Amêndoa & Earl Grey',
          'Reposición Crítica: Doce Amêndoa & Earl Grey'
        ),
        body: localize(
          `Estoque projetado abaixo de ${config.thresholdDays} dias. Novo lote homologado disponível no CD São Paulo.`,
          `Projected stock under ${config.thresholdDays} days. Approved batch ready at São Paulo warehouse.`,
          `Stock proyectado bajo ${config.thresholdDays} días. Nuevo lote disponible.`
        ),
        time: localize('Agora mesmo', 'Just now', 'Ahora mismo'),
      };
    }
    if (previewChannel === 'monthly_reorder') {
      return {
        topic: 'monthly_reorder' as FcmTopicId,
        badge: localize('Ciclo Mensal', 'Monthly Cycle', 'Ciclo Mensual'),
        title: localize(
          'Lembrete de Reposição Mensal Agendada',
          'Scheduled Monthly Reorder Reminder',
          'Recordatorio de Reposición Mensual'
        ),
        body: localize(
          'Seu pedido automático mensal vence em breve. Confira a quantidade sugerida conforme o consumo médio do salão.',
          'Your automated monthly order is coming up. Review suggested tins based on lounge consumption.',
          'Tu pedido automático vence pronto. Revisa las latas sugeridas.'
        ),
        time: localize('09:00 · Agendado', '09:00 · Scheduled', '09:00 · Programado'),
      };
    }
    return {
      topic: 'new_blend_launches' as FcmTopicId,
      badge: localize('Lançamento Sazonal', 'Seasonal Launch', 'Lanzamiento'),
      title: localize(
        'Novo Lançamento Sazonal: Cherry Rose',
        'New Seasonal Launch: Cherry Rose',
        'Nuevo Lanzamiento Estacional: Cherry Rose'
      ),
      body:
        config.seasonalLeadDays === 0
          ? localize(
              'Safra sazonal liberada hoje para cartas B2B. Reserve latas limitadas antes da virada da estação.',
              'Seasonal harvest released today for B2B menus. Reserve limited tins now.',
              'Cosecha estacional disponible hoy para cartas B2B.'
            )
          : localize(
              `Pré-lançamento B2B: liberação em ${config.seasonalLeadDays} dias. Garanta cota prioritária para seu salão.`,
              `B2B early access: launching in ${config.seasonalLeadDays} days. Reserve priority stock.`,
              `Acceso anticipado B2B: lanzamiento en ${config.seasonalLeadDays} días.`
            ),
      time:
        config.seasonalLeadDays === 0
          ? localize('No dia do lançamento', 'Launch day', 'Día del lanzamiento')
          : localize(
              `${config.seasonalLeadDays}d antes da safra`,
              `${config.seasonalLeadDays}d prior`,
              `${config.seasonalLeadDays}d antes`
            ),
    };
  }, [previewChannel, config.thresholdDays, config.seasonalLeadDays, localize]);

  const digestLabel = (freq: FcmDigestFrequency) => {
    if (freq === 'daily_9am') {
      return localize('Diário (09:00)', 'Daily (09:00)', 'Diario (09:00)');
    }
    if (freq === 'weekly_mon') {
      return localize('Semanal (seg)', 'Weekly (Mon)', 'Semanal (lun)');
    }
    return localize('Tempo real', 'Real-time', 'Tiempo real');
  };

  return (
    <section
      id="fcm-push-config-panel"
      aria-labelledby="heading-fcm-push-alerts"
      className={`rounded-2xl bg-white dark:bg-[#1A1613] border border-[#E5DACB] dark:border-[#352C23] shadow-xs ${
        compact ? 'p-4 space-y-3.5' : 'p-5 sm:p-6 space-y-5'
      }`}
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 pb-4 border-b border-[#EDE3D5] dark:border-[#2E251D]">
        <div className="flex items-start gap-3 min-w-0">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
              isActive
                ? 'bg-[#2E6B34]/12 border-[#2E6B34]/25 text-[#235428] dark:text-[#7FE08A]'
                : subState?.permissionStatus === 'denied'
                ? 'bg-amber-500/12 border-amber-500/25 text-amber-800 dark:text-amber-300'
                : 'bg-[#8B2635]/10 border-[#8B2635]/20 text-[#8B2635] dark:text-[#E88E9B]'
            }`}
          >
            {isActive ? (
              <BellRing className="w-5 h-5" />
            ) : subState?.permissionStatus === 'denied' ? (
              <BellOff className="w-5 h-5" />
            ) : (
              <Bell className="w-5 h-5" />
            )}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[#8B2635] dark:text-[#E88E9B]">
              <span>Firebase Cloud Messaging</span>
              <span aria-hidden="true" className="text-[#C68A36]">
                ·
              </span>
              <span
                className={
                  isActive
                    ? 'text-[#235428] dark:text-[#7FE08A]'
                    : subState?.permissionStatus === 'denied'
                    ? 'text-amber-800 dark:text-amber-300'
                    : 'text-[#8F5F14] dark:text-[#F2C374]'
                }
              >
                {isActive
                  ? localize('Ativo & Sincronizado', 'Active & Synced', 'Activo y Sincronizado')
                  : subState?.permissionStatus === 'denied'
                  ? localize('Bloqueado no Navegador', 'Blocked in Browser', 'Bloqueado')
                  : subState?.permissionStatus === 'unsupported'
                  ? localize('Navegador não suportado', 'Unsupported Browser', 'No soportado')
                  : localize('Aguardando Ativação', 'Opt-in Available', 'Disponible')}
              </span>
            </div>
            <h3
              id="heading-fcm-push-alerts"
              className="font-serif-editorial text-lg sm:text-xl font-bold text-[#1E1B18] dark:text-[#FAF8F5] mt-0.5"
            >
              {localize(
                'Configuração de Notificações Push B2B',
                'B2B Push Notification Settings',
                'Configuración de Notificaciones Push B2B'
              )}
            </h3>
            <p className="text-xs text-[#6E6659] dark:text-[#A89E90] mt-0.5">
              {localize(
                'Gerencie alertas automáticos de reposição de estoque, lembretes mensais e novos lançamentos sazonais via FCM.',
                'Manage automated stock replenishment alerts, monthly reorders, and seasonal launch pushes via FCM.',
                'Gestiona alertas automáticas de reposición, ciclos mensuales y lanzamientos estacionales.'
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            id="fcm-optin-toggle-btn"
            disabled={busy || !subState}
            onClick={handleToggleGlobalPush}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60 ${
              isActive
                ? 'border border-[#DFD2BF] dark:border-[#3A3027] bg-[#FAF7F2] dark:bg-[#221C17] text-[#8B2635] dark:text-[#E88E9B] hover:bg-[#FDF2F2] dark:hover:bg-[#2C1A1C]'
                : 'bg-[#8B2635] hover:bg-[#721F2B] text-white shadow-xs'
            }`}
          >
            {busy ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            ) : isActive ? (
              <BellOff className="w-3.5 h-3.5" />
            ) : (
              <BellRing className="w-3.5 h-3.5" />
            )}
            <span>
              {isActive
                ? localize('Pausar Alertas Push', 'Pause Push Alerts', 'Pausar Alertas')
                : localize(
                    'Ativar Alertas Push (FCM)',
                    'Enable Push Alerts (FCM)',
                    'Activar Alertas (FCM)'
                  )}
            </span>
          </button>

          {compact && (
            <button
              type="button"
              onClick={() => setExpandedCompact((v) => !v)}
              className="px-3 py-2.5 rounded-xl border border-[#DFD2BF] dark:border-[#3A3027] bg-[#FAF7F2] dark:bg-[#221C17] hover:border-[#C68A36] text-xs font-semibold text-[#1E1B18] dark:text-[#FAF8F5] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Settings2 className="w-3.5 h-3.5" />
              <span>
                {expandedCompact
                  ? localize('Ocultar', 'Hide', 'Ocultar')
                  : localize('Configurar', 'Configure', 'Configurar')}
              </span>
              {expandedCompact ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
          )}
        </div>
      </div>

      {/* Browser Permission Blocked Notice */}
      {subState?.permissionStatus === 'denied' && (
        <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700 dark:text-amber-300" />
          <div className="space-y-0.5">
            <p className="font-bold">
              {localize(
                'Notificações bloqueadas nas permissões do navegador',
                'Notifications are blocked in browser permissions',
                'Notificaciones bloqueadas en el navegador'
              )}
            </p>
            <p className="text-[11px] opacity-90">
              {localize(
                'Clique no ícone de cadeado ou configurações ao lado da URL, altere Notificações para "Permitir" e recarregue esta página.',
                'Click the lock/settings icon beside the URL, switch Notifications to "Allow", and reload this page.',
                'Haz clic en el candado junto a la URL, cambia Notificaciones a "Permitir" y recarga.'
              )}
            </p>
          </div>
        </div>
      )}

      {/* KPI Summary Strip (Full mode) */}
      {!compact && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          <div className="rounded-xl bg-[#FAF7F2] dark:bg-[#221C17] border border-[#EDE3D5] dark:border-[#322921] p-3">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#7D7571] dark:text-[#A89E90]">
              {localize('Canais Ativos', 'Active Channels', 'Canales Activos')}
            </div>
            <div className="text-lg font-bold text-[#1E1B18] dark:text-[#FAF8F5] tabular-nums mt-0.5">
              {activeTopicsCount} / 3
            </div>
          </div>

          <div className="rounded-xl bg-[#FAF7F2] dark:bg-[#221C17] border border-[#EDE3D5] dark:border-[#322921] p-3">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#7D7571] dark:text-[#A89E90]">
              {localize('Gatilho de Estoque', 'Stock Trigger', 'Umbral de Stock')}
            </div>
            <div className="text-lg font-bold text-[#8B2635] dark:text-[#E88E9B] tabular-nums mt-0.5">
              ≤ {config.thresholdDays}d
            </div>
          </div>

          <div className="rounded-xl bg-[#FAF7F2] dark:bg-[#221C17] border border-[#EDE3D5] dark:border-[#322921] p-3">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#7D7571] dark:text-[#A89E90]">
              {localize('Aviso Sazonal', 'Seasonal Lead', 'Aviso Estacional')}
            </div>
            <div className="text-lg font-bold text-[#8F5F14] dark:text-[#F2C374] tabular-nums mt-0.5">
              {config.seasonalLeadDays === 0
                ? localize('No dia', 'Same day', 'El día')
                : `${config.seasonalLeadDays}d ${localize('antes', 'prior', 'antes')}`}
            </div>
          </div>

          <div className="rounded-xl bg-[#FAF7F2] dark:bg-[#221C17] border border-[#EDE3D5] dark:border-[#322921] p-3">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#7D7571] dark:text-[#A89E90]">
              {localize('Sincronização', 'Sync Status', 'Sincronización')}
            </div>
            <div className="text-sm font-bold text-[#235428] dark:text-[#7FE08A] mt-1 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span className="truncate">
                {subState?.syncedToCloud
                  ? localize('Cloud Firestore', 'Cloud Firestore', 'Cloud Firestore')
                  : localize('Local Ativo', 'Local Active', 'Local Activo')}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* 3 Topic Subscription Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {/* 1. Stock Replenishment */}
        <button
          type="button"
          id="fcm-topic-seasonal-btn"
          disabled={busy || !subState}
          onClick={() => handleToggleTopic('seasonalStockAlerts')}
          aria-pressed={Boolean(subState?.seasonalStockAlerts)}
          className={`text-left rounded-xl border p-4 transition-all cursor-pointer flex items-start justify-between gap-3 ${
            subState?.seasonalStockAlerts
              ? 'border-[#C68A36] bg-[#FAF7F2] dark:bg-[#221C17]'
              : 'border-[#E5DACB] dark:border-[#352C23] bg-white dark:bg-[#191512] opacity-75 hover:opacity-100'
          }`}
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#C68A36]/15 text-[#8F5F14] dark:text-[#F2C374] flex items-center justify-center shrink-0 mt-0.5">
              <PackageCheck className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-[#1E1B18] dark:text-[#FAF8F5]">
                {localize(
                  'Reposição de Estoque',
                  'Stock Replenishment',
                  'Reposición de Stock'
                )}
              </div>
              <p className="text-[11px] text-[#6E6659] dark:text-[#A89E90] mt-1 leading-relaxed">
                {localize(
                  `Alerta automático quando qualquer blend projetar menos de ${config.thresholdDays} dias ou houver chegada de lote sazonal.`,
                  `Auto-alert when any blend falls below ${config.thresholdDays} days or seasonal stock arrives.`,
                  `Alerta automática bajo ${config.thresholdDays} días o llegada de lote estacional.`
                )}
              </p>
            </div>
          </div>

          <span
            aria-hidden="true"
            className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
              subState?.seasonalStockAlerts
                ? 'bg-[#2E6B34] border-[#2E6B34] text-white'
                : 'border-[#BDB2A1] dark:border-[#4A4035]'
            }`}
          >
            {subState?.seasonalStockAlerts && <Check className="w-3.5 h-3.5" />}
          </span>
        </button>

        {/* 2. New Seasonal Launches */}
        <button
          type="button"
          id="fcm-topic-launches-btn"
          disabled={busy || !subState}
          onClick={() => handleToggleTopic('newBlendLaunches')}
          aria-pressed={Boolean(subState?.newBlendLaunches)}
          className={`text-left rounded-xl border p-4 transition-all cursor-pointer flex items-start justify-between gap-3 ${
            subState?.newBlendLaunches
              ? 'border-[#8B2635]/60 bg-[#FAF7F2] dark:bg-[#221C17]'
              : 'border-[#E5DACB] dark:border-[#352C23] bg-white dark:bg-[#191512] opacity-75 hover:opacity-100'
          }`}
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#8B2635]/12 text-[#8B2635] dark:text-[#E88E9B] flex items-center justify-center shrink-0 mt-0.5">
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-[#1E1B18] dark:text-[#FAF8F5]">
                {localize(
                  'Lançamentos Sazonais',
                  'Seasonal Launches',
                  'Lanzamientos Estacionales'
                )}
              </div>
              <p className="text-[11px] text-[#6E6659] dark:text-[#A89E90] mt-1 leading-relaxed">
                {localize(
                  'Aviso em primeira mão de novos blends autorais, safras raras e abertura de janelas sazonais B2B.',
                  'First-hand alerts for new signature blends, rare harvests, and seasonal windows.',
                  'Aviso anticipado de nuevos blends de autor y ventanas estacionales B2B.'
                )}
              </p>
            </div>
          </div>

          <span
            aria-hidden="true"
            className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
              subState?.newBlendLaunches
                ? 'bg-[#2E6B34] border-[#2E6B34] text-white'
                : 'border-[#BDB2A1] dark:border-[#4A4035]'
            }`}
          >
            {subState?.newBlendLaunches && <Check className="w-3.5 h-3.5" />}
          </span>
        </button>

        {/* 3. Monthly Automated Reorder */}
        <button
          type="button"
          id="fcm-topic-monthly-btn"
          disabled={busy || !subState}
          onClick={() => handleToggleTopic('monthlyReorder')}
          aria-pressed={Boolean(subState?.monthlyReorder)}
          className={`text-left rounded-xl border p-4 transition-all cursor-pointer flex items-start justify-between gap-3 ${
            subState?.monthlyReorder
              ? 'border-[#2E6B34]/60 bg-[#FAF7F2] dark:bg-[#221C17]'
              : 'border-[#E5DACB] dark:border-[#352C23] bg-white dark:bg-[#191512] opacity-75 hover:opacity-100'
          }`}
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#2E6B34]/12 text-[#235428] dark:text-[#7FE08A] flex items-center justify-center shrink-0 mt-0.5">
              <CalendarClock className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-[#1E1B18] dark:text-[#FAF8F5]">
                {localize(
                  'Reposição Mensal',
                  'Monthly Reorder',
                  'Reposición Mensual'
                )}
              </div>
              <p className="text-[11px] text-[#6E6659] dark:text-[#A89E90] mt-1 leading-relaxed">
                {localize(
                  'Lembrete prévio do ciclo mensal agendado com base no consumo médio diário do seu salão.',
                  'Advance reminder for your scheduled monthly cycle based on lounge consumption.',
                  'Recordatorio previo del ciclo mensual según consumo del salón.'
                )}
              </p>
            </div>
          </div>

          <span
            aria-hidden="true"
            className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
              subState?.monthlyReorder
                ? 'bg-[#2E6B34] border-[#2E6B34] text-white'
                : 'border-[#BDB2A1] dark:border-[#4A4035]'
            }`}
          >
            {subState?.monthlyReorder && <Check className="w-3.5 h-3.5" />}
          </span>
        </button>
      </div>

      {/* Interactive Configuration Area */}
      {expandedCompact && (
        <div className="rounded-xl border border-[#EDE3D5] dark:border-[#322921] bg-[#FAF7F2]/60 dark:bg-[#15120F] overflow-hidden">
          {/* Segmented Tabs */}
          <div
            role="tablist"
            aria-label={localize('Seções de configuração push', 'Push settings sections', 'Secciones de configuración')}
            className="flex flex-wrap items-center gap-1 p-2 border-b border-[#EDE3D5] dark:border-[#2E251D] bg-[#F5EFE6] dark:bg-[#1F1A15]"
          >
            {(
              [
                {
                  id: 'regras' as PanelTab,
                  label: localize('Regras & Gatilhos', 'Rules & Triggers', 'Reglas'),
                  icon: Settings2,
                },
                {
                  id: 'simulador' as PanelTab,
                  label: localize('Simulador & Histórico', 'Simulator & History', 'Simulador'),
                  icon: Send,
                },
                {
                  id: 'diagnostico' as PanelTab,
                  label: localize('Diagnóstico FCM', 'FCM Diagnostics', 'Diagnóstico'),
                  icon: KeyRound,
                },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[#8B2635] text-white shadow-xs'
                      : 'text-[#5C564D] dark:text-[#C2B8AA] hover:text-[#1E1B18] dark:hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                  {tab.id === 'simulador' && history.length > 0 && (
                    <span
                      className={`text-[10px] font-bold tabular-nums px-1.5 py-0.2 rounded ${
                        selected
                          ? 'bg-white/20 text-white'
                          : 'bg-[#E5DACB] dark:bg-[#352C23] text-[#5C564D] dark:text-[#C2B8AA]'
                      }`}
                    >
                      {history.length}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Tab Content */}
          <div className="p-4 sm:p-5">
            {activeTab === 'regras' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Stock Threshold */}
                <div className="rounded-xl bg-white dark:bg-[#1A1613] border border-[#E5DACB] dark:border-[#352C23] p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-bold text-[#1E1B18] dark:text-[#FAF8F5] flex items-center gap-1.5">
                      <PackageCheck className="w-3.5 h-3.5 text-[#C68A36]" />
                      <span>
                        {localize(
                          'Gatilho de estoque mínimo',
                          'Low-stock alert threshold',
                          'Umbral de stock mínimo'
                        )}
                      </span>
                    </div>
                    <span className="text-[11px] font-semibold text-[#8B2635] dark:text-[#E88E9B] tabular-nums">
                      ≤ {config.thresholdDays} {localize('dias', 'days', 'días')}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#6E6659] dark:text-[#A89E90]">
                    {localize(
                      'Sincronizado com o Monitor de Estoque e o Agendador de Reposição Mensal.',
                      'Synced with the Stock Monitor and Monthly Auto-Restock Scheduler.',
                      'Sincronizado con el Monitor de Stock y Reposición Mensual.'
                    )}
                  </p>
                  <div className="grid grid-cols-4 gap-2 pt-1">
                    {THRESHOLD_DAYS_OPTIONS.map((days) => (
                      <button
                        key={days}
                        type="button"
                        onClick={() => handleUpdateConfig({ thresholdDays: days })}
                        className={`py-2 rounded-lg text-xs font-bold border transition-colors cursor-pointer tabular-nums ${
                          config.thresholdDays === days
                            ? 'bg-[#8B2635] border-[#8B2635] text-white'
                            : 'bg-[#FAF7F2] dark:bg-[#221C17] border-[#E5DACB] dark:border-[#352C23] text-[#1E1B18] dark:text-[#FAF8F5] hover:border-[#C68A36]'
                        }`}
                      >
                        {days}d
                      </button>
                    ))}
                  </div>
                </div>

                {/* Seasonal Lead Time */}
                <div className="rounded-xl bg-white dark:bg-[#1A1613] border border-[#E5DACB] dark:border-[#352C23] p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-bold text-[#1E1B18] dark:text-[#FAF8F5] flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-[#8B2635] dark:text-[#E88E9B]" />
                      <span>
                        {localize(
                          'Antecedência de lançamentos sazonais',
                          'Seasonal launch lead notice',
                          'Antelación de lanzamientos'
                        )}
                      </span>
                    </div>
                  </div>
                  <p className="text-[11px] text-[#6E6659] dark:text-[#A89E90]">
                    {localize(
                      'Quando desejar ser avisado antes da abertura de uma nova safra ou blend.',
                      'Choose when to be notified before a new seasonal harvest goes live.',
                      'Elige cuándo recibir aviso antes de un nuevo lanzamiento estacional.'
                    )}
                  </p>
                  <div className="grid grid-cols-3 gap-2 pt-1">
                    {SEASONAL_LEAD_OPTIONS.map((lead) => (
                      <button
                        key={lead}
                        type="button"
                        onClick={() => handleUpdateConfig({ seasonalLeadDays: lead })}
                        className={`py-2 px-2 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                          config.seasonalLeadDays === lead
                            ? 'bg-[#8B2635] border-[#8B2635] text-white'
                            : 'bg-[#FAF7F2] dark:bg-[#221C17] border-[#E5DACB] dark:border-[#352C23] text-[#1E1B18] dark:text-[#FAF8F5] hover:border-[#C68A36]'
                        }`}
                      >
                        {lead === 0
                          ? localize('No dia', 'Same day', 'El día')
                          : localize(`${lead} dias antes`, `${lead}d prior`, `${lead}d antes`)}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Digest Cadence */}
                <div className="rounded-xl bg-white dark:bg-[#1A1613] border border-[#E5DACB] dark:border-[#352C23] p-4 space-y-2.5">
                  <div className="text-xs font-bold text-[#1E1B18] dark:text-[#FAF8F5] flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-[#2E6B34] dark:text-[#7FE08A]" />
                    <span>
                      {localize(
                        'Frequência de envio dos alertas',
                        'Alert delivery cadence',
                        'Frecuencia de envío'
                      )}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 pt-1">
                    {(['realtime', 'daily_9am', 'weekly_mon'] as FcmDigestFrequency[]).map(
                      (freq) => (
                        <button
                          key={freq}
                          type="button"
                          onClick={() => handleUpdateConfig({ digestFrequency: freq })}
                          className={`py-2 px-2 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                            config.digestFrequency === freq
                              ? 'bg-[#2E6B34] border-[#2E6B34] text-white'
                              : 'bg-[#FAF7F2] dark:bg-[#221C17] border-[#E5DACB] dark:border-[#352C23] text-[#1E1B18] dark:text-[#FAF8F5] hover:border-[#2E6B34]'
                          }`}
                        >
                          {digestLabel(freq)}
                        </button>
                      )
                    )}
                  </div>
                </div>

                {/* Quiet Hours */}
                <div className="rounded-xl bg-white dark:bg-[#1A1613] border border-[#E5DACB] dark:border-[#352C23] p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-bold text-[#1E1B18] dark:text-[#FAF8F5] flex items-center gap-1.5">
                      <Moon className="w-3.5 h-3.5 text-[#8F5F14] dark:text-[#F2C374]" />
                      <span>
                        {localize(
                          'Janela silenciosa (não perturbar)',
                          'Quiet hours (do not disturb)',
                          'Horario silencioso'
                        )}
                      </span>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={config.quietHoursEnabled}
                      onClick={() =>
                        handleUpdateConfig({
                          quietHoursEnabled: !config.quietHoursEnabled,
                        })
                      }
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer transition-colors ${
                        config.quietHoursEnabled
                          ? 'bg-[#2E6B34] text-white'
                          : 'bg-[#E5DACB] dark:bg-[#352C23] text-[#5C564D] dark:text-[#C2B8AA]'
                      }`}
                    >
                      {config.quietHoursEnabled
                        ? localize('Ativa', 'On', 'Activa')
                        : localize('Desligada', 'Off', 'Desactivada')}
                    </button>
                  </div>
                  <div className="flex items-center gap-3 pt-1">
                    <label className="flex-1 text-[11px] text-[#6E6659] dark:text-[#A89E90] space-y-1">
                      <span className="block font-semibold">
                        {localize('Início', 'Start', 'Inicio')}
                      </span>
                      <input
                        type="time"
                        disabled={!config.quietHoursEnabled}
                        value={config.quietStart}
                        onChange={(e) =>
                          handleUpdateConfig({ quietStart: e.target.value })
                        }
                        className="w-full rounded-lg border border-[#E5DACB] dark:border-[#352C23] bg-[#FAF7F2] dark:bg-[#221C17] px-2.5 py-1.5 text-xs font-semibold text-[#1E1B18] dark:text-[#FAF8F5] disabled:opacity-50"
                      />
                    </label>
                    <label className="flex-1 text-[11px] text-[#6E6659] dark:text-[#A89E90] space-y-1">
                      <span className="block font-semibold">
                        {localize('Término', 'End', 'Fin')}
                      </span>
                      <input
                        type="time"
                        disabled={!config.quietHoursEnabled}
                        value={config.quietEnd}
                        onChange={(e) =>
                          handleUpdateConfig({ quietEnd: e.target.value })
                        }
                        className="w-full rounded-lg border border-[#E5DACB] dark:border-[#352C23] bg-[#FAF7F2] dark:bg-[#221C17] px-2.5 py-1.5 text-xs font-semibold text-[#1E1B18] dark:text-[#FAF8F5] disabled:opacity-50"
                      />
                    </label>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'simulador' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Live Push Mockup */}
                <div className="space-y-3">
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        {
                          id: 'seasonal_restock' as PreviewChannel,
                          label: localize('Reposição', 'Restock', 'Reposición'),
                        },
                        {
                          id: 'new_blend' as PreviewChannel,
                          label: localize('Lançamento Sazonal', 'Seasonal Launch', 'Lanzamiento'),
                        },
                        {
                          id: 'monthly_reorder' as PreviewChannel,
                          label: localize('Ciclo Mensal', 'Monthly Cycle', 'Mensual'),
                        },
                      ] as const
                    ).map((ch) => (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => setPreviewChannel(ch.id)}
                        className={`px-3 py-1.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                          previewChannel === ch.id
                            ? 'bg-[#1E1B18] dark:bg-[#FAF8F5] border-[#1E1B18] dark:border-[#FAF8F5] text-white dark:text-[#1E1B18]'
                            : 'bg-white dark:bg-[#1A1613] border-[#E5DACB] dark:border-[#352C23] text-[#5C564D] dark:text-[#C2B8AA]'
                        }`}
                      >
                        {ch.label}
                      </button>
                    ))}
                  </div>

                  {/* Realistic Notification Preview Card */}
                  <div className="rounded-2xl border border-[#DFD2BF] dark:border-[#3D3329] bg-white dark:bg-[#1E1915] p-4 shadow-sm space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <img
                          src="/icon-192.png"
                          alt="Talchá"
                          className="w-6 h-6 rounded-md object-cover shrink-0 border border-[#E5DACB] dark:border-[#352C23]"
                        />
                        <span className="text-[11px] font-bold text-[#1E1B18] dark:text-[#FAF8F5] truncate">
                          Talchápidia B2B
                        </span>
                        <span className="text-[10px] font-semibold text-[#8B2635] dark:text-[#E88E9B]">
                          · {previewData.badge}
                        </span>
                      </div>
                      <span className="text-[10px] text-[#7D7571] dark:text-[#A89E90] whitespace-nowrap">
                        {previewData.time}
                      </span>
                    </div>

                    <div className="space-y-1">
                      <div className="text-xs font-bold text-[#1E1B18] dark:text-[#FAF8F5]">
                        {previewData.title}
                      </div>
                      <p className="text-[11px] text-[#5C564D] dark:text-[#C2B8AA] leading-relaxed">
                        {previewData.body}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 pt-1 border-t border-[#F0E8DB] dark:border-[#2E251D]">
                      <span className="text-[10px] font-bold text-[#8B2635] dark:text-[#E88E9B]">
                        {localize('Ver no Catálogo', 'View Catalog', 'Ver Catálogo')}
                      </span>
                      <span aria-hidden="true" className="text-[#C68A36]">
                        ·
                      </span>
                      <span className="text-[10px] font-bold text-[#2E6B34] dark:text-[#7FE08A]">
                        {localize('Falar no WhatsApp', 'WhatsApp B2B', 'WhatsApp B2B')}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={testingKind !== null}
                    onClick={() => handleTestPush(previewChannel)}
                    className="w-full py-2.5 px-4 rounded-xl bg-[#8B2635] hover:bg-[#721F2B] text-white text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {testingKind === previewChannel ? (
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Send className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {testingKind === previewChannel
                        ? localize('Enviando alerta teste...', 'Sending test alert...', 'Enviando...')
                        : localize('Disparar Teste Agora', 'Send Test Push Now', 'Enviar Prueba Ahora')}
                    </span>
                  </button>
                </div>

                {/* Delivery History */}
                <div className="rounded-xl bg-white dark:bg-[#1A1613] border border-[#E5DACB] dark:border-[#352C23] p-4 flex flex-col">
                  <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#EDE3D5] dark:border-[#2E251D]">
                    <div className="text-xs font-bold text-[#1E1B18] dark:text-[#FAF8F5] flex items-center gap-1.5">
                      <History className="w-3.5 h-3.5 text-[#C68A36]" />
                      <span>
                        {localize(
                          'Histórico recente de disparos',
                          'Recent push delivery log',
                          'Historial reciente'
                        )}
                      </span>
                    </div>
                    {history.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          clearFcmHistory(uid);
                          setHistory([]);
                        }}
                        className="text-[11px] font-semibold text-[#7D7571] hover:text-[#8B2635] dark:text-[#A89E90] dark:hover:text-[#E88E9B] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>{localize('Limpar', 'Clear', 'Limpiar')}</span>
                      </button>
                    )}
                  </div>

                  {history.length === 0 ? (
                    <div className="talcha-empty-state flex-1 flex flex-col items-center justify-center text-center py-8 px-4 rounded-xl border border-dashed border-[#D9C8B0] dark:border-[#3A3027] bg-[#FAF7F2]/60 dark:bg-[#1D1813]/70 space-y-2.5 my-1">
                      <div className="talcha-empty-icon w-11 h-11 rounded-2xl bg-white dark:bg-[#26201A] border border-[#E5DACB] dark:border-[#3B3229] shadow-sm flex items-center justify-center text-[#C68A36]">
                        <Bell className="w-5 h-5" />
                      </div>
                      <p className="font-serif-editorial text-sm font-bold text-[#1E1B18] dark:text-[#FAF8F5]">
                        {localize(
                          'Nenhum disparo registrado ainda',
                          'No push notifications logged yet',
                          'Sin notificaciones registradas'
                        )}
                      </p>
                      <p className="text-[11px] text-[#6E6659] dark:text-[#A89E90] max-w-xs leading-relaxed">
                        {localize(
                          'Use o simulador ao lado para testar o recebimento de alertas em tempo real.',
                          'Use the simulator to test incoming alerts in real time.',
                          'Usa el simulador para probar las alertas en tiempo real.'
                        )}
                      </p>
                    </div>
                  ) : (
                    <ul className="divide-y divide-[#F0E8DB] dark:divide-[#2A221B] max-h-60 overflow-y-auto mt-1">
                      {history.slice(0, 6).map((item) => {
                        const meta = TOPIC_META[item.topic] || TOPIC_META.seasonal_stock_restock;
                        return (
                          <li key={item.id} className="py-2.5 space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <span
                                className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${meta.colorClass}`}
                              >
                                {localize(meta.pt, meta.en, meta.es)}
                              </span>
                              <span className="text-[10px] text-[#7D7571] dark:text-[#A89E90] tabular-nums">
                                {formatTimeAgo(item.timestamp)}
                              </span>
                            </div>
                            <div className="text-xs font-bold text-[#1E1B18] dark:text-[#FAF8F5]">
                              {item.title}
                            </div>
                            <p className="text-[11px] text-[#6E6659] dark:text-[#A89E90] line-clamp-2">
                              {item.body}
                            </p>
                            <div className="text-[10px] font-semibold text-[#235428] dark:text-[#7FE08A]">
                              {item.deliveredViaBrowser
                                ? localize(
                                    'Entregue via notificação do navegador',
                                    'Delivered via browser notification',
                                    'Entregado vía navegador'
                                  )
                                : localize(
                                    'Registrado no log local (ative pop-up para exibir fora do app)',
                                    'Logged locally (enable browser push for pop-ups)',
                                    'Registrado localmente'
                                  )}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </div>
            )}

            {activeTab === 'diagnostico' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  <div className="rounded-xl bg-white dark:bg-[#1A1613] border border-[#E5DACB] dark:border-[#352C23] p-3">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#7D7571] dark:text-[#A89E90]">
                      {localize('Permissão Browser', 'Browser Permission', 'Permiso')}
                    </div>
                    <div className="text-xs font-bold text-[#1E1B18] dark:text-[#FAF8F5] mt-1">
                      {subState?.permissionStatus || diagnostics?.permissionStatus || '—'}
                    </div>
                  </div>
                  <div className="rounded-xl bg-white dark:bg-[#1A1613] border border-[#E5DACB] dark:border-[#352C23] p-3">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#7D7571] dark:text-[#A89E90]">
                      Service Worker
                    </div>
                    <div
                      className={`text-xs font-bold mt-1 ${
                        diagnostics?.swActive
                          ? 'text-[#235428] dark:text-[#7FE08A]'
                          : 'text-[#8F5F14] dark:text-[#F2C374]'
                      }`}
                    >
                      {diagnostics?.swActive
                        ? localize('Ativo (/)', 'Active (/)', 'Activo (/)')
                        : localize('Pendente / Registrando', 'Pending', 'Pendiente')}
                    </div>
                  </div>
                  <div className="rounded-xl bg-white dark:bg-[#1A1613] border border-[#E5DACB] dark:border-[#352C23] p-3">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#7D7571] dark:text-[#A89E90]">
                      {localize('Chave VAPID Web Push', 'Web Push VAPID Key', 'Clave VAPID')}
                    </div>
                    <div
                      className={`text-xs font-bold mt-1 ${
                        diagnostics?.vapidConfigured
                          ? 'text-[#235428] dark:text-[#7FE08A]'
                          : 'text-[#8F5F14] dark:text-[#F2C374]'
                      }`}
                    >
                      {diagnostics?.vapidConfigured
                        ? localize('Configurada', 'Configured', 'Configurada')
                        : localize('Modo SW Local', 'Local SW Mode', 'Modo SW Local')}
                    </div>
                  </div>
                  <div className="rounded-xl bg-white dark:bg-[#1A1613] border border-[#E5DACB] dark:border-[#352C23] p-3">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#7D7571] dark:text-[#A89E90]">
                      Sender ID
                    </div>
                    <div className="text-xs font-mono font-semibold text-[#1E1B18] dark:text-[#FAF8F5] mt-1 tabular-nums">
                      {diagnostics?.messagingSenderId || '319883251550'}
                    </div>
                  </div>
                </div>

                {/* Token Management Box */}
                <div className="rounded-xl bg-white dark:bg-[#1A1613] border border-[#E5DACB] dark:border-[#352C23] p-4 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#1E1B18] dark:text-[#FAF8F5]">
                        {localize(
                          'Token de registro FCM do dispositivo',
                          'Device FCM registration token',
                          'Token FCM del dispositivo'
                        )}
                      </div>
                      <p className="text-[11px] font-mono text-[#6E6659] dark:text-[#A89E90] mt-0.5 truncate">
                        {maskedToken ||
                          localize(
                            'Nenhum token externo emitido ainda (canal Service Worker local pronto).',
                            'No external token issued yet (local Service Worker channel ready).',
                            'Sin token externo emitido aún.'
                          )}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {subState?.fcmToken && (
                        <button
                          type="button"
                          onClick={handleCopyToken}
                          className="px-3 py-1.5 rounded-lg border border-[#E5DACB] dark:border-[#352C23] bg-[#FAF7F2] dark:bg-[#221C17] hover:border-[#C68A36] text-[11px] font-semibold text-[#1E1B18] dark:text-[#FAF8F5] inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          {copiedToken ? (
                            <Check className="w-3.5 h-3.5 text-[#2E6B34]" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          <span>
                            {copiedToken
                              ? localize('Copiado', 'Copied', 'Copiado')
                              : localize('Copiar', 'Copy', 'Copiar')}
                          </span>
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={tokenBusy || diagLoading}
                        onClick={handleRefreshToken}
                        className="px-3 py-1.5 rounded-lg border border-[#C68A36]/45 bg-[#C68A36]/10 hover:bg-[#C68A36]/20 text-[11px] font-semibold text-[#8F5F14] dark:text-[#F2C374] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                      >
                        <RefreshCw
                          className={`w-3.5 h-3.5 ${
                            tokenBusy || diagLoading ? 'animate-spin' : ''
                          }`}
                        />
                        <span>
                          {localize('Renovar Token', 'Refresh Token', 'Renovar Token')}
                        </span>
                      </button>
                      {subState?.fcmToken && (
                        <button
                          type="button"
                          disabled={tokenBusy}
                          onClick={handleRevokeToken}
                          className="px-3 py-1.5 rounded-lg border border-[#8B2635]/35 bg-[#8B2635]/8 hover:bg-[#8B2635]/15 text-[11px] font-semibold text-[#8B2635] dark:text-[#E88E9B] cursor-pointer disabled:opacity-60"
                        >
                          {localize('Revogar', 'Revoke', 'Revocar')}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Active Topics */}
                  <div className="pt-2 border-t border-[#F0E8DB] dark:border-[#2E251D] flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-semibold text-[#6E6659] dark:text-[#A89E90]">
                      {localize('Tópicos inscritos:', 'Subscribed topics:', 'Tópicos suscritos:')}
                    </span>
                    {subState?.topics && subState.topics.length > 0 ? (
                      subState.topics.map((topic) => (
                        <code
                          key={topic}
                          className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-md bg-[#FAF7F2] dark:bg-[#221C17] border border-[#DFD2BF] dark:border-[#3A3027] text-[#1E1B18] dark:text-[#FAF8F5]"
                        >
                          {topic}
                        </code>
                      ))
                    ) : (
                      <span className="text-[11px] italic text-[#7D7571] dark:text-[#A89E90]">
                        {localize('Nenhum tópico ativo', 'No active topics', 'Sin tópicos activos')}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Footer Quick Status & Tests (when compact collapsed) */}
      {!expandedCompact && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-1">
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#6E6659] dark:text-[#A89E90]">
            <ShieldCheck className="w-3.5 h-3.5 text-[#2E6B34] dark:text-[#7FE08A] shrink-0" />
            <span>
              {subState?.syncedToCloud
                ? localize('Salvo no Firestore', 'Saved in Firestore', 'Guardado en Firestore')
                : localize('Salvo no dispositivo', 'Saved on device', 'Guardado en dispositivo')}
            </span>
            <span aria-hidden="true" className="text-[#C68A36]">
              ·
            </span>
            <span>
              {activeTopicsCount}/3 {localize('canais ativos', 'active channels', 'canales')}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={testingKind !== null}
              onClick={() => handleTestPush('seasonal_restock')}
              className="px-3 py-1.5 rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] bg-[#FAF7F2] dark:bg-[#221C17] hover:border-[#C68A36] text-[11px] font-semibold text-[#1E1B18] dark:text-[#FAF8F5] cursor-pointer disabled:opacity-60"
            >
              {localize('Testar Reposição', 'Test Restock', 'Probar Reposición')}
            </button>
            <button
              type="button"
              disabled={testingKind !== null}
              onClick={() => handleTestPush('new_blend')}
              className="px-3 py-1.5 rounded-lg border border-[#8B2635]/35 bg-[#8B2635]/8 hover:bg-[#8B2635]/15 text-[11px] font-semibold text-[#8B2635] dark:text-[#E88E9B] cursor-pointer disabled:opacity-60"
            >
              {localize('Testar Lançamento', 'Test Launch', 'Probar Lanzamiento')}
            </button>
          </div>
        </div>
      )}

      {localBanner && (
        <div
          className={`px-3.5 py-2 rounded-xl border text-xs flex items-center gap-2 ${
            localBanner.type === 'error'
              ? 'bg-[#FDF2F2] dark:bg-[#2C1A1C] border-[#8B2635]/35 text-[#8B2635] dark:text-[#F4A6B1]'
              : 'bg-[#FAF7F2] dark:bg-[#221C17] border-[#C68A36]/40 text-[#1E1B18] dark:text-[#FAF8F5]'
          }`}
        >
          {localBanner.type === 'error' ? (
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <CheckCircle2 className="w-3.5 h-3.5 text-[#2E6B34] dark:text-[#7FE08A] shrink-0" />
          )}
          <span>{localBanner.text}</span>
        </div>
      )}
    </section>
  );
}
