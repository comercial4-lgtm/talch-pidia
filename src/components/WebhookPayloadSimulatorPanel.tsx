/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Braces,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Database,
  Download,
  FlaskConical,
  Play,
  RefreshCw,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';
import {
  fetchSupplierWebhooks,
  retrySupplierWebhookDelivery,
  type SupplierWebhookRecord,
  type WebhookDeliveryRecord,
} from '../services/supplierWebhooksService';
import {
  dispatchBlendAlertWebhook,
  type BlendFcmTopic,
  type BlendLeadDays,
  type BlendRestockCadence,
  type BlendThresholdDays,
} from '../services/blendPushRulesService';
import {
  MESES_SAZONALIDADE_PT,
  type MesSazonalidadePt,
} from '../services/lembretesPushService';

export interface WebhookPayloadSimulatorPanelProps {
  uid?: string | null;
  emailVerified?: boolean;
  isAdmin?: boolean;
  establishmentName?: string;
  language?: 'pt' | 'en' | 'es';
  compact?: boolean;
  onOpenWebhooksTab?: () => void;
  onStatusFeedback?: (type: 'success' | 'error', message: string) => void;
}

interface SimulatedPayloadModel {
  event: 'blend_restock_alert' | 'seasonal_alert_triggered';
  blendId: string;
  blendName: string;
  thresholdDays: BlendThresholdDays;
  suggestedTins: number;
  restockCadence: BlendRestockCadence;
  seasonalMonth: MesSazonalidadePt;
  seasonalLeadDays: BlendLeadDays;
  fcmTopic: BlendFcmTopic;
  establishmentName: string;
  force: boolean;
}

interface ValidationIssue {
  field: string;
  severity: 'error' | 'warning';
  message: string;
}

interface FirestoreScheduleOption {
  id: string;
  name: string;
  dayOfMonth: number;
  coverDays: number;
  totalTins: number;
  blendNames: string[];
  priority: string;
}

interface FirestoreRuleOption {
  id: string;
  blendId: string;
  blendName: string;
  thresholdDays: BlendThresholdDays;
  suggestedTins: number;
  restockCadence: BlendRestockCadence;
  seasonalMonth: MesSazonalidadePt;
  seasonalLeadDays: BlendLeadDays;
  fcmTopic: BlendFcmTopic;
}

interface SimulationRunResult {
  mode: 'dry_run' | 'live';
  timestampIso: string;
  ok: boolean;
  event: string;
  signatureHeader: string;
  headers: Record<string, string>;
  matchedWebhooks: number;
  deliveredCount: number;
  failedCount: number;
  latencyMs: number;
  firestoreConfirmed: boolean | null;
  firestoreCheckDetail: string;
  deliveries: WebhookDeliveryRecord[];
  error?: string;
}

const VALID_EVENTS = ['blend_restock_alert', 'seasonal_alert_triggered'] as const;
const VALID_THRESHOLDS = [7, 14, 21, 30] as const;
const VALID_CADENCES = ['critico', 'semanal', 'mensal'] as const;
const VALID_LEADS = [0, 7, 14] as const;
const VALID_TOPICS = ['seasonal_stock_restock', 'new_blend_launches'] as const;
const BLEND_ID_PATTERN = /^[a-zA-Z0-9_-]{1,80}$/;

function getBridge(): any {
  return (globalThis as any).__TALCHA_DASHBOARD_BRIDGE__ || null;
}

function sanitizeUid(raw?: string | null): string {
  return String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 128);
}

function slugifyId(raw: string): string {
  return String(raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80) || 'earl-grey';
}

function formatShortTime(iso?: string | null): string {
  if (!iso) return '—';
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return '—';
  }
}

async function computeHmacSha256Hex(secret: string, message: string): Promise<string> {
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const enc = new TextEncoder();
      const key = await crypto.subtle.importKey(
        'raw',
        enc.encode(secret),
        { name: 'HMAC', hash: 'SHA-256' },
        false,
        ['sign']
      );
      const sig = await crypto.subtle.sign('HMAC', key, enc.encode(message));
      return Array.from(new Uint8Array(sig))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {}
  return 'webcrypto_unavailable_preview';
}

