/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Clock,
  Database,
  Play,
  RefreshCw,
  RotateCcw,
  Send,
  Server,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Webhook,
  XCircle,
} from 'lucide-react';
import {
  fetchSupplierWebhooks,
  mirrorWebhookToFirestore,
  retrySupplierWebhookDelivery,
  sendTestSupplierWebhook,
  type SupplierWebhookRecord,
  type WebhookDeliveryRecord,
} from '../services/supplierWebhooksService';
import {
  dispatchBlendAlertWebhook,
  type BlendLeadDays,
  type BlendRestockCadence,
  type BlendThresholdDays,
} from '../services/blendPushRulesService';
import type { MesSazonalidadePt } from '../services/lembretesPushService';

export interface WebhookRestockDiagnosticsPanelProps {
  uid?: string | null;
  emailVerified?: boolean;
  isAdmin?: boolean;
  establishmentName?: string;
  language?: 'pt' | 'en' | 'es';
  compact?: boolean;
  onOpenWebhooksTab?: () => void;
  onStatusFeedback?: (type: 'success' | 'error', message: string) => void;
}

type CheckState = 'idle' | 'running' | 'pass' | 'warn' | 'fail';

interface CollectionProbeResult {
  key: 'supplier_webhooks' | 'webhook_deliveries' | 'auto_restock_schedules' | 'blend_push_rules';
  label: string;
  state: CheckState;
  count: number;
  latencyMs: number | null;
  detail: string;
  checkedAt: string | null;
}

interface DiagnosticTestRow {
  id: 'firestore_probe' | 'api_health' | 'webhook_parity' | 'ping_test' | 'restock_e2e' | 'seasonal_e2e';
  label: string;
  description: string;
  state: CheckState;
  latencyMs: number | null;
  message: string;
  ranAt: string | null;
}

interface FirestoreScheduleSummary {
  id: string;
  name: string;
  dayOfMonth: number;
  coverDays: number;
  totalTins: number;
  enabled: boolean;
  priority: string;
  blendNames: string[];
  nextRunDate?: string;
  lastRunAt?: string;
}

interface FirestoreRuleSummary {
  id: string;
  blendId: string;
  blendName: string;
  autoRestockEnabled: boolean;
  seasonalAlertEnabled: boolean;
  webhookAlertEnabled: boolean;
  thresholdDays: BlendThresholdDays;
  suggestedTins: number;
  restockCadence: BlendRestockCadence;
  seasonalMonth: MesSazonalidadePt;
  seasonalLeadDays: BlendLeadDays;
  fcmTopic: 'seasonal_stock_restock' | 'new_blend_launches';
  lastWebhookStatus?: string;
}

function getBridge(): any {
  return (globalThis as any).__TALCHA_DASHBOARD_BRIDGE__ || null;
}

function sanitizeUid(raw?: string | null): string {
  return String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 128);
}

function formatTime(iso?: string | null): string {
  if (!iso) return '—';
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleTimeString('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return '—';
  }
}

function formatShortDateTime(iso?: string | null): string {
  if (!iso) return '—';
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '—';
  }
}

function friendlyFirestoreError(err: any): string {
  const code = String(err?.code || '').toLowerCase();
  const msg = String(err?.message || '');
  if (code.includes('permission-denied')) return 'Permissão negada pelas regras (verifique login/e-mail).';
  if (code.includes('unavailable') || msg.toLowerCase().includes('offline')) return 'Firestore indisponível/offline.';
  if (code.includes('resource-exhausted')) return 'Cota diária do Firestore atingida.';
  if (code.includes('failed-precondition')) return 'Índice necessário no Firestore.';
  return code ? `Erro (${code})` : msg.slice(0, 90) || 'Falha na leitura.';
}

