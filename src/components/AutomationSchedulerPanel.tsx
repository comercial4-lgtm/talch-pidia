/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Clock,
  CloudUpload,
  FlaskConical,
  PauseCircle,
  Play,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Zap,
} from 'lucide-react';
import {
  fetchAutomationRunsFromFirestore,
  fetchAutomationStatus,
  gatherRulesForServerSync,
  mirrorAutomationRunToFirestore,
  saveAutomationConfig,
  syncAutomationRules,
  triggerAutomationRunNow,
  type AutomationConfig,
  type AutomationIntervalMinutes,
  type AutomationRunRecord,
} from '../services/automationSchedulerService';

export interface AutomationSchedulerPanelProps {
  uid?: string | null;
  emailVerified?: boolean;
  isAdmin?: boolean;
  establishmentName?: string;
  language?: 'pt' | 'en' | 'es';
  onStatusFeedback?: (type: 'success' | 'error', message: string) => void;
}

const INTERVAL_OPTIONS: Array<{ value: AutomationIntervalMinutes; label: string }> = [
  { value: 15, label: '15 min' },
  { value: 60, label: '1 hora' },
  { value: 360, label: '6 horas' },
  { value: 720, label: '12 horas' },
  { value: 1440, label: '24 horas' },
];

function formatDateTime(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatIntervalLabel(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const hrs = minutes / 60;
  return hrs === 1 ? '1h' : `${hrs}h`;
}

export default function AutomationSchedulerPanel({
  uid,
  emailVerified = false,
  isAdmin = false,
  establishmentName = 'Estabelecimento Parceiro',
  language = 'pt',
  onStatusFeedback,
}: AutomationSchedulerPanelProps) {
  const localize = useCallback(
    (pt: string, en: string, es: string) =>
      language === 'en' ? en : language === 'es' ? es : pt,
    [language]
  );

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [running, setRunning] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [config, setConfig] = useState<AutomationConfig>({
    enabled: false,
    intervalMinutes: 360,
    runRestock: true,
    runSeasonal: true,
    establishmentName,
    lastRunAt: null,
    nextRunAt: null,
    updatedAt: null,
  });
  const [syncedCounts, setSyncedCounts] = useState({
    blendRules: 0,
    restockSchedules: 0,
    seasonalReminders: 0,
    lastSyncedAt: null as string | null,
  });
  const [schedulerActive, setSchedulerActive] = useState(false);
  const [runs, setRuns] = useState<AutomationRunRecord[]>([]);
  const [firestoreSyncedCount, setFirestoreSyncedCount] = useState(0);
  const [mirroring, setMirroring] = useState(false);

  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const notify = useCallback(
    (type: 'success' | 'error', msg: string) => {
      if (typeof onStatusFeedback === 'function') {
        onStatusFeedback(type, msg);
      }
    },
    [onStatusFeedback]
  );

  const mergeAndMirrorRuns = useCallback(
    async (serverRuns: AutomationRunRecord[], fsRuns: AutomationRunRecord[]) => {
      const byId = new Map<string, AutomationRunRecord>();
      for (const r of fsRuns) byId.set(r.id, { ...r, persistedInFirestore: true });
      const missingInFs: AutomationRunRecord[] = [];
      for (const r of serverRuns) {
        if (byId.has(r.id)) continue;
        byId.set(r.id, { ...r, persistedInFirestore: false });
        if (r.ownerId === uid) missingInFs.push(r);
      }
      const merged = Array.from(byId.values())
        .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
        .slice(0, 40);

      if (mountedRef.current) {
        setRuns(merged);
        setFirestoreSyncedCount(merged.filter((m) => m.persistedInFirestore).length);
      }

      // Mirror up to 5 latest server runs into Firestore immutable log (owner-only, verified)
      if (uid && emailVerified && missingInFs.length > 0) {
        if (mountedRef.current) setMirroring(true);
        const batch = missingInFs.slice(0, 5);
        const results = await Promise.all(
          batch.map((run) => mirrorAutomationRunToFirestore({ uid, emailVerified, run }))
        );
        if (!mountedRef.current) return;
        setMirroring(false);
        if (results.some(Boolean)) {
          setRuns((prev) =>
            prev.map((item) => {
              const idx = batch.findIndex((b) => b.id === item.id);
              return idx >= 0 && results[idx]
                ? { ...item, persistedInFirestore: true }
                : item;
            })
          );
          setFirestoreSyncedCount((prev) => prev + results.filter(Boolean).length);
        }
      }
    },
    [uid, emailVerified]
  );

  const loadAll = useCallback(async () => {
    if (!uid) {
      setRuns([]);
      setSchedulerActive(false);
      setErrorMsg(null);
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    const [statusRes, fsRes] = await Promise.all([
      fetchAutomationStatus(),
      fetchAutomationRunsFromFirestore({ uid, isAdmin, maxDocs: 30 }),
    ]);
    if (!mountedRef.current) return;
    setLoading(false);

    if (!statusRes.ok) {
      setErrorMsg(statusRes.error || localize('Erro ao carregar agendador.', 'Failed to load scheduler.', 'Error al cargar programador.'));
    } else {
      if (statusRes.config) setConfig(statusRes.config);
      if (statusRes.syncedCounts) setSyncedCounts(statusRes.syncedCounts);
      setSchedulerActive(Boolean(statusRes.schedulerActive));
    }
    await mergeAndMirrorRuns(statusRes.runs || [], fsRes.runs || []);
  }, [uid, isAdmin, localize, mergeAndMirrorRuns]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleSaveConfig = async (override?: Partial<AutomationConfig>) => {
    if (!uid) {
      notify('error', localize('Faça login para configurar a rotina automática.', 'Sign in to configure automation.', 'Inicie sesión.'));
      return;
    }
    const next = {
      enabled: override?.enabled ?? config.enabled,
      intervalMinutes: (override?.intervalMinutes ?? config.intervalMinutes) as AutomationIntervalMinutes,
      runRestock: override?.runRestock ?? config.runRestock,
      runSeasonal: override?.runSeasonal ?? config.runSeasonal,
      establishmentName: establishmentName || config.establishmentName,
    };
    setSaving(true);
    const res = await saveAutomationConfig(next);
    if (!mountedRef.current) return;
    setSaving(false);
    if (!res.ok || !res.config) {
      notify('error', res.error || localize('Não foi possível salvar.', 'Could not save.', 'No se pudo guardar.'));
      return;
    }
    setConfig(res.config);
    notify(
      'success',
      res.config.enabled
        ? localize(
            `Execução automática ativada (a cada ${formatIntervalLabel(res.config.intervalMinutes)}).`,
            `Automation enabled (every ${formatIntervalLabel(res.config.intervalMinutes)}).`,
            `Ejecución automática activada (cada ${formatIntervalLabel(res.config.intervalMinutes)}).`
          )
        : localize('Execução automática pausada.', 'Automation paused.', 'Ejecución automática pausada.')
    );
  };

  const handleSyncRules = async () => {
    if (!uid) return;
    setSyncing(true);
    const payload = await gatherRulesForServerSync({ uid, isAdmin });
    const res = await syncAutomationRules(payload);
    if (!mountedRef.current) return;
    setSyncing(false);
    if (!res.ok || !res.counts) {
      notify('error', res.error || localize('Erro ao sincronizar regras.', 'Sync failed.', 'Error al sincronizar.'));
      return;
    }
    setSyncedCounts(res.counts);
    const total = res.counts.blendRules + res.counts.restockSchedules + res.counts.seasonalReminders;
    notify(
      'success',
      localize(
        `${total} regra(s) e agenda(s) sincronizadas do Firestore para o agendador do servidor.`,
        `${total} rule(s) synced from Firestore to server scheduler.`,
        `${total} regla(s) sincronizada(s) con el servidor.`
      )
    );
  };

  const handleRunNow = async (dryRun: boolean) => {
    if (!uid) return;
    setRunning(true);
    // Always sync fresh Firestore rules before executing so the server sees the latest edits
    const snapshot = await gatherRulesForServerSync({ uid, isAdmin });
    await syncAutomationRules(snapshot).then((sr) => {
      if (sr.ok && sr.counts && mountedRef.current) setSyncedCounts(sr.counts);
    });
    const res = await triggerAutomationRunNow({ dryRun });
    if (!mountedRef.current) return;
    setRunning(false);
    if (!res.ok || !res.run) {
      notify('error', res.error || localize('Falha ao executar rotina.', 'Run failed.', 'Error al ejecutar.'));
      return;
    }
    if (res.config) setConfig(res.config);
    const persisted = await mirrorAutomationRunToFirestore({
      uid,
      emailVerified,
      run: res.run,
    });
    const enriched: AutomationRunRecord = { ...res.run, persistedInFirestore: persisted };
    setRuns((prev) => [enriched, ...prev.filter((p) => p.id !== enriched.id)].slice(0, 40));
    if (persisted) setFirestoreSyncedCount((prev) => prev + 1);
    window.dispatchEvent(new CustomEvent('talcha_webhook_dispatched'));
    notify(
      res.run.status === 'failed' ? 'error' : 'success',
      res.run.summary || localize('Execução concluída.', 'Run completed.', 'Ejecución completada.')
    );
  };

  const metrics = useMemo(() => {
    const totalSynced =
      syncedCounts.blendRules + syncedCounts.restockSchedules + syncedCounts.seasonalReminders;
    const realRuns = runs.filter((r) => !r.dryRun);
    const totalDispatched = realRuns.reduce((sum, r) => sum + r.dispatchedCount, 0);
    const totalDelivered = realRuns.reduce((sum, r) => sum + r.deliveredCount, 0);
    const deliveryRate = totalDispatched > 0 ? Math.round((totalDelivered / totalDispatched) * 100) : 100;
    return { totalSynced, totalDispatched, totalDelivered, deliveryRate };
  }, [syncedCounts, runs]);

  const statusBadge = (status: AutomationRunRecord['status']) => {
    if (status === 'success') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
          <CheckCircle2 className="w-3 h-3" />
          {localize('Sucesso', 'Success', 'Éxito')}
        </span>
      );
    }
    if (status === 'partial') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
          <AlertCircle className="w-3 h-3" />
          {localize('Parcial', 'Partial', 'Parcial')}
        </span>
      );
    }
    if (status === 'failed') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 border border-rose-200 px-2 py-0.5 text-[10px] font-semibold text-rose-800">
          <AlertCircle className="w-3 h-3" />
          {localize('Falha', 'Failed', 'Fallo')}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-stone-100 border border-stone-200 px-2 py-0.5 text-[10px] font-medium text-stone-600">
        <PauseCircle className="w-3 h-3" />
        {localize('Ignorado', 'Skipped', 'Omitido')}
      </span>
    );
  };

  const triggerLabel = (src: AutomationRunRecord['triggerSource']) => {
    if (src === 'scheduled_server') return localize('Agendado', 'Scheduled', 'Programado');
    if (src === 'api_trigger') return 'API';
    return localize('Manual', 'Manual', 'Manual');
  };

  return (
    <section
      id="automation-scheduler-panel"
      className="rounded-3xl border border-[#e3d6c5] bg-[#fffdf9] shadow-sm overflow-hidden"
    >
      {/* Header */}
      <div className="bg-gradient-to-r from-[#2f1c1d] via-[#3e2527] to-[#2f1c1d] px-5 py-5 sm:px-7 sm:py-6 text-[#faf6f0]">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 border border-[#c9a86a]/40 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#ebd5a7]">
              <Clock className="w-3.5 h-3.5 text-[#c9a86a]" />
              {localize(
                'Rotina Automática no Servidor',
                'Server-Side Scheduled Automation',
                'Automatización Programada en Servidor'
              )}
              {schedulerActive && (
                <span className="inline-flex items-center gap-1 text-emerald-300 ml-1">
                  <ShieldCheck className="w-3 h-3" />
                  {config.enabled
                    ? localize(`Ativa · ${formatIntervalLabel(config.intervalMinutes)}`, `Active · ${formatIntervalLabel(config.intervalMinutes)}`, `Activa · ${formatIntervalLabel(config.intervalMinutes)}`)
                    : localize('Pausada', 'Paused', 'Pausada')}
                </span>
              )}
            </div>
            <h3 className="font-serif text-xl sm:text-2xl font-medium tracking-tight text-white">
              {localize(
                'Execução Periódica & Log no Firestore',
                'Periodic Execution & Firestore Log',
                'Ejecución Periódica y Registro en Firestore'
              )}
            </h3>
            <p className="text-xs sm:text-sm text-[#e7ddd0]/85 max-w-2xl">
              {localize(
                'O servidor avalia periodicamente suas regras de reposição, agendas mensais e janelas sazonais, dispara webhooks assinados com deduplicação e grava o histórico imutável em /automation_runs.',
                'The server periodically evaluates restock rules, monthly schedules, and seasonal windows, dispatches signed deduplicated webhooks, and records immutable logs in /automation_runs.',
                'El servidor evalúa periódicamente las reglas de reposición y ventanas estacionales y registra el historial en /automation_runs.'
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={loadAll}
              disabled={loading || running}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 hover:bg-white/15 px-3 py-2 text-xs font-semibold text-[#faf6f0] transition disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              {localize('Atualizar', 'Refresh', 'Actualizar')}
            </button>
            <button
              type="button"
              onClick={() => handleRunNow(true)}
              disabled={running || !uid}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#c9a86a]/45 bg-white/5 hover:bg-white/10 px-3 py-2 text-xs font-semibold text-[#f1ddb3] transition disabled:opacity-50 cursor-pointer"
            >
              <FlaskConical className="w-3.5 h-3.5" />
              {localize('Simular agora', 'Dry-run now', 'Simular ahora')}
            </button>
            <button
              type="button"
              onClick={() => handleRunNow(false)}
              disabled={running || !uid}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#c9a86a] hover:bg-[#d4b67c] px-3.5 py-2 text-xs font-semibold text-[#231415] transition shadow-sm disabled:opacity-50 cursor-pointer"
            >
              <Play className={`w-3.5 h-3.5 ${running ? 'animate-pulse' : ''}`} />
              {running
                ? localize('Executando...', 'Running...', 'Ejecutando...')
                : localize('Executar agora', 'Run now', 'Ejecutar ahora')}
            </button>
          </div>
        </div>

        {/* 4 KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-5">
          <div className="rounded-2xl bg-white/8 border border-white/10 px-4 py-3">
            <p className="text-[10px] uppercase tracking-[0.14em] text-[#e7ddd0]/70 font-semibold">
              {localize('Próxima Execução', 'Next Run', 'Próxima Ejecución')}
            </p>
            <p className="text-lg font-serif font-semibold text-white mt-1">
              {config.enabled && config.nextRunAt
                ? formatDateTime(config.nextRunAt)
                : localize('Pausada', 'Paused', 'Pausada')}
            </p>
            {config.lastRunAt && (
              <p className="text-[10px] text-[#e7ddd0]/70 mt-0.5">
                {localize('Última:', 'Last:', 'Última:')} {formatDateTime(config.lastRunAt)}
              </p>
            )}
          </div>

          <div className="rounded-2xl bg-white/8 border border-white/10 px-4 py-3">
            <p className="text-[10px] uppercase tracking-[0.14em] text-[#e7ddd0]/70 font-semibold">
              {localize('Regras Sincronizadas', 'Synced Rules', 'Reglas Sincronizadas')}
            </p>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-xl font-serif font-semibold text-white">
                {metrics.totalSynced}
              </span>
              <span className="text-[10px] text-[#ebd5a7]">
                {syncedCounts.blendRules}b · {syncedCounts.restockSchedules}a · {syncedCounts.seasonalReminders}l
              </span>
            </div>
            <p className="text-[10px] text-[#e7ddd0]/70 mt-0.5">
              {syncedCounts.lastSyncedAt
                ? `${localize('Sync:', 'Sync:', 'Sync:')} ${formatDateTime(syncedCounts.lastSyncedAt)}`
                : localize('Ainda não sincronizado', 'Not synced yet', 'Sin sincronizar')}
            </p>
          </div>

          <div className="rounded-2xl bg-white/8 border border-white/10 px-4 py-3">
            <p className="text-[10px] uppercase tracking-[0.14em] text-[#e7ddd0]/70 font-semibold">
              {localize('Disparos Reais', 'Live Dispatches', 'Disparos Reales')}
            </p>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-xl font-serif font-semibold text-white">
                {metrics.totalDispatched}
              </span>
              <span className="text-[11px] text-emerald-300">
                {metrics.totalDelivered} ok
              </span>
            </div>
            <p className="text-[10px] text-[#e7ddd0]/70 mt-0.5">
              {firestoreSyncedCount} {localize('log(s) no Firestore', 'log(s) in Firestore', 'log(s) en Firestore')}
              {mirroring ? ' · sync...' : ''}
            </p>
          </div>

          <div className="rounded-2xl bg-white/8 border border-white/10 px-4 py-3">
            <p className="text-[10px] uppercase tracking-[0.14em] text-[#e7ddd0]/70 font-semibold">
              {localize('Taxa de Entrega', 'Delivery Rate', 'Tasa de Entrega')}
            </p>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-xl font-serif font-semibold text-emerald-300">
                {metrics.deliveryRate}%
              </span>
              <span className="text-[10px] text-[#e7ddd0]/75">
                HMAC-SHA256
              </span>
            </div>
            <p className="text-[10px] text-[#e7ddd0]/70 mt-0.5">
              {runs.length} {localize('execução(ões) registradas', 'recorded run(s)', 'ejecución(es)')}
            </p>
          </div>
        </div>
      </div>

      {/* Configurator Bar */}
      <div className="border-b border-[#ebe1d3] bg-[#faf6f0] px-5 py-4 sm:px-7">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            {/* Master Toggle */}
            <button
              type="button"
              disabled={saving || !uid}
              onClick={() => handleSaveConfig({ enabled: !config.enabled })}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition cursor-pointer disabled:opacity-50 ${
                config.enabled
                  ? 'bg-emerald-700 hover:bg-emerald-800 text-white shadow-sm'
                  : 'bg-[#2f1c1d] hover:bg-[#46292a] text-[#f5e7cb]'
              }`}
            >
              <Zap className="w-3.5 h-3.5" />
              {config.enabled
                ? localize('Rotina Ativa', 'Routine Active', 'Rutina Activa')
                : localize('Ativar Rotina Automática', 'Enable Auto Routine', 'Activar Rutina')}
            </button>

            {/* Interval Selector */}
            <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-[#dfd2c0] bg-white p-1">
              {INTERVAL_OPTIONS.map((opt) => {
                const active = config.intervalMinutes === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    disabled={saving || !uid}
                    onClick={() => {
                      setConfig((prev) => ({ ...prev, intervalMinutes: opt.value }));
                      void handleSaveConfig({ intervalMinutes: opt.value });
                    }}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                      active
                        ? 'bg-[#2f1c1d] text-white'
                        : 'text-[#5c4041] hover:bg-[#f3ece2]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {/* Scope Toggles */}
            <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#3d2526] cursor-pointer">
              <input
                type="checkbox"
                checked={config.runRestock}
                disabled={saving || !uid}
                onChange={(e) => {
                  const val = e.target.checked;
                  setConfig((prev) => ({ ...prev, runRestock: val }));
                  void handleSaveConfig({ runRestock: val });
                }}
                className="rounded border-[#cbb69a] text-[#2f1c1d] focus:ring-[#c9a86a]"
              />
              {localize('Reposição', 'Restock', 'Reposición')}
            </label>

            <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#3d2526] cursor-pointer">
              <input
                type="checkbox"
                checked={config.runSeasonal}
                disabled={saving || !uid}
                onChange={(e) => {
                  const val = e.target.checked;
                  setConfig((prev) => ({ ...prev, runSeasonal: val }));
                  void handleSaveConfig({ runSeasonal: val });
                }}
                className="rounded border-[#cbb69a] text-[#2f1c1d] focus:ring-[#c9a86a]"
              />
              {localize('Sazonal', 'Seasonal', 'Estacional')}
            </label>
          </div>

          <button
            type="button"
            disabled={syncing || !uid}
            onClick={handleSyncRules}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#d6c2a5] bg-white hover:bg-[#f6efe4] px-3.5 py-2 text-xs font-semibold text-[#3d2526] transition disabled:opacity-50 cursor-pointer shrink-0"
          >
            <CloudUpload className={`w-3.5 h-3.5 text-[#9a763a] ${syncing ? 'animate-bounce' : ''}`} />
            {syncing
              ? localize('Sincronizando...', 'Syncing...', 'Sincronizando...')
              : localize('Sincronizar Regras', 'Sync Rules', 'Sincronizar Reglas')}
          </button>
        </div>
      </div>

      {/* Body: Execution Log Table */}
      <div className="p-5 sm:p-7 space-y-4">
        {errorMsg && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-[#9a763a]" />
            <h4 className="font-serif text-base font-semibold text-[#2f1c1d]">
              {localize('Histórico de Execuções (/automation_runs)', 'Execution History (/automation_runs)', 'Historial de Ejecuciones (/automation_runs)')}
            </h4>
          </div>
          <span className="inline-flex items-center gap-1 text-[11px] text-stone-500">
            <Sparkles className="w-3.5 h-3.5 text-[#c9a86a]" />
            {localize('Deduplicação automática ativa', 'Automatic deduplication enabled', 'Deduplicación automática')}
          </span>
        </div>

        {runs.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#dfd2c0] bg-[#faf6f0]/50 py-10 px-4 text-center space-y-2">
            <p className="text-xs font-medium text-[#4f3a3b]">
              {localize(
                'Nenhuma execução registrada ainda.',
                'No executions recorded yet.',
                'Ninguna ejecución registrada todavía.'
              )}
            </p>
            <p className="text-[11px] text-stone-500">
              {localize(
                'Clique em "Simular agora" para testar suas regras sem enviar webhooks ou em "Ativar Rotina Automática" para agendar.',
                'Click "Dry-run now" to preview eligible rules without sending webhooks, or enable the schedule.',
                'Haga clic en "Simular ahora" para probar sus reglas o active la rutina automática.'
              )}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-[#ebe1d3]">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#faf6f0] border-b border-[#ebe1d3] text-[10px] uppercase tracking-wider text-stone-500">
                  <th className="py-2.5 px-3 font-semibold">{localize('Data', 'Date', 'Fecha')}</th>
                  <th className="py-2.5 px-3 font-semibold">{localize('Origem', 'Source', 'Origen')}</th>
                  <th className="py-2.5 px-3 font-semibold">{localize('Status', 'Status', 'Estado')}</th>
                  <th className="py-2.5 px-3 font-semibold text-right">{localize('Avaliadas', 'Eval.', 'Eval.')}</th>
                  <th className="py-2.5 px-3 font-semibold text-right">{localize('Disparos', 'Sent', 'Env.')}</th>
                  <th className="py-2.5 px-3 font-semibold text-right">{localize('Tempo', 'Time', 'Tiempo')}</th>
                  <th className="py-2.5 px-3 font-semibold">{localize('Resumo', 'Summary', 'Resumen')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f2ebe0]">
                {runs.map((run) => (
                  <tr key={run.id} className="hover:bg-[#fffaf2] transition">
                    <td className="py-2.5 px-3 whitespace-nowrap font-mono text-[11px] text-[#3d2526]">
                      {formatDateTime(run.createdAt)}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#f4ece0] px-2 py-0.5 text-[10px] font-semibold text-[#5c4041]">
                        {triggerLabel(run.triggerSource)}
                        {run.dryRun ? ' · Dry' : ''}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      {statusBadge(run.status)}
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums text-[#3d2526]">
                      {run.evaluatedRules}
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap">
                      <span className="font-semibold text-emerald-700">{run.deliveredCount}</span>
                      <span className="text-stone-400"> / {run.dispatchedCount}</span>
                      {run.failedCount > 0 && (
                        <span className="ml-1 text-rose-600 font-semibold">({run.failedCount}!)</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums text-stone-500 whitespace-nowrap">
                      {run.durationMs}ms
                    </td>
                    <td className="py-2.5 px-3 text-stone-600 max-w-xs truncate" title={run.summary || ''}>
                      <div className="flex items-center gap-1.5 min-w-0">
                        {run.persistedInFirestore && (
                          <span
                            className="shrink-0 w-1.5 h-1.5 rounded-full bg-emerald-500"
                            title="Sincronizado no Firestore"
                          />
                        )}
                        <span className="truncate">{run.summary || '—'}</span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