function validatePayloadJson(raw: string): {
  parsed: SimulatedPayloadModel | null;
  parseError: string | null;
  issues: ValidationIssue[];
} {
  let obj: any;
  try {
    obj = JSON.parse(raw);
  } catch (err: any) {
    return {
      parsed: null,
      parseError: err?.message || 'JSON inválido.',
      issues: [{ field: 'json', severity: 'error', message: 'Sintaxe JSON inválida.' }],
    };
  }

  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
    return {
      parsed: null,
      parseError: 'A carga útil precisa ser um objeto JSON.',
      issues: [{ field: 'root', severity: 'error', message: 'Raiz deve ser um objeto { ... }.' }],
    };
  }

  const issues: ValidationIssue[] = [];

  if (!VALID_EVENTS.includes(obj.event)) {
    issues.push({
      field: 'event',
      severity: 'error',
      message: 'Deve ser "blend_restock_alert" ou "seasonal_alert_triggered".',
    });
  }

  if (typeof obj.blendId !== 'string' || !BLEND_ID_PATTERN.test(obj.blendId.trim())) {
    issues.push({
      field: 'blendId',
      severity: 'error',
      message: 'Obrigatório (1–80 chars: letras, números, "_" ou "-").',
    });
  }

  if (typeof obj.blendName !== 'string' || obj.blendName.trim().length < 1 || obj.blendName.trim().length > 120) {
    issues.push({
      field: 'blendName',
      severity: 'error',
      message: 'Obrigatório (1–120 caracteres).',
    });
  }

  const th = Number(obj.thresholdDays);
  if (!VALID_THRESHOLDS.includes(th as any)) {
    issues.push({
      field: 'thresholdDays',
      severity: 'error',
      message: 'Use 7, 14, 21 ou 30 dias.',
    });
  }

  const tins = Number(obj.suggestedTins);
  if (!Number.isInteger(tins) || tins < 1 || tins > 24) {
    issues.push({
      field: 'suggestedTins',
      severity: 'error',
      message: 'Inteiro entre 1 e 24 latas (250g).',
    });
  }

  if (!VALID_CADENCES.includes(obj.restockCadence)) {
    issues.push({
      field: 'restockCadence',
      severity: 'error',
      message: 'Use "critico", "semanal" ou "mensal".',
    });
  }

  if (typeof obj.seasonalMonth !== 'string' || !(MESES_SAZONALIDADE_PT as readonly string[]).includes(obj.seasonalMonth)) {
    issues.push({
      field: 'seasonalMonth',
      severity: 'error',
      message: 'Informe mês em português (ex.: "Maio", "Outubro").',
    });
  }

  const lead = Number(obj.seasonalLeadDays);
  if (!VALID_LEADS.includes(lead as any)) {
    issues.push({
      field: 'seasonalLeadDays',
      severity: 'error',
      message: 'Use 0, 7 ou 14 dias de antecedência.',
    });
  }

  if (!VALID_TOPICS.includes(obj.fcmTopic)) {
    issues.push({
      field: 'fcmTopic',
      severity: 'error',
      message: 'Use "seasonal_stock_restock" ou "new_blend_launches".',
    });
  }

  if (obj.establishmentName !== undefined && (typeof obj.establishmentName !== 'string' || obj.establishmentName.length > 150)) {
    issues.push({
      field: 'establishmentName',
      severity: 'warning',
      message: 'Máximo recomendado de 150 caracteres.',
    });
  }

  const hasErrors = issues.some((i) => i.severity === 'error');
  if (hasErrors) {
    return { parsed: null, parseError: null, issues };
  }

  return {
    parsed: {
      event: obj.event,
      blendId: obj.blendId.trim(),
      blendName: obj.blendName.trim(),
      thresholdDays: th as BlendThresholdDays,
      suggestedTins: tins,
      restockCadence: obj.restockCadence,
      seasonalMonth: obj.seasonalMonth as MesSazonalidadePt,
      seasonalLeadDays: lead as BlendLeadDays,
      fcmTopic: obj.fcmTopic,
      establishmentName: String(obj.establishmentName || 'Estabelecimento Parceiro').trim().slice(0, 150),
      force: obj.force !== false,
    },
    parseError: null,
    issues,
  };
}

function buildPresetJson(
  preset: 'critical_restock' | 'monthly_restock' | 'seasonal_launch',
  establishmentName: string
): SimulatedPayloadModel {
  if (preset === 'critical_restock') {
    return {
      event: 'blend_restock_alert',
      blendId: 'earl-grey',
      blendName: 'Cream Earl Grey',
      thresholdDays: 7,
      suggestedTins: 6,
      restockCadence: 'critico',
      seasonalMonth: 'Maio',
      seasonalLeadDays: 7,
      fcmTopic: 'seasonal_stock_restock',
      establishmentName,
      force: true,
    };
  }
  if (preset === 'seasonal_launch') {
    return {
      event: 'seasonal_alert_triggered',
      blendId: 'cherry-rose',
      blendName: 'Cherry Rose',
      thresholdDays: 14,
      suggestedTins: 4,
      restockCadence: 'mensal',
      seasonalMonth: 'Setembro',
      seasonalLeadDays: 14,
      fcmTopic: 'new_blend_launches',
      establishmentName,
      force: true,
    };
  }
  return {
    event: 'blend_restock_alert',
    blendId: 'doce-amendoa',
    blendName: 'Doce Amêndoa',
    thresholdDays: 21,
    suggestedTins: 8,
    restockCadence: 'mensal',
    seasonalMonth: 'Junho',
    seasonalLeadDays: 7,
    fcmTopic: 'seasonal_stock_restock',
    establishmentName,
    force: true,
  };
}