export default function WebhookRestockDiagnosticsPanel({
  uid,
  emailVerified = false,
  isAdmin = false,
  establishmentName = 'Estabelecimento Parceiro',
  language = 'pt',
  compact = false,
  onOpenWebhooksTab,
  onStatusFeedback,
}: WebhookRestockDiagnosticsPanelProps) {
  const localize = useCallback(
    (pt: string, en: string, es: string) =>
      language === 'en' ? en : language === 'es' ? es : pt,
    [language]
  );

  const safeUid = sanitizeUid(uid);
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

  const [refreshing, setRefreshing] = useState(false);
  const [runningSuite, setRunningSuite] = useState(false);
  const [lastRefreshAt, setLastRefreshAt] = useState<string | null>(null);
  const [apiHealth, setApiHealth] = useState<{
    state: CheckState;
    status: number | null;
    latencyMs: number | null;
    detail: string;
  }>({
    state: 'idle',
    status: null,
    latencyMs: null,
    detail: 'Não verificado',
  });

  // Backend vs Firestore state snapshots
  const [apiWebhooks, setApiWebhooks] = useState<SupplierWebhookRecord[]>([]);
  const [apiDeliveries, setApiDeliveries] = useState<WebhookDeliveryRecord[]>([]);
  const [cloudWebhooks, setCloudWebhooks] = useState<SupplierWebhookRecord[]>([]);
  const [cloudDeliveries, setCloudDeliveries] = useState<WebhookDeliveryRecord[]>([]);
  const [cloudSchedules, setCloudSchedules] = useState<FirestoreScheduleSummary[]>([]);
  const [cloudRules, setCloudRules] = useState<FirestoreRuleSummary[]>([]);

  const [probes, setProbes] = useState<Record<CollectionProbeResult['key'], CollectionProbeResult>>({
    supplier_webhooks: {
      key: 'supplier_webhooks',
      label: '/supplier_webhooks',
      state: 'idle',
      count: 0,
      latencyMs: null,
      detail: 'Aguardando leitura',
      checkedAt: null,
    },
    webhook_deliveries: {
      key: 'webhook_deliveries',
      label: '/webhook_deliveries',
      state: 'idle',
      count: 0,
      latencyMs: null,
      detail: 'Aguardando leitura',
      checkedAt: null,
    },
    auto_restock_schedules: {
      key: 'auto_restock_schedules',
      label: '/auto_restock_schedules',
      state: 'idle',
      count: 0,
      latencyMs: null,
      detail: 'Aguardando leitura',
      checkedAt: null,
    },
    blend_push_rules: {
      key: 'blend_push_rules',
      label: '/blend_push_rules',
      state: 'idle',
      count: 0,
      latencyMs: null,
      detail: 'Aguardando leitura',
      checkedAt: null,
    },
  });

  const [tests, setTests] = useState<DiagnosticTestRow[]>([
    {
      id: 'firestore_probe',
      label: 'Conectividade & Leitura Firestore',
      description: 'Valida acesso às 4 coleções operacionais respeitando regras e limites.',
      state: 'idle',
      latencyMs: null,
      message: 'Aguardando execução',
      ranAt: null,
    },
    {
      id: 'api_health',
      label: 'Saúde da API & Token Firebase',
      description: 'Verifica /api/health e autenticação Bearer em /api/webhooks/supplier.',
      state: 'idle',
      latencyMs: null,
      message: 'Aguardando execução',
      ranAt: null,
    },
    {
      id: 'webhook_parity',
      label: 'Paridade API ↔ Firestore',
      description: 'Compara endpoints ativos do servidor com os documentos espelhados no Firestore.',
      state: 'idle',
      latencyMs: null,
      message: 'Aguardando execução',
      ranAt: null,
    },
    {
      id: 'ping_test',
      label: 'Ping Real em Webhook Ativo',
      description: 'Dispara test_ping assinado (HMAC-SHA256) e confirma auditoria em /webhook_deliveries.',
      state: 'idle',
      latencyMs: null,
      message: 'Aguardando execução',
      ranAt: null,
    },
    {
      id: 'restock_e2e',
      label: 'Simulação Ponta a Ponta: Reposição Automática',
      description: 'Envia blend_restock_alert usando a agenda ou regra ativa do Firestore.',
      state: 'idle',
      latencyMs: null,
      message: 'Aguardando execução',
      ranAt: null,
    },
    {
      id: 'seasonal_e2e',
      label: 'Simulação Ponta a Ponta: Alerta Sazonal',
      description: 'Envia seasonal_alert_triggered com janela de safra e antecedência configuradas.',
      state: 'idle',
      latencyMs: null,
      message: 'Aguardando execução',
      ranAt: null,
    },
  ]);

  const [busyActionId, setBusyActionId] = useState<string | null>(null);
  const [selectedWebhookId, setSelectedWebhookId] = useState<string>('');
  const [selectedRuleId, setSelectedRuleId] = useState<string>('');

  const updateTest = useCallback(
    (id: DiagnosticTestRow['id'], patch: Partial<DiagnosticTestRow>) => {
      setTests((prev) =>
        prev.map((row) => (row.id === id ? { ...row, ...patch } : row))
      );
    },
    []
  );

  // Bounded one-time Firestore read helper (quota-safe: getDocs + limit)
  const queryCollectionBounded = useCallback(
    async (colName: CollectionProbeResult['key'], maxDocs: number) => {
      const fb = getBridge()?.firebase;
      if (!fb?.db || !fb?.collection || !fb?.query || !fb?.limit || !fb?.getDocs) {
        return {
          ok: false,
          docs: [] as Array<{ id: string; data: any }>,
          latencyMs: 0,
          error: 'SDK Firestore não inicializado.',
        };
      }
      if (!safeUid) {
        return {
          ok: false,
          docs: [] as Array<{ id: string; data: any }>,
          latencyMs: 0,
          error: 'Faça login para consultar o Firestore.',
        };
      }

      const start = performance.now();
      try {
        const colRef = fb.collection(fb.db, colName);
        const q = isAdmin
          ? fb.query(colRef, fb.limit(maxDocs))
          : fb.where
            ? fb.query(
                colRef,
                fb.where('ownerId', '==', safeUid),
                fb.where('uid', '==', safeUid),
                fb.limit(maxDocs)
              )
            : fb.query(colRef, fb.limit(maxDocs));
        const snap = await fb.getDocs(q);
        const latencyMs = Math.round(performance.now() - start);
        const docs: Array<{ id: string; data: any }> = [];
        snap?.forEach?.((docSnap: any) => {
          docs.push({ id: docSnap.id, data: docSnap.data?.() || {} });
        });
        return { ok: true, docs, latencyMs, error: '' };
      } catch (err: any) {
        return {
          ok: false,
          docs: [] as Array<{ id: string; data: any }>,
          latencyMs: Math.round(performance.now() - start),
          error: friendlyFirestoreError(err),
        };
      }
    },
    [safeUid, isAdmin]
  );

  // Full status snapshot refresh (one-time reads; no polling)
  const refreshDiagnostics = useCallback(async () => {
    setRefreshing(true);
    const nowIso = new Date().toISOString();

    // 1. /api/health
    let healthRes = {
      state: 'fail' as CheckState,
      status: null as number | null,
      latencyMs: null as number | null,
      detail: 'Sem resposta',
    };
    try {
      const t0 = performance.now();
      const r = await fetch('/api/health');
      const ms = Math.round(performance.now() - t0);
      healthRes = {
        state: r.ok ? 'pass' : 'fail',
        status: r.status,
        latencyMs: ms,
        detail: r.ok ? `HTTP ${r.status} · ${ms}ms` : `HTTP ${r.status}`,
      };
    } catch {
      healthRes = { state: 'fail', status: null, latencyMs: null, detail: 'Falha de rede' };
    }

    // 2. Backend webhooks + Firestore 4 collections in parallel
    const [apiRes, whProbe, delProbe, schedProbe, ruleProbe] = await Promise.all([
      safeUid ? fetchSupplierWebhooks() : Promise.resolve({ ok: false, webhooks: [], deliveries: [], error: 'Sem sessão ativa.' }),
      queryCollectionBounded('supplier_webhooks', 50),
      queryCollectionBounded('webhook_deliveries', 50),
      queryCollectionBounded('auto_restock_schedules', 50),
      queryCollectionBounded('blend_push_rules', 80),
    ]);

    if (!mountedRef.current) return;

    setApiHealth(healthRes);

    if (apiRes.ok) {
      setApiWebhooks(apiRes.webhooks);
      setApiDeliveries(apiRes.deliveries);
      if (!selectedWebhookId && apiRes.webhooks.length > 0) {
        const firstActive = apiRes.webhooks.find((w) => w.enabled) || apiRes.webhooks[0];
        setSelectedWebhookId(firstActive.id);
      }
    }

    const mappedWh: SupplierWebhookRecord[] = whProbe.docs.map(({ id, data }) => ({
      id: String(data.id || id),
      uid: String(data.uid || safeUid),
      ownerId: String(data.ownerId || safeUid),
      supplierName: String(data.supplierName || id),
      endpointUrl: String(data.endpointUrl || ''),
      events: Array.isArray(data.events) ? data.events : [],
      enabled: Boolean(data.enabled),
      secretHint: String(data.secretHint || ''),
      secretSource: data.secretSource === 'custom' ? 'custom' : 'auto',
      description: typeof data.description === 'string' ? data.description : undefined,
      lastTriggeredAt: typeof data.lastTriggeredAt === 'string' ? data.lastTriggeredAt : null,
      lastStatusCode: typeof data.lastStatusCode === 'number' ? data.lastStatusCode : null,
      createdAt: '',
      updatedAt: '',
    }));

    const mappedDel: WebhookDeliveryRecord[] = delProbe.docs
      .map(({ id, data }) => ({
        id: String(data.id || id),
        uid: String(data.uid || safeUid),
        ownerId: String(data.ownerId || safeUid),
        webhookId: String(data.webhookId || ''),
        supplierName: String(data.supplierName || 'Fornecedor'),
        event: data.event || 'test_ping',
        proposalId: String(data.proposalId || ''),
        proposalCodigo: String(data.proposalCodigo || ''),
        orderNumber: typeof data.orderNumber === 'string' ? data.orderNumber : undefined,
        status: data.status || 'skipped',
        httpStatus: Number(data.httpStatus || 0),
        latencyMs: Number(data.latencyMs || 0),
        errorMessage: typeof data.errorMessage === 'string' ? data.errorMessage : undefined,
        createdAt:
          typeof data.createdAt?.toDate === 'function'
            ? data.createdAt.toDate().toISOString()
            : typeof data.createdAt === 'string'
              ? data.createdAt
              : '',
      }))
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));

    const mappedSched: FirestoreScheduleSummary[] = schedProbe.docs.map(({ id, data }) => ({
      id: String(data.id || id),
      name: String(data.name || 'Agenda Mensal'),
      dayOfMonth: Number(data.dayOfMonth || 1),
      coverDays: Number(data.coverDays || 30),
      totalTins: Number(data.totalTins || 0),
      enabled: Boolean(data.enabled),
      priority: String(data.priority || 'normal'),
      blendNames: Array.isArray(data.blendNames) ? data.blendNames.map(String) : [],
      nextRunDate: typeof data.nextRunDate === 'string' ? data.nextRunDate : undefined,
      lastRunAt: typeof data.lastRunAt === 'string' ? data.lastRunAt : undefined,
    }));

    const mappedRules: FirestoreRuleSummary[] = ruleProbe.docs.map(({ id, data }) => ({
      id: String(data.id || id),
      blendId: String(data.blendId || id),
      blendName: String(data.blendName || id),
      autoRestockEnabled: Boolean(data.autoRestockEnabled),
      seasonalAlertEnabled: Boolean(data.seasonalAlertEnabled),
      webhookAlertEnabled: Boolean(data.webhookAlertEnabled),
      thresholdDays: ([7, 14, 21, 30].includes(Number(data.thresholdDays))
        ? Number(data.thresholdDays)
        : 14) as BlendThresholdDays,
      suggestedTins: Math.max(1, Math.min(24, Number(data.suggestedTins || 4))),
      restockCadence: (data.restockCadence === 'semanal' || data.restockCadence === 'mensal'
        ? data.restockCadence
        : 'critico') as BlendRestockCadence,
      seasonalMonth: (data.seasonalMonth || 'Maio') as MesSazonalidadePt,
      seasonalLeadDays: ([0, 7, 14].includes(Number(data.seasonalLeadDays))
        ? Number(data.seasonalLeadDays)
        : 7) as BlendLeadDays,
      fcmTopic:
        data.fcmTopic === 'new_blend_launches'
          ? 'new_blend_launches'
          : 'seasonal_stock_restock',
      lastWebhookStatus:
        typeof data.lastWebhookStatus === 'string' ? data.lastWebhookStatus : undefined,
    }));

    setCloudWebhooks(mappedWh);
    setCloudDeliveries(mappedDel);
    setCloudSchedules(mappedSched);
    setCloudRules(mappedRules);
    if (!selectedRuleId && mappedRules.length > 0) {
      const preferred =
        mappedRules.find((r) => r.webhookAlertEnabled && r.autoRestockEnabled) || mappedRules[0];
      setSelectedRuleId(preferred.id);
    }

    const whActive = mappedWh.filter((w) => w.enabled).length;
    const delOk = mappedDel.filter((d) => d.status === 'delivered').length;
    const delFail = mappedDel.filter((d) => d.status === 'failed').length;
    const schedActive = mappedSched.filter((s) => s.enabled).length;
    const ruleLinked = mappedRules.filter((r) => r.webhookAlertEnabled).length;

    setProbes({
      supplier_webhooks: {
        key: 'supplier_webhooks',
        label: '/supplier_webhooks',
        state: whProbe.ok ? 'pass' : emailVerified ? 'fail' : 'warn',
        count: mappedWh.length,
        latencyMs: whProbe.latencyMs,
        detail: whProbe.ok
          ? `${whActive} ativo(s) · ${whProbe.latencyMs}ms`
          : whProbe.error,
        checkedAt: nowIso,
      },
      webhook_deliveries: {
        key: 'webhook_deliveries',
        label: '/webhook_deliveries',
        state: delProbe.ok ? (delFail > 0 ? 'warn' : 'pass') : emailVerified ? 'fail' : 'warn',
        count: mappedDel.length,
        latencyMs: delProbe.latencyMs,
        detail: delProbe.ok
          ? `${delOk} ok · ${delFail} falha(s) · ${delProbe.latencyMs}ms`
          : delProbe.error,
        checkedAt: nowIso,
      },
      auto_restock_schedules: {
        key: 'auto_restock_schedules',
        label: '/auto_restock_schedules',
        state: schedProbe.ok ? 'pass' : safeUid ? 'fail' : 'warn',
        count: mappedSched.length,
        latencyMs: schedProbe.latencyMs,
        detail: schedProbe.ok
          ? `${schedActive} ativa(s) · ${schedProbe.latencyMs}ms`
          : schedProbe.error,
        checkedAt: nowIso,
      },
      blend_push_rules: {
        key: 'blend_push_rules',
        label: '/blend_push_rules',
        state: ruleProbe.ok ? 'pass' : safeUid ? 'fail' : 'warn',
        count: mappedRules.length,
        latencyMs: ruleProbe.latencyMs,
        detail: ruleProbe.ok
          ? `${ruleLinked} vinculada(s) · ${ruleProbe.latencyMs}ms`
          : ruleProbe.error,
        checkedAt: nowIso,
      },
    });

    // Update first 3 diagnostic test rows automatically from snapshot
    const allProbesOk =
      whProbe.ok && delProbe.ok && schedProbe.ok && ruleProbe.ok;
    const avgProbeMs = Math.round(
      (whProbe.latencyMs + delProbe.latencyMs + schedProbe.latencyMs + ruleProbe.latencyMs) / 4
    );
    updateTest('firestore_probe', {
      state: allProbesOk ? 'pass' : safeUid ? 'warn' : 'fail',
      latencyMs: avgProbeMs,
      message: allProbesOk
        ? `4/4 coleções lidas com sucesso (${avgProbeMs}ms médios).`
        : !safeUid
          ? 'Usuário não autenticado — faça login para testar Firestore.'
          : 'Algumas coleções retornaram aviso ou exigem e-mail verificado.',
      ranAt: nowIso,
    });

    updateTest('api_health', {
      state: healthRes.state === 'pass' && (apiRes.ok || !safeUid) ? 'pass' : apiRes.ok ? 'warn' : 'fail',
      latencyMs: healthRes.latencyMs,
      message: apiRes.ok
        ? `/api/health OK (${healthRes.latencyMs}ms) e token Bearer validado.`
        : `${healthRes.detail} · ${apiRes.error || 'Falha na autenticação.'}`,
      ranAt: nowIso,
    });

    const apiCount = apiRes.ok ? apiRes.webhooks.length : 0;
    const fsCount = mappedWh.length;
    const missingInFs = apiRes.ok
      ? apiRes.webhooks.filter((aw) => !mappedWh.some((fw) => fw.id === aw.id)).length
      : 0;
    updateTest('webhook_parity', {
      state: !apiRes.ok
        ? 'warn'
        : missingInFs === 0 && apiCount === fsCount
          ? 'pass'
          : 'warn',
      latencyMs: null,
      message: !apiRes.ok
        ? 'Login necessário para comparar API ↔ Firestore.'
        : missingInFs === 0 && apiCount === fsCount
          ? `Sincronia 100%: ${apiCount} endpoint(s) na API e no Firestore.`
          : `${apiCount} na API vs. ${fsCount} no Firestore (${missingInFs} pendente(s) de espelhamento).`,
      ranAt: nowIso,
    });

    setLastRefreshAt(nowIso);
    setRefreshing(false);
  }, [safeUid, emailVerified, queryCollectionBounded, selectedWebhookId, selectedRuleId, updateTest]);

  useEffect(() => {
    refreshDiagnostics();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [safeUid, isAdmin]);

  // Listen to live webhook dispatches across dashboard panels
  useEffect(() => {
    const onDispatched = () => {
      refreshDiagnostics();
    };
    window.addEventListener('talcha_webhook_dispatched', onDispatched);
    return () => window.removeEventListener('talcha_webhook_dispatched', onDispatched);
  }, [refreshDiagnostics]);

  // Computed KPI summary
  const summary = useMemo(() => {
    const allDeliveries = cloudDeliveries.length > 0 ? cloudDeliveries : apiDeliveries;
    const delivered = allDeliveries.filter((d) => d.status === 'delivered');
    const failed = allDeliveries.filter((d) => d.status === 'failed');
    const successRate =
      allDeliveries.length > 0
        ? Math.round((delivered.length / allDeliveries.length) * 100)
        : null;
    const avgLatency =
      delivered.length > 0
        ? Math.round(
            delivered.reduce((acc, d) => acc + Number(d.latencyMs || 0), 0) / delivered.length
          )
        : null;
    const activeSchedules = cloudSchedules.filter((s) => s.enabled);
    const totalMonthlyTins = activeSchedules.reduce((acc, s) => acc + Number(s.totalTins || 0), 0);
    const apiUnsynced = apiWebhooks.filter(
      (aw) => !cloudWebhooks.some((fw) => fw.id === aw.id)
    );

    return {
      allDeliveries,
      deliveredCount: delivered.length,
      failedList: failed,
      successRate,
      avgLatency,
      activeSchedules,
      totalMonthlyTins,
      apiUnsynced,
    };
  }, [cloudDeliveries, apiDeliveries, cloudSchedules, apiWebhooks, cloudWebhooks]);

  // Run individual tests
  const runPingTest = useCallback(
    async (explicitWebhookId?: string) => {
      const targetId =
        explicitWebhookId ||
        selectedWebhookId ||
        apiWebhooks.find((w) => w.enabled)?.id ||
        apiWebhooks[0]?.id;

      if (!targetId) {
        updateTest('ping_test', {
          state: 'warn',
          latencyMs: null,
          message: 'Nenhum webhook cadastrado para testar ping.',
          ranAt: new Date().toISOString(),
        });
        return false;
      }

      setBusyActionId(`ping:${targetId}`);
      updateTest('ping_test', {
        state: 'running',
        message: 'Enviando test_ping assinado...',
      });
      const t0 = performance.now();
      const res = await sendTestSupplierWebhook(targetId, establishmentName);
      const ms = res.delivery?.latencyMs || Math.round(performance.now() - t0);
      if (!mountedRef.current) return false;
      setBusyActionId(null);

      updateTest('ping_test', {
        state: res.ok ? 'pass' : 'fail',
        latencyMs: ms,
        message: res.ok
          ? `Ping entregue (HTTP ${res.delivery?.httpStatus || 200} · ${ms}ms) e espelhado no Firestore.`
          : res.error || `Falha no ping (HTTP ${res.delivery?.httpStatus || 0}).`,
        ranAt: new Date().toISOString(),
      });
      notify(
        res.ok ? 'success' : 'error',
        res.ok
          ? `Ping confirmado em ${ms}ms.`
          : res.error || 'Falha no ping de teste.'
      );
      return res.ok;
    },
    [selectedWebhookId, apiWebhooks, establishmentName, updateTest, notify]
  );

  const runBlendEventE2E = useCallback(
    async (event: 'blend_restock_alert' | 'seasonal_alert_triggered') => {
      const testId = event === 'blend_restock_alert' ? 'restock_e2e' : 'seasonal_e2e';
      const chosenRule = cloudRules.find((r) => r.id === selectedRuleId) || cloudRules[0];
      const chosenSched = cloudSchedules.find((s) => s.enabled) || cloudSchedules[0];

      const blendId = chosenRule?.blendId || 'earl-grey';
      const blendName =
        chosenRule?.blendName ||
        (chosenSched?.blendNames?.[0] || 'Cream Earl Grey');
      const suggestedTins =
        chosenRule?.suggestedTins ||
        Math.min(24, Math.max(1, Number(chosenSched?.totalTins || 4)));

      setBusyActionId(`e2e:${event}`);
      updateTest(testId, {
        state: 'running',
        message: `Disparando ${event} para ${blendName}...`,
      });
      const t0 = performance.now();
      const res = await dispatchBlendAlertWebhook({
        event,
        blendId,
        blendName,
        thresholdDays: chosenRule?.thresholdDays || 14,
        suggestedTins,
        restockCadence: chosenRule?.restockCadence || 'mensal',
        seasonalMonth: chosenRule?.seasonalMonth || 'Maio',
        seasonalLeadDays: chosenRule?.seasonalLeadDays || 7,
        fcmTopic: chosenRule?.fcmTopic || 'seasonal_stock_restock',
        establishmentName,
        force: true,
      });
      const ms = Math.round(performance.now() - t0);
      if (!mountedRef.current) return false;
      setBusyActionId(null);

      const state: CheckState =
        res.deliveredCount > 0 ? 'pass' : res.matchedCount === 0 ? 'warn' : 'fail';
      const message =
        res.deliveredCount > 0
          ? `${res.deliveredCount} entrega(s) ok para ${blendName} (${ms}ms).`
          : res.matchedCount === 0
            ? `Nenhum webhook ativo inscrito em "${event}".`
            : res.error || `${res.failedCount} falha(s) ao entregar "${event}".`;

      updateTest(testId, {
        state,
        latencyMs: ms,
        message,
        ranAt: new Date().toISOString(),
      });
      notify(state === 'pass' ? 'success' : 'error', message);
      return state === 'pass';
    },
    [cloudRules, cloudSchedules, selectedRuleId, establishmentName, updateTest, notify]
  );

  // Sync missing API webhooks to Firestore manually
  const handleMirrorMissingToFirestore = useCallback(async () => {
    if (summary.apiUnsynced.length === 0) return;
    setBusyActionId('mirror_all');
    let synced = 0;
    for (const wh of summary.apiUnsynced.slice(0, 15)) {
      await mirrorWebhookToFirestore(wh);
      synced += 1;
    }
    if (!mountedRef.current) return;
    setBusyActionId(null);
    notify(
      'success',
      `${synced} webhook(s) re-sincronizado(s) com o Firestore.`
    );
    await refreshDiagnostics();
  }, [summary.apiUnsynced, notify, refreshDiagnostics]);

  // Retry failed delivery
  const handleRetryFailed = useCallback(
    async (deliveryId: string) => {
      setBusyActionId(`retry:${deliveryId}`);
      const res = await retrySupplierWebhookDelivery(deliveryId);
      if (!mountedRef.current) return;
      setBusyActionId(null);
      notify(
        res.ok ? 'success' : 'error',
        res.ok ? 'Entrega reenviada com sucesso.' : res.error || 'Reenvio falhou.'
      );
      await refreshDiagnostics();
    },
    [notify, refreshDiagnostics]
  );

  // Run full end-to-end suite sequentially
  const handleRunFullSuite = useCallback(async () => {
    setRunningSuite(true);
    await refreshDiagnostics();
    if (apiWebhooks.length > 0) {
      await runPingTest();
    } else {
      updateTest('ping_test', {
        state: 'warn',
        latencyMs: null,
        message: 'Nenhum webhook cadastrado para ping real.',
        ranAt: new Date().toISOString(),
      });
    }
    await runBlendEventE2E('blend_restock_alert');
    await runBlendEventE2E('seasonal_alert_triggered');
    await refreshDiagnostics();
    if (!mountedRef.current) return;
    setRunningSuite(false);
    notify('success', 'Bateria de status e testes concluída.');
  }, [refreshDiagnostics, apiWebhooks.length, runPingTest, runBlendEventE2E, updateTest, notify]);

  const renderBadge = (state: CheckState) => {
    if (state === 'pass') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800">
          <CheckCircle2 className="w-3 h-3" />
          OK
        </span>
      );
    }
    if (state === 'warn') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold text-amber-800">
          <AlertTriangle className="w-3 h-3" />
          {localize('Atenção', 'Warn', 'Aviso')}
        </span>
      );
    }
    if (state === 'fail') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[10px] font-bold text-rose-800">
          <XCircle className="w-3 h-3" />
          {localize('Falha', 'Fail', 'Fallo')}
        </span>
      );
    }
    if (state === 'running') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-[#c9a86a]/60 bg-[#fff7e6] px-2.5 py-0.5 text-[10px] font-bold text-[#7c5c26]">
          <RefreshCw className="w-3 h-3 animate-spin" />
          {localize('Testando', 'Running', 'Probando')}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-stone-200 bg-stone-100 px-2.5 py-0.5 text-[10px] font-semibold text-stone-600">
        <Clock className="w-3 h-3" />
        {localize('Pendente', 'Idle', 'Pendiente')}
      </span>
    );
  };

  return (
    <section
      id="webhook-restock-diagnostics-panel"
      className="rounded-3xl border border-[#e3d6c5] bg-[#fffdf9] shadow-sm overflow-hidden"
    >
      {/* Header */}
      <div className="bg-gradient-to-r from-[#211415] via-[#341f21] to-[#211415] px-5 py-5 sm:px-7 sm:py-6 text-[#faf6f0]">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 border border-[#c9a86a]/40 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#ebd5a7]">
              <Activity className="w-3.5 h-3.5 text-[#c9a86a]" />
              {localize(
                'Status & Testes em Tempo Real · Firestore',
                'Live Status & Test Console · Firestore',
                'Estado y Pruebas · Firestore'
              )}
            </div>
            <h3 className="font-serif text-xl sm:text-2xl font-medium tracking-tight text-white">
              {localize(
                'Monitor de Webhooks & Reabastecimento Automático',
                'Webhooks & Auto-Restock Test Console',
                'Monitor de Webhooks y Reposición Automática'
              )}
            </h3>
            <p className="text-xs sm:text-sm text-[#e7ddd0]/80 max-w-2xl">
              {localize(
                'Audite leituras do Firestore, confira paridade com a API, valide entregas assinadas (HMAC-SHA256) e simule ciclos completos de reposição e sazonalidade.',
                'Verify Firestore collection reads, API parity, signed webhook deliveries, and end-to-end auto-restock and seasonal test triggers.',
                'Audite lecturas de Firestore, paridad con la API y simulaciones completas de reposición y estacionalidad.'
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={refreshing || runningSuite}
              onClick={refreshDiagnostics}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 hover:bg-white/15 px-3 py-2 text-xs font-semibold text-[#faf6f0] transition disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              {localize('Atualizar status', 'Refresh status', 'Actualizar')}
            </button>
            <button
              type="button"
              disabled={runningSuite}
              onClick={handleRunFullSuite}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#c9a86a] hover:bg-[#d5b77e] px-3.5 py-2 text-xs font-semibold text-[#211415] transition shadow-sm disabled:opacity-50"
            >
              {runningSuite ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Play className="w-3.5 h-3.5" />
              )}
              {runningSuite
                ? localize('Executando...', 'Running...', 'Ejecutando...')
                : localize('Executar Bateria Completa', 'Run Full Suite', 'Ejecutar Suite')}
            </button>
            {compact && onOpenWebhooksTab && (
              <button
                type="button"
                onClick={onOpenWebhooksTab}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#c9a86a]/45 px-3 py-2 text-xs font-semibold text-[#f1ddb3] hover:bg-white/10 transition"
              >
                {localize('Abrir console completo', 'Open full console', 'Abrir consola')}
              </button>
            )}
          </div>
        </div>

        {/* 4 Compact Operational KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-5">
          <div className="rounded-2xl bg-white/8 border border-white/10 px-4 py-3">
            <p className="text-[10px] uppercase tracking-[0.14em] text-[#e7ddd0]/70 font-semibold flex items-center gap-1.5">
              <Server className="w-3 h-3 text-[#c9a86a]" />
              {localize('API & Saúde', 'API Health', 'Salud API')}
            </p>
            <div className="flex items-baseline gap-2 mt-1">
              <span
                className={`text-lg font-serif font-semibold ${
                  apiHealth.state === 'pass'
                    ? 'text-emerald-300'
                    : apiHealth.state === 'fail'
                      ? 'text-rose-300'
                      : 'text-[#ebd5a7]'
                }`}
              >
                {apiHealth.state === 'pass'
                  ? `HTTP ${apiHealth.status}`
                  : apiHealth.state === 'fail'
                    ? 'Offline'
                    : '—'}
              </span>
              <span className="text-[11px] text-[#e7ddd0]/75">
                {apiHealth.latencyMs !== null ? `${apiHealth.latencyMs}ms` : ''}
              </span>
            </div>
          </div>

          <div className="rounded-2xl bg-white/8 border border-white/10 px-4 py-3">
            <p className="text-[10px] uppercase tracking-[0.14em] text-[#e7ddd0]/70 font-semibold flex items-center gap-1.5">
              <Webhook className="w-3 h-3 text-[#c9a86a]" />
              {localize('Taxa de Entrega', 'Success Rate', 'Tasa Entrega')}
            </p>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-lg font-serif font-semibold text-white">
                {summary.successRate !== null ? `${summary.successRate}%` : '—'}
              </span>
              <span className="text-[11px] text-[#e7ddd0]/75">
                {summary.avgLatency !== null ? `${summary.avgLatency}ms avg` : localize('sem envios', 'no logs', 'sin envíos')}
              </span>
            </div>
          </div>

          <div className="rounded-2xl bg-white/8 border border-white/10 px-4 py-3">
            <p className="text-[10px] uppercase tracking-[0.14em] text-[#e7ddd0]/70 font-semibold flex items-center gap-1.5">
              <CalendarClock className="w-3 h-3 text-[#c9a86a]" />
              {localize('Agendas Ativas', 'Active Schedules', 'Agendas Activas')}
            </p>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-lg font-serif font-semibold text-white">
                {summary.activeSchedules.length}
              </span>
              <span className="text-[11px] text-[#ebd5a7]">
                {summary.totalMonthlyTins > 0
                  ? `${summary.totalMonthlyTins} ${localize('latas/mês', 'tins/mo', 'latas/mes')}`
                  : localize('no Firestore', 'in Firestore', 'en Firestore')}
              </span>
            </div>
          </div>

          <div className="rounded-2xl bg-white/8 border border-white/10 px-4 py-3">
            <p className="text-[10px] uppercase tracking-[0.14em] text-[#e7ddd0]/70 font-semibold flex items-center gap-1.5">
              <Database className="w-3 h-3 text-[#c9a86a]" />
              {localize('Última Leitura', 'Last Checked', 'Última Lectura')}
            </p>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-lg font-serif font-semibold text-white">
                {formatTime(lastRefreshAt)}
              </span>
              <span className="text-[11px] text-[#e7ddd0]/75">
                {Object.values(probes).filter((p) => p.state === 'pass').length}/4 OK
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Auth Warning if unverified */}
      {(!safeUid || !emailVerified) && (
        <div className="flex items-center gap-2.5 bg-amber-50 border-b border-amber-200 px-5 py-3 text-xs text-amber-900">
          <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
          <span>
            {!safeUid
              ? localize(
                  'Faça login com uma conta verificada para ler as coleções do Firestore e executar disparos de teste.',
                  'Sign in with a verified account to inspect Firestore collections and run live test dispatches.',
                  'Inicie sesión con una cuenta verificada para probar Firestore y webhooks.'
                )
              : localize(
                  'Seu e-mail ainda não está verificado. Algumas coleções (/supplier_webhooks e /webhook_deliveries) exigem verificação para leitura.',
                  'Your email is unverified. /supplier_webhooks and /webhook_deliveries require verified sign-in.',
                  'Su correo no está verificado para leer webhooks.'
                )}
          </span>
        </div>
      )}

      {/* Main Content */}
      <div className="p-5 sm:p-7 space-y-6">
        {/* 1. 4 Firestore Collection Probe Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
          {Object.values(probes).map((p) => (
            <div
              key={p.key}
              className="rounded-2xl border border-[#e7dccb] bg-[#faf6f0]/75 p-3.5 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] font-semibold text-[#2f1c1d] truncate">
                  {p.label}
                </span>
                {renderBadge(p.state)}
              </div>
              <div className="flex items-baseline justify-between">
                <span className="font-serif text-2xl font-semibold text-[#2f1c1d]">
                  {p.count}
                </span>
                <span className="text-[10px] text-stone-500">
                  {p.latencyMs !== null ? `${p.latencyMs}ms` : '—'}
                </span>
              </div>
              <p className="text-[11px] text-stone-600 leading-snug line-clamp-2">{p.detail}</p>
            </div>
          ))}
        </div>

        {/* Parity warning banner if API has webhooks not mirrored to Firestore */}
        {summary.apiUnsynced.length > 0 && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-3">
            <div className="flex items-center gap-2.5 text-xs text-amber-900">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>
                {localize(
                  `${summary.apiUnsynced.length} webhook(s) existem na API, mas ainda não foram espelhados em /supplier_webhooks no Firestore.`,
                  `${summary.apiUnsynced.length} webhook(s) exist on the API but are missing from Firestore.`,
                  `${summary.apiUnsynced.length} webhook(s) pendientes de espejo en Firestore.`
                )}
              </span>
            </div>
            <button
              type="button"
              disabled={busyActionId === 'mirror_all'}
              onClick={handleMirrorMissingToFirestore}
              className="shrink-0 inline-flex items-center gap-1.5 rounded-xl bg-amber-700 hover:bg-amber-800 px-3 py-1.5 text-[11px] font-semibold text-white transition disabled:opacity-50"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              {busyActionId === 'mirror_all'
                ? localize('Sincronizando...', 'Syncing...', 'Sincronizando...')
                : localize('Espelhar no Firestore', 'Mirror to Firestore', 'Sincronizar')}
            </button>
          </div>
        )}

        {/* 2. Target Selectors + Diagnostic Test Matrix */}
        {!compact && (
          <div className="space-y-3">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
              <div>
                <h4 className="font-serif text-base font-semibold text-[#2f1c1d]">
                  {localize('Bateria de Testes Interativos', 'Interactive Test Suite', 'Batería de Pruebas')}
                </h4>
                <p className="text-xs text-stone-500">
                  {localize(
                    'Selecione o endpoint e a regra alvo para validar o fluxo real ponta a ponta.',
                    'Select the target endpoint and rule to run end-to-end tests.',
                    'Seleccione el endpoint y la regla objetivo.'
                  )}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {apiWebhooks.length > 0 && (
                  <label className="text-[10px] font-semibold text-stone-500 flex flex-col gap-0.5">
                    {localize('Endpoint de teste', 'Target webhook', 'Webhook objetivo')}
                    <select
                      value={selectedWebhookId}
                      onChange={(e) => setSelectedWebhookId(e.target.value)}
                      className="rounded-xl border border-[#dfd2c0] bg-[#faf6f0] px-2.5 py-1.5 text-xs font-medium text-[#2f1c1d]"
                    >
                      {apiWebhooks.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.supplierName} {w.enabled ? '' : '(pausado)'}
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                {cloudRules.length > 0 && (
                  <label className="text-[10px] font-semibold text-stone-500 flex flex-col gap-0.5">
                    {localize('Regra de blend alvo', 'Target blend rule', 'Regla objetivo')}
                    <select
                      value={selectedRuleId}
                      onChange={(e) => setSelectedRuleId(e.target.value)}
                      className="rounded-xl border border-[#dfd2c0] bg-[#faf6f0] px-2.5 py-1.5 text-xs font-medium text-[#2f1c1d]"
                    >
                      {cloudRules.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.blendName}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
            </div>

            <div className="divide-y divide-[#efe6d9] rounded-2xl border border-[#e5d9c8] bg-white overflow-hidden">
              {tests.map((row) => {
                const canRun =
                  row.id === 'ping_test' ||
                  row.id === 'restock_e2e' ||
                  row.id === 'seasonal_e2e' ||
                  row.id === 'firestore_probe' ||
                  row.id === 'api_health' ||
                  row.id === 'webhook_parity';

                const runRow = () => {
                  if (row.id === 'ping_test') runPingTest();
                  else if (row.id === 'restock_e2e') runBlendEventE2E('blend_restock_alert');
                  else if (row.id === 'seasonal_e2e') runBlendEventE2E('seasonal_alert_triggered');
                  else refreshDiagnostics();
                };

                return (
                  <div
                    key={row.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 hover:bg-[#fcf9f3] transition"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold text-[#2f1c1d]">{row.label}</span>
                        {renderBadge(row.state)}
                        {row.latencyMs !== null && (
                          <span className="text-[10px] font-mono text-stone-400">
                            {row.latencyMs}ms
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-stone-500">{row.message}</p>
                    </div>

                    {canRun && (
                      <div className="flex items-center gap-2 shrink-0">
                        {row.ranAt && (
                          <span className="text-[10px] text-stone-400 hidden md:inline">
                            {formatTime(row.ranAt)}
                          </span>
                        )}
                        <button
                          type="button"
                          disabled={runningSuite || refreshing || Boolean(busyActionId)}
                          onClick={runRow}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#d6c2a5] bg-[#faf6f0] hover:bg-[#efe4d4] px-2.5 py-1.5 text-[11px] font-semibold text-[#2f1c1d] transition disabled:opacity-50"
                        >
                          {row.id === 'ping_test' ? (
                            <Send className="w-3 h-3 text-[#9a763a]" />
                          ) : row.id === 'seasonal_e2e' ? (
                            <Sparkles className="w-3 h-3 text-[#9a763a]" />
                          ) : (
                            <Play className="w-3 h-3 text-[#9a763a]" />
                          )}
                          {localize('Testar', 'Test', 'Probar')}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* 3. Failed Deliveries Triage + Auto-Restock Schedules Snapshot */}
        {!compact && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Failed deliveries needing attention */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h4 className="font-serif text-sm font-semibold text-[#2f1c1d]">
                  {localize('Falhas Recentes para Reenvio', 'Failed Deliveries', 'Fallos Recientes')}
                </h4>
                <span className="text-[11px] text-stone-500">
                  {summary.failedList.length} {localize('pendente(s)', 'pending', 'pendiente(s)')}
                </span>
              </div>
              {summary.failedList.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#dfd2c0] bg-[#faf6f0]/50 py-6 px-4 text-center text-xs text-stone-500">
                  {localize(
                    'Nenhuma entrega com falha registrada no Firestore.',
                    'No failed webhook deliveries in Firestore.',
                    'Sin entregas fallidas en Firestore.'
                  )}
                </div>
              ) : (
                <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  {summary.failedList.slice(0, 6).map((d) => (
                    <div
                      key={d.id}
                      className="rounded-xl border border-rose-200 bg-rose-50/50 px-3.5 py-2.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-rose-900 truncate">
                          {d.supplierName} · <span className="font-mono text-[10px]">{d.event}</span>
                        </p>
                        <p className="text-[10px] text-rose-700/80 truncate">
                          HTTP {d.httpStatus || 0} · {d.errorMessage || formatShortDateTime(d.createdAt)}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={busyActionId === `retry:${d.id}`}
                        onClick={() => handleRetryFailed(d.id)}
                        className="shrink-0 inline-flex items-center gap-1 rounded-lg bg-rose-700 hover:bg-rose-800 px-2.5 py-1 text-[10px] font-semibold text-white transition disabled:opacity-50"
                      >
                        <RotateCcw className="w-3 h-3" />
                        {localize('Reenviar', 'Retry', 'Reintentar')}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Active Auto-Restock Schedules from Firestore */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h4 className="font-serif text-sm font-semibold text-[#2f1c1d]">
                  {localize('Agendas no Firestore (/auto_restock_schedules)', 'Auto-Restock Schedules', 'Agendas en Firestore')}
                </h4>
                <span className="text-[11px] text-stone-500">
                  {cloudSchedules.length} {localize('total', 'total', 'total')}
                </span>
              </div>
              {cloudSchedules.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#dfd2c0] bg-[#faf6f0]/50 py-6 px-4 text-center text-xs text-stone-500">
                  {localize(
                    'Nenhuma agenda mensal salva ainda. Crie uma na aba Pedidos.',
                    'No monthly auto-restock schedules saved yet.',
                    'Sin agendas mensuales guardadas todavía.'
                  )}
                </div>
              ) : (
                <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  {cloudSchedules.slice(0, 6).map((s) => (
                    <div
                      key={s.id}
                      className="rounded-xl border border-[#ebe1d3] bg-white px-3.5 py-2.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#2f1c1d] truncate">{s.name}</p>
                        <p className="text-[10px] text-stone-500">
                          {localize(`Dia ${s.dayOfMonth}`, `Day ${s.dayOfMonth}`, `Día ${s.dayOfMonth}`)} ·{' '}
                          {s.totalTins} {localize('latas', 'tins', 'latas')} · {s.coverDays}d
                          {s.nextRunDate ? ` · Próx: ${s.nextRunDate}` : ''}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          s.enabled
                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                            : 'bg-stone-100 text-stone-600 border border-stone-200'
                        }`}
                      >
                        {s.enabled ? 'ON' : 'OFF'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
