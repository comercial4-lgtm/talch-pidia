/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  BellOff,
  BellRing,
  Check,
  CheckCircle2,
  PackageCheck,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  enableFcmPushAlerts,
  loadFcmSubscription,
  triggerFcmPreviewNotification,
  updateFcmTopicPreferences,
  type FcmSubscriptionState,
} from '../services/talchaFcm';

export interface FcmPushAlertsCardProps {
  uid?: string | null;
  language?: 'pt' | 'en' | 'es';
  compact?: boolean;
  onStatusFeedback?: (type: 'success' | 'error', message: string) => void;
}

export default function FcmPushAlertsCard({
  uid,
  language = 'pt',
  compact = false,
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
  const [busy, setBusy] = useState(false);
  const [testingKind, setTestingKind] = useState<'seasonal_restock' | 'new_blend' | null>(null);
  const [localBanner, setLocalBanner] = useState<string | null>(null);

  const refreshState = useCallback(async () => {
    const loaded = await loadFcmSubscription(uid);
    setSubState(loaded);
  }, [uid]);

  useEffect(() => {
    refreshState();
    const onSync = (ev: Event) => {
      const detail = (ev as CustomEvent<FcmSubscriptionState>)?.detail;
      if (detail) setSubState(detail);
    };
    window.addEventListener('talcha_fcm_updated', onSync);
    return () => window.removeEventListener('talcha_fcm_updated', onSync);
  }, [refreshState]);

  const showMsg = (msg: string, isError = false) => {
    setLocalBanner(msg);
    onStatusFeedback?.(isError ? 'error' : 'success', msg);
    setTimeout(() => {
      setLocalBanner((curr) => (curr === msg ? null : curr));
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
        if (next.permissionStatus === 'granted') {
          showMsg(
            localize(
              'Alertas Push via Firebase Cloud Messaging ativados para sua conta.',
              'Firebase Cloud Messaging push alerts enabled.',
              'Alertas Push FCM activadas para tu cuenta.'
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
            'Alertas push desativados. Você pode reativar a qualquer momento.',
            'Push alerts disabled. Re-enable anytime.',
            'Alertas push desactivadas.'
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
          'Preferências de alertas push atualizadas.',
          'Push alert preferences updated.',
          'Preferencias de alertas actualizadas.'
        )
      );
    } finally {
      setBusy(false);
    }
  };

  const handleTestPush = async (kind: 'seasonal_restock' | 'new_blend') => {
    if (testingKind) return;
    setTestingKind(kind);
    try {
      const ok = await triggerFcmPreviewNotification(kind);
      await refreshState();
      if (ok) {
        showMsg(
          kind === 'seasonal_restock'
            ? localize(
                'Prévia de alerta de reposição sazonal enviada.',
                'Seasonal restock preview alert sent.',
                'Vista previa de reposición estacional enviada.'
              )
            : localize(
                'Prévia de lançamento de novo blend enviada.',
                'New blend launch preview alert sent.',
                'Vista previa de nuevo blend enviada.'
              )
        );
      } else {
        showMsg(
          localize(
            'Conceda permissão de notificação no navegador para testar alertas push.',
            'Grant browser notification permission to test push alerts.',
            'Concede permiso de notificaciones para probar alertas push.'
          ),
          true
        );
      }
    } finally {
      setTestingKind(null);
    }
  };

  const isActive = Boolean(
    subState?.enabled && subState?.permissionStatus === 'granted'
  );

  const maskedToken =
    subState?.fcmToken && subState.fcmToken.length > 14
      ? `${subState.fcmToken.slice(0, 8)}…${subState.fcmToken.slice(-6)}`
      : subState?.fcmToken || '';

  return (
    <section
      aria-labelledby="heading-fcm-push-alerts"
      className={`rounded-2xl bg-white dark:bg-[#1A1613] border border-[#E5DACB] dark:border-[#352C23] ${
        compact ? 'p-4 space-y-3.5' : 'p-5 sm:p-6 space-y-4'
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 pb-3.5 border-b border-[#EDE3D5] dark:border-[#2E251D]">
        <div className="flex items-start gap-3 min-w-0">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
              isActive
                ? 'bg-[#2E6B34]/12 border-[#2E6B34]/25 text-[#235428] dark:text-[#7FE08A]'
                : 'bg-[#8B2635]/10 border-[#8B2635]/20 text-[#8B2635] dark:text-[#E88E9B]'
            }`}
          >
            {isActive ? (
              <BellRing className="w-5 h-5" />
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
                    : 'text-[#8F5F14] dark:text-[#F2C374]'
                }
              >
                {isActive
                  ? localize('Inscrito & Ativo', 'Subscribed & Active', 'Suscrito y Activo')
                  : subState?.permissionStatus === 'denied'
                  ? localize('Bloqueado no Navegador', 'Blocked in Browser', 'Bloqueado')
                  : localize('Opt-in Disponível', 'Opt-in Available', 'Opt-in Disponible')}
              </span>
            </div>
            <h3
              id="heading-fcm-push-alerts"
              className="font-serif-editorial text-lg sm:text-xl font-bold text-[#1E1B18] dark:text-[#FAF8F5] mt-0.5"
            >
              {localize(
                'Alertas Push de Estoque Sazonal & Novos Blends',
                'Seasonal Stock & New Blend Push Alerts',
                'Alertas Push de Stock Estacional y Nuevos Blends'
              )}
            </h3>
            <p className="text-xs text-[#6E6659] dark:text-[#A89E90] mt-0.5">
              {localize(
                'Opte por receber notificações push em tempo real quando houver reposição de chás sazonais ou lançamentos de novos blends B2B.',
                'Opt in for real-time push alerts whenever seasonal teas restock or new B2B blends launch.',
                'Suscríbete para recibir alertas push cuando se repongan tés de temporada o salgan nuevos blends.'
              )}
            </p>
          </div>
        </div>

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
              ? localize('Desativar Alertas Push', 'Disable Push Alerts', 'Desactivar Alertas')
              : localize('Ativar Alertas Push (FCM)', 'Enable Push Alerts (FCM)', 'Activar Alertas (FCM)')}
          </span>
        </button>
      </div>

      {/* Topic Subscription Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <button
          type="button"
          id="fcm-topic-seasonal-btn"
          disabled={busy || !subState}
          onClick={() => handleToggleTopic('seasonalStockAlerts')}
          aria-pressed={Boolean(subState?.seasonalStockAlerts)}
          className={`text-left rounded-xl border p-4 transition-all cursor-pointer flex items-start justify-between gap-3 ${
            subState?.seasonalStockAlerts
              ? 'border-[#C68A36] bg-[#FAF7F2] dark:bg-[#221C17]'
              : 'border-[#E5DACB] dark:border-[#352C23] bg-white dark:bg-[#191512] opacity-75'
          }`}
        >
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#C68A36]/15 text-[#8F5F14] dark:text-[#F2C374] flex items-center justify-center shrink-0 mt-0.5">
              <PackageCheck className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-[#1E1B18] dark:text-[#FAF8F5]">
                {localize(
                  'Reposição de Estoques de Chás Sazonais',
                  'Seasonal Tea Stock Replenishment',
                  'Reposición de Tés de Temporada'
                )}
              </div>
              <p className="text-[11px] text-[#6E6659] dark:text-[#A89E90] mt-1 leading-relaxed">
                {localize(
                  'Aviso prioritário de chegada de colheitas sazonais, lotes limitados e reposição crítica no CD São Paulo.',
                  'Priority alerts on seasonal harvest arrivals, limited batches, and CD replenishment.',
                  'Aviso prioritario de llegada de cosechas de temporada y lotes limitados.'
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

        <button
          type="button"
          id="fcm-topic-launches-btn"
          disabled={busy || !subState}
          onClick={() => handleToggleTopic('newBlendLaunches')}
          aria-pressed={Boolean(subState?.newBlendLaunches)}
          className={`text-left rounded-xl border p-4 transition-all cursor-pointer flex items-start justify-between gap-3 ${
            subState?.newBlendLaunches
              ? 'border-[#8B2635]/60 bg-[#FAF7F2] dark:bg-[#221C17]'
              : 'border-[#E5DACB] dark:border-[#352C23] bg-white dark:bg-[#191512] opacity-75'
          }`}
        >
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#8B2635]/12 text-[#8B2635] dark:text-[#E88E9B] flex items-center justify-center shrink-0 mt-0.5">
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-[#1E1B18] dark:text-[#FAF8F5]">
                {localize(
                  'Novos Lançamentos de Blends',
                  'New Blend Launches',
                  'Nuevos Lanzamientos de Blends'
                )}
              </div>
              <p className="text-[11px] text-[#6E6659] dark:text-[#A89E90] mt-1 leading-relaxed">
                {localize(
                  'Notificação em primeira mão quando lançarmos novos blends autorais, safras raras e edições para carta B2B.',
                  'First-hand alerts when we launch new signature blends, rare origins, and B2B editions.',
                  'Notificación anticipada cuando lancemos nuevos blends de autor y cosechas raras.'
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
      </div>

      {/* Registration Status & Instant Preview Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#6E6659] dark:text-[#A89E90]">
          <ShieldCheck className="w-3.5 h-3.5 text-[#2E6B34] dark:text-[#7FE08A] shrink-0" />
          <span>
            {subState?.syncedToCloud
              ? localize(
                  'Preferências salvas no Firestore',
                  'Preferences saved in Firestore',
                  'Preferencias guardadas en Firestore'
                )
              : localize(
                  'Preferências ativas no dispositivo',
                  'Active device preferences',
                  'Preferencias activas en el dispositivo'
                )}
          </span>
          {maskedToken && (
            <>
              <span aria-hidden="true" className="text-[#C68A36]">
                ·
              </span>
              <span className="font-mono text-[10px] text-[#5C564D] dark:text-[#C2B8AA]">
                FCM: {maskedToken}
              </span>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={testingKind !== null}
            onClick={() => handleTestPush('seasonal_restock')}
            className="px-3 py-1.5 rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] bg-[#FAF7F2] dark:bg-[#221C17] hover:border-[#C68A36] text-[11px] font-semibold text-[#1E1B18] dark:text-[#FAF8F5] cursor-pointer disabled:opacity-60"
          >
            {testingKind === 'seasonal_restock'
              ? localize('Enviando...', 'Sending...', 'Enviando...')
              : localize('Testar Alerta Sazonal', 'Test Seasonal Alert', 'Probar Alerta Estacional')}
          </button>
          <button
            type="button"
            disabled={testingKind !== null}
            onClick={() => handleTestPush('new_blend')}
            className="px-3 py-1.5 rounded-lg border border-[#8B2635]/35 bg-[#8B2635]/8 hover:bg-[#8B2635]/15 text-[11px] font-semibold text-[#8B2635] dark:text-[#E88E9B] cursor-pointer disabled:opacity-60"
          >
            {testingKind === 'new_blend'
              ? localize('Enviando...', 'Sending...', 'Enviando...')
              : localize('Testar Novo Blend', 'Test New Blend', 'Probar Nuevo Blend')}
          </button>
        </div>
      </div>

      {localBanner && (
        <div className="px-3.5 py-2 rounded-xl bg-[#FAF7F2] dark:bg-[#221C17] border border-[#C68A36]/40 text-xs text-[#1E1B18] dark:text-[#FAF8F5] flex items-center gap-2">
          <CheckCircle2 className="w-3.5 h-3.5 text-[#2E6B34] dark:text-[#7FE08A] shrink-0" />
          <span>{localBanner}</span>
        </div>
      )}
    </section>
  );
}