export default function WebhookPayloadSimulatorPanel({
  uid,
  emailVerified = false,
  isAdmin = false,
  establishmentName = 'Estabelecimento Parceiro',
  language = 'pt',
  compact = false,
  onOpenWebhooksTab,
  onStatusFeedback,
}: WebhookPayloadSimulatorPanelProps) {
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

  const [activePreset, setActivePreset] = useState<'critical_restock' | 'monthly_restock' | 'seasonal_launch' | 'custom'>('critical_restock');
  const [payloadText, setPayloadText] = useState(() =>
    JSON.stringify(buildPresetJson('critical_restock', establishmentName), null, 2)
  );
  const [previewSecret, setPreviewSecret] = useState('whsec_simulacao_local');
  const [signaturePreview, setSignaturePreview] = useState('sha256=calculando...');
  const [copiedKey, setCopiedKey] = useState<'json' | 'sig' | null>(null);

  const [webhooks, setWebhooks] = useState<SupplierWebhookRecord[]>([]);
  const [recentDeliveries, setRecentDeliveries] = useState<WebhookDeliveryRecord[]>([]);
  const [schedules, setSchedules] = useState<FirestoreScheduleOption[]>([]);
  const [rules, setRules] = useState<FirestoreRuleOption[]>([]);
  const [loadingContext, setLoadingContext] = useState(false);

  const [runningMode, setRunningMode] = useState<'dry_run' | 'live' | null>(null);
  const [lastResult, setLastResult] = useState<SimulationRunResult | null>(null);
  const [sessionRuns, setSessionRuns] = useState<SimulationRunResult[]>([]);
  const [retryingId, setRetryingId] = useState<string | null>(null);

  const validation = useMemo(() => validatePayloadJson(payloadText), [payloadText]);
  const errorCount = useMemo(
    () => validation.issues.filter((i) => i.severity === 'error').length,
    [validation.issues]
  );
  const lineCount = useMemo(() => payloadText.split('\n').length, [payloadText]);
  const byteSize = useMemo(() => {
    try {
      return new Blob([payloadText]).size;
    } catch {
      return payloadText.length;
    }
  }, [payloadText]);

  // Compute live HMAC-SHA256 preview whenever payload or preview secret changes
  useEffect(() => {
    let active = true;
    const ts = Math.floor(Date.now() / 1000).toString();
    computeHmacSha256Hex(previewSecret || 'whsec_simulacao_local', `${ts}.${payloadText}`).then(
      (hex) => {
        if (active && mountedRef.current) {
          setSignaturePreview(`sha256=${hex}`);
        }
      }
    );
    return () => {
      active = false;
    };
  }, [payloadText, previewSecret]);

  // Load webhooks + bounded Firestore schedules/rules once on mount or manual refresh
  const loadFirestoreContext = useCallback(async () => {
    if (!safeUid) return;
    setLoadingContext(true);
    const fb = getBridge()?.firebase;

    const apiPromise = fetchSupplierWebhooks();

    const readBounded = async (colName: string, maxDocs: number) => {
      if (!fb?.db || !fb?.collection || !fb?.query || !fb?.limit || !fb?.getDocs) return [];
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
        const items: Array<{ id: string; data: any }> = [];
        snap?.forEach?.((ds: any) => items.push({ id: ds.id, data: ds.data?.() || {} }));
        return items;
      } catch {
        return [];
      }
    };

    const [apiRes, schedDocs, ruleDocs] = await Promise.all([
      apiPromise,
      readBounded('auto_restock_schedules', 30),
      readBounded('blend_push_rules', 40),
    ]);

    if (!mountedRef.current) return;
    setLoadingContext(false);

    if (apiRes.ok) {
      setWebhooks(apiRes.webhooks);
      setRecentDeliveries(
        apiRes.deliveries.filter(
          (d) => d.event === 'blend_restock_alert' || d.event === 'seasonal_alert_triggered'
        )
      );
    }

    setSchedules(
      schedDocs.map(({ id, data }) => ({
        id: String(data.id || id),
        name: String(data.name || 'Agenda Mensal'),
        dayOfMonth: Number(data.dayOfMonth || 1),
        coverDays: Number(data.coverDays || 30),
        totalTins: Number(data.totalTins || 4),
        blendNames: Array.isArray(data.blendNames) ? data.blendNames.map(String) : ['Cream Earl Grey'],
        priority: String(data.priority || 'normal'),
      }))
    );

    setRules(
      ruleDocs.map(({ id, data }) => ({
        id: String(data.id || id),
        blendId: String(data.blendId || id),
        blendName: String(data.blendName || id),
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
      }))
    );
  }, [safeUid, isAdmin]);

  useEffect(() => {
    loadFirestoreContext();
  }, [loadFirestoreContext]);

  const applyPreset = (preset: 'critical_restock' | 'monthly_restock' | 'seasonal_launch') => {
    setActivePreset(preset);
    setPayloadText(JSON.stringify(buildPresetJson(preset, establishmentName), null, 2));
  };

  const applyScheduleToEditor = (schedId: string) => {
    const sched = schedules.find((s) => s.id === schedId);
    if (!sched) return;
    const primaryBlend = sched.blendNames[0] || 'Cream Earl Grey';
    const model: SimulatedPayloadModel = {
      event: 'blend_restock_alert',
      blendId: slugifyId(primaryBlend),
      blendName: primaryBlend.slice(0, 120),
      thresholdDays: sched.coverDays >= 60 ? 30 : sched.coverDays >= 45 ? 21 : 14,
      suggestedTins: Math.max(1, Math.min(24, Math.round(sched.totalTins || 4))),
      restockCadence: sched.priority === 'urgente' ? 'critico' : 'mensal',
      seasonalMonth: 'Maio',
      seasonalLeadDays: 7,
      fcmTopic: 'seasonal_stock_restock',
      establishmentName,
      force: true,
    };
    setActivePreset('custom');
    setPayloadText(JSON.stringify(model, null, 2));
    notify('success', `Agenda "${sched.name}" carregada no simulador.`);
  };

  const applyRuleToEditor = (ruleId: string) => {
    const rule = rules.find((r) => r.id === ruleId);
    if (!rule) return;
    const model: SimulatedPayloadModel = {
      event: 'blend_restock_alert',
      blendId: rule.blendId,
      blendName: rule.blendName,
      thresholdDays: rule.thresholdDays,
      suggestedTins: rule.suggestedTins,
      restockCadence: rule.restockCadence,
      seasonalMonth: rule.seasonalMonth,
      seasonalLeadDays: rule.seasonalLeadDays,
      fcmTopic: rule.fcmTopic,
      establishmentName,
      force: true,
    };
    setActivePreset('custom');
    setPayloadText(JSON.stringify(model, null, 2));
    notify('success', `Regra "${rule.blendName}" carregada do Firestore.`);
  };

  const handleFormatJson = () => {
    try {
      const obj = JSON.parse(payloadText);
      setPayloadText(JSON.stringify(obj, null, 2));
    } catch {
      notify('error', 'Corrija a sintaxe JSON antes de formatar.');
    }
  };

  const handleCopy = async (key: 'json' | 'sig', text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
      notify('success', key === 'json' ? 'JSON copiado.' : 'Assinatura copiada.');
    } catch {
      notify('error', 'Não foi possível copiar para a área de transferência.');
    }
  };

  const handleDownloadJson = () => {
    try {
      const blob = new Blob([payloadText], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `talcha-webhook-payload-${Date.now()}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {
      notify('error', 'Falha ao exportar JSON.');
    }
  };

  // Eligible webhooks matching current event
  const matchingActiveWebhooks = useMemo(() => {
    if (!validation.parsed) return [];
    return webhooks.filter(
      (w) => w.enabled && w.events.includes(validation.parsed!.event)
    );
  }, [webhooks, validation.parsed]);

  // Verify delivery persistence inside Firestore /webhook_deliveries
  const confirmDeliveryInFirestore = useCallback(async (deliveryId: string): Promise<{ confirmed: boolean; detail: string }> => {
    const fb = getBridge()?.firebase;
    if (!fb?.db || !fb?.doc || !fb?.getDoc || !emailVerified) {
      return {
        confirmed: false,
        detail: emailVerified
          ? 'SDK Firestore indisponível para leitura.'
          : 'E-mail não verificado: espelhamento no Firestore ignorado.',
      };
    }
    try {
      const safeId = String(deliveryId || '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
      if (!safeId) return { confirmed: false, detail: 'ID de entrega inválido.' };
      const snap = await fb.getDoc(fb.doc(fb.db, 'webhook_deliveries', safeId));
      if (snap && snap.exists?.()) {
        return {
          confirmed: true,
          detail: `Confirmado em /webhook_deliveries/${safeId}`,
        };
      }
      return {
        confirmed: false,
        detail: `Documento ${safeId} não encontrado em /webhook_deliveries.`,
      };
    } catch (err: any) {
      return {
        confirmed: false,
        detail: `Erro ao validar no Firestore: ${err?.code || err?.message || 'desconhecido'}`,
      };
    }
  }, [emailVerified]);

  const handleDryRun = useCallback(async () => {
    if (!validation.parsed) {
      notify('error', 'Corrija os erros de validação do JSON antes de simular.');
      return;
    }
    setRunningMode('dry_run');
    const t0 = performance.now();
    const tsIso = new Date().toISOString();
    const tsSec = Math.floor(Date.now() / 1000).toString();
    const hex = await computeHmacSha256Hex(
      previewSecret || 'whsec_simulacao_local',
      `${tsSec}.${JSON.stringify(validation.parsed)}`
    );
    const sigHeader = `sha256=${hex}`;
    const ms = Math.max(1, Math.round(performance.now() - t0));

    const result: SimulationRunResult = {
      mode: 'dry_run',
      timestampIso: tsIso,
      ok: true,
      event: validation.parsed.event,
      signatureHeader: sigHeader,
      headers: {
        'Content-Type': 'application/json',
        'X-Talcha-Event': validation.parsed.event,
        'X-Talcha-Timestamp': tsSec,
        'X-Talcha-Signature': `${sigHeader.slice(0, 26)}...`,
        'X-Talcha-Simulation': 'dry-run',
      },
      matchedWebhooks: matchingActiveWebhooks.length,
      deliveredCount: 0,
      failedCount: 0,
      latencyMs: ms,
      firestoreConfirmed: null,
      firestoreCheckDetail:
        matchingActiveWebhooks.length > 0
          ? `Dry-run válido: ${matchingActiveWebhooks.length} endpoint(s) ativo(s) receberiam este payload.`
          : 'Dry-run válido, porém nenhum webhook ativo está inscrito neste evento.',
      deliveries: [],
    };

    if (!mountedRef.current) return;
    setRunningMode(null);
    setLastResult(result);
    setSessionRuns((prev) => [result, ...prev].slice(0, 8));
    notify(
      'success',
      `Simulação JSON válida (${matchingActiveWebhooks.length} destino(s) compatível(eis)).`
    );
  }, [validation.parsed, previewSecret, matchingActiveWebhooks.length, notify]);

  const handleLiveDispatch = useCallback(async () => {
    if (!validation.parsed) {
      notify('error', 'Corrija os erros de validação do JSON antes de disparar.');
      return;
    }
    if (!safeUid) {
      notify('error', 'Faça login para disparar testes reais no servidor.');
      return;
    }

    setRunningMode('live');
    const t0 = performance.now();
    const tsIso = new Date().toISOString();
    const tsSec = Math.floor(Date.now() / 1000).toString();
    const hex = await computeHmacSha256Hex(
      previewSecret || 'whsec_simulacao_local',
      `${tsSec}.${JSON.stringify(validation.parsed)}`
    );
    const sigHeader = `sha256=${hex}`;

    const res = await dispatchBlendAlertWebhook(validation.parsed);
    const latencyMs = Math.round(performance.now() - t0);

    let firestoreConfirmed: boolean | null = null;
    let firestoreCheckDetail = 'Sem entrega criada (nenhum endpoint ativo para este evento).';

    if (res.deliveries.length > 0) {
      const check = await confirmDeliveryInFirestore(res.deliveries[0].id);
      firestoreConfirmed = check.confirmed;
      firestoreCheckDetail = check.detail;
    }

    const result: SimulationRunResult = {
      mode: 'live',
      timestampIso: tsIso,
      ok: res.deliveredCount > 0 || (res.ok && res.matchedCount > 0),
      event: validation.parsed.event,
      signatureHeader: sigHeader,
      headers: {
        'Content-Type': 'application/json',
        'X-Talcha-Event': validation.parsed.event,
        'X-Talcha-Timestamp': tsSec,
        'X-Talcha-Signature': `${sigHeader.slice(0, 26)}...`,
        'Authorization': 'Bearer <firebase-id-token>',
      },
      matchedWebhooks: res.matchedCount,
      deliveredCount: res.deliveredCount,
      failedCount: res.failedCount,
      latencyMs,
      firestoreConfirmed,
      firestoreCheckDetail,
      deliveries: res.deliveries,
      error: res.error,
    };

    if (!mountedRef.current) return;
    setRunningMode(null);
    setLastResult(result);
    setSessionRuns((prev) => [result, ...prev].slice(0, 8));
    loadFirestoreContext();

    if (res.deliveredCount > 0) {
      notify(
        'success',
        firestoreConfirmed
          ? `Disparo entregue (${res.deliveredCount}) e confirmado no Firestore.`
          : `Disparo entregue (${res.deliveredCount}) em ${latencyMs}ms.`
      );
    } else if (res.matchedCount === 0) {
      notify(
        'error',
        `Nenhum webhook ativo está inscrito em "${validation.parsed.event}".`
      );
    } else {
      notify('error', res.error || `${res.failedCount} entrega(s) falharam.`);
    }
  }, [validation.parsed, safeUid, previewSecret, confirmDeliveryInFirestore, loadFirestoreContext, notify]);

  const handleRetry = useCallback(
    async (deliveryId: string) => {
      setRetryingId(deliveryId);
      const res = await retrySupplierWebhookDelivery(deliveryId);
      if (!mountedRef.current) return;
      setRetryingId(null);
      loadFirestoreContext();
      notify(
        res.ok ? 'success' : 'error',
        res.ok ? 'Reenvio entregue com sucesso.' : res.error || 'Reenvio falhou.'
      );
    },
    [loadFirestoreContext, notify]
  );

  return (
    <section
      id="webhook-payload-simulator-panel"
      className="rounded-3xl border border-[#e3d6c5] bg-[#fffdf9] shadow-sm overflow-hidden"
    >
      {/* Header */}
      <div className="bg-gradient-to-r from-[#241617] via-[#3b2325] to-[#241617] px-5 py-5 sm:px-7 sm:py-6 text-[#faf6f0]">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 border border-[#c9a86a]/40 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#ebd5a7]">
              <FlaskConical className="w-3.5 h-3.5 text-[#c9a86a]" />
              {localize(
                'Laboratório de Payload JSON · Firestore',
                'JSON Payload Simulator · Firestore',
                'Simulador JSON · Firestore'
              )}
            </div>
            <h3 className="font-serif text-xl sm:text-2xl font-medium tracking-tight text-white">
              {localize(
                'Simulador de Carga Útil (JSON) para Webhooks de Reposição',
                'JSON Payload Simulator for Auto-Restock Webhooks',
                'Simulador de Carga Útil JSON para Webhooks'
              )}
            </h3>
            <p className="text-xs sm:text-sm text-[#e7ddd0]/80 max-w-2xl">
              {localize(
                'Edite o JSON, valide contra o contrato real do Firestore, pré-visualize a assinatura HMAC-SHA256 e teste em modo dry-run ou com disparo real confirmado em /webhook_deliveries.',
                'Edit JSON payloads, validate against the Firestore contract, preview HMAC-SHA256 signatures, and run dry-run or live dispatches verified in /webhook_deliveries.',
                'Edite JSON, valide contra Firestore, previsualice la firma HMAC-SHA256 y ejecute pruebas en modo simulación o reales.'
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={loadingContext}
              onClick={loadFirestoreContext}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 hover:bg-white/15 px-3 py-2 text-xs font-semibold text-[#faf6f0] transition disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingContext ? 'animate-spin' : ''}`} />
              {localize('Recarregar dados', 'Reload data', 'Recargar')}
            </button>
            {compact && onOpenWebhooksTab && (
              <button
                type="button"
                onClick={onOpenWebhooksTab}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#c9a86a] hover:bg-[#d5b77e] px-3.5 py-2 text-xs font-semibold text-[#211415] transition shadow-sm"
              >
                <Code2 className="w-3.5 h-3.5" />
                {localize('Abrir simulador completo', 'Open full simulator', 'Abrir simulador')}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Compact preview mode (used in Pedidos tab) */}
      {compact ? (
        <div className="p-5 sm:px-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3 text-xs text-[#3b2526]">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-1 font-semibold text-emerald-800">
              <CheckCircle2 className="w-3.5 h-3.5" />
              {matchingActiveWebhooks.length} {localize('endpoint(s) compatível(eis)', 'matching endpoint(s)', 'endpoint(s) compatible(s)')}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#faf6f0] border border-[#e3d6c5] px-2.5 py-1 font-medium text-[#5c4041]">
              <Database className="w-3.5 h-3.5 text-[#9a763a]" />
              {schedules.length} {localize('agenda(s)', 'schedule(s)', 'agenda(s)')} · {rules.length} {localize('regra(s)', 'rule(s)', 'regla(s)')}
            </span>
          </div>
          {onOpenWebhooksTab && (
            <button
              type="button"
              onClick={onOpenWebhooksTab}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#2f1c1d] hover:bg-[#492c2d] px-4 py-2 text-xs font-semibold text-[#f5e7cb] transition"
            >
              <Play className="w-3.5 h-3.5" />
              {localize('Testar payload JSON', 'Test JSON payload', 'Probar JSON')}
            </button>
          )}
        </div>
      ) : (
        <div className="p-5 sm:p-7 space-y-5">
          {/* Row 1: Preset buttons + load real Firestore schedule/rule */}
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                {
                  id: 'critical_restock' as const,
                  label: localize('Estoque Crítico (7d)', 'Critical Stock (7d)', 'Stock Crítico (7d)'),
                },
                {
                  id: 'monthly_restock' as const,
                  label: localize('Reposição Mensal', 'Monthly Restock', 'Reposición Mensual'),
                },
                {
                  id: 'seasonal_launch' as const,
                  label: localize('Alerta Sazonal (14d)', 'Seasonal Alert (14d)', 'Alerta Estacional (14d)'),
                },
              ].map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => applyPreset(p.id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-[11px] font-semibold border transition ${
                    activePreset === p.id
                      ? 'bg-[#2f1c1d] text-[#f5e7cb] border-[#2f1c1d]'
                      : 'bg-[#faf6f0] text-[#4f3a3b] border-[#dfd2c0] hover:bg-[#f2e8da]'
                  }`}
                >
                  <Sparkles className="w-3 h-3 text-[#c9a86a]" />
                  {p.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {schedules.length > 0 && (
                <select
                  defaultValue=""
                  onChange={(e) => {
                    if (e.target.value) applyScheduleToEditor(e.target.value);
                    e.target.value = '';
                  }}
                  className="rounded-xl border border-[#dfd2c0] bg-white px-2.5 py-1.5 text-[11px] font-medium text-[#2f1c1d]"
                >
                  <option value="">
                    {localize('Carregar agenda do Firestore...', 'Load Firestore schedule...', 'Cargar agenda...')}
                  </option>
                  {schedules.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.totalTins} latas)
                    </option>
                  ))}
                </select>
              )}

              {rules.length > 0 && (
                <select
                  defaultValue=""
                  onChange={(e) => {
                    if (e.target.value) applyRuleToEditor(e.target.value);
                    e.target.value = '';
                  }}
                  className="rounded-xl border border-[#dfd2c0] bg-white px-2.5 py-1.5 text-[11px] font-medium text-[#2f1c1d]"
                >
                  <option value="">
                    {localize('Carregar regra de blend...', 'Load blend rule...', 'Cargar regla...')}
                  </option>
                  {rules.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.blendName} ({r.suggestedTins} latas)
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          {/* Row 2: Editor (Left) + Validator & Execution Result (Right) */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            {/* JSON Editor Column */}
            <div className="xl:col-span-7 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#2f1c1d]">
                  <Braces className="w-4 h-4 text-[#9a763a]" />
                  <span>{localize('Payload JSON Editável', 'Editable JSON Payload', 'JSON Editable')}</span>
                  <span className="font-mono text-[10px] font-normal text-stone-500">
                    {lineCount}L · {byteSize}B
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleFormatJson}
                    className="rounded-lg border border-[#dfd2c0] bg-[#faf6f0] hover:bg-[#efe5d7] px-2 py-1 text-[10px] font-semibold text-[#2f1c1d] transition"
                  >
                    {localize('Formatar', 'Format', 'Formatear')}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopy('json', payloadText)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#dfd2c0] bg-[#faf6f0] hover:bg-[#efe5d7] px-2 py-1 text-[10px] font-semibold text-[#2f1c1d] transition"
                  >
                    {copiedKey === 'json' ? <Check className="w-3 h-3 text-emerald-700" /> : <Copy className="w-3 h-3" />}
                    {localize('Copiar', 'Copy', 'Copiar')}
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadJson}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#dfd2c0] bg-[#faf6f0] hover:bg-[#efe5d7] px-2 py-1 text-[10px] font-semibold text-[#2f1c1d] transition"
                  >
                    <Download className="w-3 h-3" />
                    .json
                  </button>
                </div>
              </div>

              <textarea
                aria-label="Payload JSON do webhook"
                spellCheck={false}
                value={payloadText}
                onChange={(e) => {
                  setPayloadText(e.target.value);
                  setActivePreset('custom');
                }}
                rows={14}
                className={`w-full rounded-2xl p-4 font-mono text-xs leading-relaxed bg-[#1d1213] text-[#f5e7cb] border focus:outline-none focus:ring-2 transition resize-y ${
                  errorCount > 0
                    ? 'border-rose-400 focus:ring-rose-400/40'
                    : 'border-[#442d2f] focus:ring-[#c9a86a]/45'
                }`}
              />

              {/* Signature Preview Strip */}
              <div className="rounded-xl border border-[#e5d9c8] bg-[#faf6f0] px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                    <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#4f3a3b]">
                      X-Talcha-Signature (HMAC-SHA256 Preview)
                    </span>
                  </div>
                  <p className="font-mono text-[10px] text-stone-600 truncate">
                    {signaturePreview}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <input
                    type="text"
                    value={previewSecret}
                    onChange={(e) => setPreviewSecret(e.target.value)}
                    placeholder="whsec_teste"
                    aria-label="Segredo de pré-visualização HMAC"
                    className="w-36 rounded-lg border border-[#dfd2c0] bg-white px-2 py-1 text-[10px] font-mono text-[#2f1c1d]"
                  />
                  <button
                    type="button"
                    onClick={() => handleCopy('sig', signaturePreview)}
                    className="rounded-lg border border-[#dfd2c0] bg-white hover:bg-[#efe5d7] p-1.5 text-[#2f1c1d]"
                    title="Copiar assinatura"
                  >
                    {copiedKey === 'sig' ? <Check className="w-3 h-3 text-emerald-700" /> : <Copy className="w-3 h-3" />}
                  </button>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={errorCount > 0 || Boolean(runningMode)}
                  onClick={handleDryRun}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#2f1c1d] bg-white hover:bg-[#f7f0e6] px-4 py-2.5 text-xs font-semibold text-[#2f1c1d] transition disabled:opacity-45"
                >
                  <FlaskConical className="w-3.5 h-3.5 text-[#9a763a]" />
                  {runningMode === 'dry_run'
                    ? localize('Validando...', 'Validating...', 'Validando...')
                    : localize('Simular (Dry-Run)', 'Simulate (Dry-Run)', 'Simular')}
                </button>
                <button
                  type="button"
                  disabled={errorCount > 0 || Boolean(runningMode) || !safeUid}
                  onClick={handleLiveDispatch}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#2f1c1d] hover:bg-[#492c2d] px-4 py-2.5 text-xs font-semibold text-[#f5e7cb] transition shadow-sm disabled:opacity-45"
                >
                  <Send className="w-3.5 h-3.5 text-[#c9a86a]" />
                  {runningMode === 'live'
                    ? localize('Disparando & verificando...', 'Dispatching...', 'Disparando...')
                    : localize('Disparar Real & Confirmar no Firestore', 'Live Dispatch & Verify Firestore', 'Disparo Real y Verificar')}
                </button>
              </div>
            </div>

            {/* Validator & Result Column */}
            <div className="xl:col-span-5 space-y-4">
              {/* Schema Validation Status */}
              <div
                className={`rounded-2xl border p-4 space-y-2.5 ${
                  errorCount === 0
                    ? 'border-emerald-200 bg-emerald-50/60'
                    : 'border-rose-200 bg-rose-50/60'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#2f1c1d] inline-flex items-center gap-1.5">
                    {errorCount === 0 ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                    ) : (
                      <XCircle className="w-4 h-4 text-rose-700" />
                    )}
                    {errorCount === 0
                      ? localize('Contrato JSON válido', 'Valid JSON contract', 'Contrato JSON válido')
                      : localize(`${errorCount} erro(s) de validação`, `${errorCount} validation error(s)`, `${errorCount} error(es)`)}
                  </span>
                  {errorCount === 0 && (
                    <span className="text-[10px] font-semibold text-emerald-800">
                      {matchingActiveWebhooks.length} {localize('destino(s) ativo(s)', 'active target(s)', 'destino(s)')}
                    </span>
                  )}
                </div>

                {validation.parseError && (
                  <p className="text-[11px] font-mono text-rose-800">{validation.parseError}</p>
                )}

                {validation.issues.length > 0 ? (
                  <ul className="space-y-1.5">
                    {validation.issues.map((iss, idx) => (
                      <li
                        key={`${iss.field}_${idx}`}
                        className={`text-[11px] flex items-start gap-1.5 ${
                          iss.severity === 'error' ? 'text-rose-800' : 'text-amber-800'
                        }`}
                      >
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                        <span>
                          <strong className="font-mono">{iss.field}:</strong> {iss.message}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-[11px] text-emerald-900/80">
                    {localize(
                      'Todos os campos atendem às validações da API e das regras de /webhook_deliveries e /blend_push_rules.',
                      'All fields match the API and Firestore rules schema.',
                      'Todos los campos cumplen el esquema de Firestore.'
                    )}
                  </p>
                )}
              </div>

              {/* Last Run Inspector */}
              <div className="rounded-2xl border border-[#e5d9c8] bg-[#faf6f0]/60 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="font-serif text-sm font-semibold text-[#2f1c1d]">
                    {localize('Resultado da Última Execução', 'Latest Run Inspector', 'Último Resultado')}
                  </h4>
                  {lastResult && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        lastResult.mode === 'dry_run'
                          ? 'bg-amber-100 text-amber-800'
                          : lastResult.ok
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      {lastResult.mode === 'dry_run' ? 'DRY-RUN' : lastResult.ok ? 'OK' : 'FALHA'}
                    </span>
                  )}
                </div>

                {!lastResult ? (
                  <p className="text-xs text-stone-500 py-4 text-center">
                    {localize(
                      'Execute uma simulação (Dry-Run) ou um disparo real para inspecionar headers, latência e confirmação no Firestore.',
                      'Run a dry-run simulation or live dispatch to inspect headers, latency, and Firestore confirmation.',
                      'Ejecute una simulación o disparo real para ver el resultado.'
                    )}
                  </p>
                ) : (
                  <div className="space-y-2.5 text-[11px]">
                    <div className="grid grid-cols-3 gap-2">
                      <div className="rounded-xl bg-white border border-[#ebe1d3] p-2 text-center">
                        <p className="text-[9px] uppercase text-stone-400 font-semibold">Destinos</p>
                        <p className="font-serif text-sm font-semibold text-[#2f1c1d]">
                          {lastResult.matchedWebhooks}
                        </p>
                      </div>
                      <div className="rounded-xl bg-white border border-[#ebe1d3] p-2 text-center">
                        <p className="text-[9px] uppercase text-stone-400 font-semibold">Entregues</p>
                        <p className="font-serif text-sm font-semibold text-emerald-700">
                          {lastResult.deliveredCount}
                        </p>
                      </div>
                      <div className="rounded-xl bg-white border border-[#ebe1d3] p-2 text-center">
                        <p className="text-[9px] uppercase text-stone-400 font-semibold">Latência</p>
                        <p className="font-serif text-sm font-semibold text-[#2f1c1d]">
                          {lastResult.latencyMs}ms
                        </p>
                      </div>
                    </div>

                    <div
                      className={`rounded-xl border px-3 py-2 flex items-center gap-2 ${
                        lastResult.firestoreConfirmed === true
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                          : lastResult.firestoreConfirmed === false
                            ? 'border-amber-200 bg-amber-50 text-amber-900'
                            : 'border-[#e5d9c8] bg-white text-stone-600'
                      }`}
                    >
                      <Database className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{lastResult.firestoreCheckDetail}</span>
                    </div>

                    <div className="rounded-xl bg-[#231617] text-[#e8dcc8] p-3 font-mono text-[10px] space-y-0.5 overflow-x-auto">
                      {Object.entries(lastResult.headers).map(([k, v]) => (
                        <div key={k}>
                          <span className="text-[#c9a86a]">{k}:</span> {v}
                        </div>
                      ))}
                    </div>

                    {lastResult.error && (
                      <p className="text-[11px] text-rose-700 font-medium">{lastResult.error}</p>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Row 3: Recent deliveries from Firestore / API + Session runs */}
          {(recentDeliveries.length > 0 || sessionRuns.length > 0) && (
            <div className="space-y-2.5 pt-2 border-t border-[#eee4d6]">
              <div className="flex items-center justify-between">
                <h4 className="font-serif text-sm font-semibold text-[#2f1c1d]">
                  {localize('Histórico de Testes & Entregas de Reposição', 'Recent Test Runs & Deliveries', 'Historial de Pruebas')}
                </h4>
                <span className="text-[11px] text-stone-500">
                  {recentDeliveries.length} {localize('entrega(s) registrada(s)', 'delivery(ies)', 'entrega(s)')}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {recentDeliveries.slice(0, 6).map((d) => (
                  <div
                    key={d.id}
                    className="rounded-xl border border-[#ebe1d3] bg-white px-3.5 py-2.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-xs font-semibold text-[#2f1c1d] truncate">
                        {d.supplierName} · <span className="font-mono text-[10px] text-[#7c5c26]">{d.event}</span>
                      </p>
                      <p className="text-[10px] text-stone-500">
                        HTTP {d.httpStatus || 0} · {d.latencyMs || 0}ms · {formatShortTime(d.createdAt)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          d.status === 'delivered'
                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                            : d.status === 'failed'
                              ? 'bg-rose-50 text-rose-800 border border-rose-200'
                              : 'bg-amber-50 text-amber-800 border border-amber-200'
                        }`}
                      >
                        {d.status === 'delivered' ? 'OK' : d.status === 'failed' ? 'Falhou' : 'Pulado'}
                      </span>
                      {d.status === 'failed' && (
                        <button
                          type="button"
                          disabled={retryingId === d.id}
                          onClick={() => handleRetry(d.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 px-2 py-1 text-[10px] font-semibold text-rose-800"
                        >
                          <RotateCcw className="w-3 h-3" />
                          {localize('Reenviar', 'Retry', 'Reintentar')}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
