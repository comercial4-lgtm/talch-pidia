/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Link2,
  PackageCheck,
  Plus,
  Power,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Unlink2,
  Webhook,
  Zap,
} from 'lucide-react';
import {
  createOrUpdateSupplierWebhook,
  fetchSupplierWebhooks,
  patchSupplierWebhook,
  retrySupplierWebhookDelivery,
  sendTestSupplierWebhook,
  type SupplierWebhookEvent,
  type SupplierWebhookRecord,
  type WebhookDeliveryRecord,
} from '../services/supplierWebhooksService';
import {
  dispatchBlendAlertWebhook,
  saveBlendPushRule,
  subscribeBlendPushRules,
  type BlendFcmTopic,
  type BlendLeadDays,
  type BlendPushRuleDoc,
  type BlendRestockCadence,
  type BlendThresholdDays,
  type BlendWebhookStatus,
} from '../services/blendPushRulesService';
import {
  MESES_SAZONALIDADE_PT,
  resolveBlendSeasonalityMonth,
  type MesSazonalidadePt,
} from '../services/lembretesPushService';

export interface SeasonalRestockWebhookPanelProps {
  uid?: string | null;
  emailVerified?: boolean;
  isAdmin?: boolean;
  cartas?: any[];
  catalogProducts?: Array<{ id?: string; name?: string; [k: string]: any }>;
  resolveCartaBlends?: (carta: any) => { tpl?: any; items: any[] };
  establishmentName?: string;
  language?: 'pt' | 'en' | 'es';
  compact?: boolean;
  onOpenWebhooksTab?: () => void;
  onStatusFeedback?: (type: 'success' | 'error', message: string) => void;
}

type PanelView = 'rules' | 'webhooks' | 'simulator';
type RuleFilter = 'all' | 'selected' | 'linked' | 'restock' | 'seasonal';

interface ResolvedBlendOption {
  blendId: string;
  blendName: string;
  categoryLabel: string;
  isSelectedInCarta: boolean;
  cartaNames: string[];
  defaultMonth: MesSazonalidadePt;
  defaultTopic: BlendFcmTopic;
}

const THRESHOLD_OPTIONS: BlendThresholdDays[] = [7, 14, 21, 30];
const LEAD_OPTIONS: BlendLeadDays[] = [0, 7, 14];
const CADENCE_OPTIONS: Array<{ id: BlendRestockCadence; pt: string; en: string; es: string }> = [
  { id: 'critico', pt: 'Crítico', en: 'Critical', es: 'Crítico' },
  { id: 'semanal', pt: 'Semanal', en: 'Weekly', es: 'Semanal' },
  { id: 'mensal', pt: 'Mensal', en: 'Monthly', es: 'Mensal' },
];

const FALLBACK_BLENDS: Array<{ id: string; name: string; categoryLabel: string }> = [
  { id: 'earl-grey', name: 'Cream Earl Grey', categoryLabel: 'Chá Preto · Carnes & Brunch' },
  { id: 'cherry-rose', name: 'Cherry Rose', categoryLabel: 'Chá Verde · Pescados & Primavera' },
  { id: 'doce-amendoa', name: 'Doce Amêndoa', categoryLabel: 'Infusão · Sobremesas & Inverno' },
  { id: 'gengibre-fresh', name: 'Gengibre Fresh', categoryLabel: 'Infusão Digestiva · Verão' },
  { id: 'calmaria', name: 'Calmaria', categoryLabel: 'Infusão Sem Cafeína · Ritual Noturno' },
  { id: 'vermelho-intenso', name: 'Vermelho Intenso', categoryLabel: 'Frutas Vermelhas · Iced Tea' },
];

function slugifyBlendId(raw: unknown): string {
  return String(raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

function normalizeSearch(raw: unknown): string {
  return String(raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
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
    });
  } catch {
    return '—';
  }
}

function buildDefaultRule(
  blend: ResolvedBlendOption,
  uid: string
): BlendPushRuleDoc {
  return {
    id: `${uid}_${blend.blendId}`.slice(0, 128),
    uid,
    ownerId: uid,
    blendId: blend.blendId,
    blendName: blend.blendName,
    autoRestockEnabled: blend.isSelectedInCarta,
    thresholdDays: 14,
    suggestedTins: blend.isSelectedInCarta ? 4 : 2,
    restockCadence: 'critico',
    seasonalAlertEnabled: true,
    seasonalMonth: blend.defaultMonth,
    seasonalLeadDays: 7,
    fcmTopic: blend.defaultTopic,
    webhookAlertEnabled: blend.isSelectedInCarta,
    updatedAt: new Date().toISOString(),
  };
}

export default function SeasonalRestockWebhookPanel({
  uid,
  emailVerified = false,
  isAdmin = false,
  cartas = [],
  catalogProducts = [],
  resolveCartaBlends,
  establishmentName = 'Estabelecimento Parceiro',
  language = 'pt',
  compact = false,
  onOpenWebhooksTab,
  onStatusFeedback,
}: SeasonalRestockWebhookPanelProps) {
  const localize = useCallback(
    (pt: string, en: string, es: string) =>
      language === 'en' ? en : language === 'es' ? es : pt,
    [language]
  );

  const [view, setView] = useState<PanelView>('rules');
  const [search, setSearch] = useState('');
  const [ruleFilter, setRuleFilter] = useState<RuleFilter>('all');

  // Firestore blend rules state
  const [rulesByBlend, setRulesByBlend] = useState<Record<string, BlendPushRuleDoc>>({});
  const [rulesCloudSynced, setRulesCloudSynced] = useState(false);
  const [savingBlendId, setSavingBlendId] = useState<string | null>(null);
  const [dispatchingKey, setDispatchingKey] = useState<string | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);

  // Supplier webhooks state
  const [webhooks, setWebhooks] = useState<SupplierWebhookRecord[]>([]);
  const [deliveries, setDeliveries] = useState<WebhookDeliveryRecord[]>([]);
  const [loadingWebhooks, setLoadingWebhooks] = useState(false);
  const [webhooksError, setWebhooksError] = useState<string | null>(null);
  const [patchingWebhookId, setPatchingWebhookId] = useState<string | null>(null);
  const [pingingWebhookId, setPingingWebhookId] = useState<string | null>(null);
  const [retryingDeliveryId, setRetryingDeliveryId] = useState<string | null>(null);

  // Bounded Firestore summary for /auto_restock_schedules
  const [autoSchedulesCount, setAutoSchedulesCount] = useState<number>(0);
  const [autoSchedulesActiveCount, setAutoSchedulesActiveCount] = useState<number>(0);
  const [autoSchedulesTins, setAutoSchedulesTins] = useState<number>(0);
  const [schedulesSynced, setSchedulesSynced] = useState<boolean>(false);

  // Quick-add webhook inline form (when user wants to link a new endpoint immediately)
  const [showQuickForm, setShowQuickForm] = useState(false);
  const [quickSupplierName, setQuickSupplierName] = useState('');
  const [quickEndpointUrl, setQuickEndpointUrl] = useState('');
  const [quickSaving, setQuickSaving] = useState(false);

  // Simulator / Payload preview state
  const [simBlendId, setSimBlendId] = useState<string>('');
  const [simEvent, setSimEvent] = useState<'blend_restock_alert' | 'seasonal_alert_triggered'>(
    'blend_restock_alert'
  );
  const [copiedPayload, setCopiedPayload] = useState(false);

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

  // 1. Resolve available blends from user's saved cartas + catalog fallback
  const blendOptions = useMemo<ResolvedBlendOption[]>(() => {
    const map = new Map<string, ResolvedBlendOption>();

    const registerBlend = (
      rawId: unknown,
      rawName: unknown,
      catLabel: string,
      cartaName?: string,
      meta?: any
    ) => {
      const name = String(rawName || rawId || '').trim().slice(0, 120);
      const blendId = slugifyBlendId(rawId || name);
      if (!blendId || !name) return;

      const existing = map.get(blendId);
      if (existing) {
        if (cartaName) {
          existing.isSelectedInCarta = true;
          if (!existing.cartaNames.includes(cartaName)) {
            existing.cartaNames.push(cartaName);
          }
        }
        return;
      }

      const seasonInfo = resolveBlendSeasonalityMonth({
        id: blendId,
        name,
        category: String(meta?.category || catLabel || ''),
        benefits: Array.isArray(meta?.benefits) ? meta.benefits : undefined,
        factHighlights: Array.isArray(meta?.factHighlights) ? meta.factHighlights : undefined,
        profileHeadline: typeof meta?.profileHeadline === 'string' ? meta.profileHeadline : undefined,
        keyIngredient: typeof meta?.keyIngredient === 'string' ? meta.keyIngredient : undefined,
      });

      map.set(blendId, {
        blendId,
        blendName: name,
        categoryLabel: catLabel || 'Blend B2B Talchá',
        isSelectedInCarta: Boolean(cartaName),
        cartaNames: cartaName ? [cartaName] : [],
        defaultMonth: seasonInfo.mesSazonalidade,
        defaultTopic: seasonInfo.fcmTopic,
      });
    };

    // First from user's cartas
    if (Array.isArray(cartas)) {
      for (const carta of cartas) {
        const cartaLabel = String(carta?.nome || carta?.name || 'Carta B2B').trim();
        let items: any[] = [];
        if (typeof resolveCartaBlends === 'function') {
          try {
            items = resolveCartaBlends(carta)?.items || [];
          } catch {
            items = [];
          }
        } else if (Array.isArray(carta?.blends)) {
          items = carta.blends.map((b: any) => (typeof b === 'string' ? { id: b, name: b } : b));
        }
        for (const item of items) {
          const bName = item?.name || item?.title || item?.label || item?.id;
          const bId = item?.id || bName;
          const cat = item?.category || item?.tipo || item?.line || 'Carta Selecionada';
          registerBlend(bId, bName, String(cat), cartaLabel, item);
        }
      }
    }

    // Then catalog products
    if (Array.isArray(catalogProducts)) {
      for (const p of catalogProducts) {
        if (!p?.id && !p?.name) continue;
        registerBlend(
          p.id || p.name,
          p.name || p.id,
          String(p.category || p.tipo || 'Catálogo Talchá'),
          undefined,
          p
        );
      }
    }

    // Finally curated fallbacks if nothing loaded yet
    if (map.size === 0) {
      for (const fb of FALLBACK_BLENDS) {
        registerBlend(fb.id, fb.name, fb.categoryLabel, 'Carta Sugerida');
      }
    }

    return Array.from(map.values()).sort((a, b) => {
      if (a.isSelectedInCarta !== b.isSelectedInCarta) {
        return a.isSelectedInCarta ? -1 : 1;
      }
      return a.blendName.localeCompare(b.blendName, 'pt-BR');
    });
  }, [cartas, catalogProducts, resolveCartaBlends]);

  useEffect(() => {
    if (!simBlendId && blendOptions.length > 0) {
      setSimBlendId(blendOptions[0].blendId);
    }
  }, [blendOptions, simBlendId]);

  // 2. Live Firestore subscription for per-blend push & webhook rules
  useEffect(() => {
    const unsub = subscribeBlendPushRules({
      uid,
      isAdmin,
      onUpdate: (nextMap, syncedFromCloud) => {
        if (!mountedRef.current) return;
        setRulesByBlend(nextMap);
        if (syncedFromCloud) setRulesCloudSynced(true);
      },
    });
    return () => {
      try {
        unsub();
      } catch {}
    };
  }, [uid, isAdmin]);

  const safeUid = String(uid || 'guest').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128) || 'guest';

  // 2b. Bounded one-time Firestore read for /auto_restock_schedules (quota-safe: getDocs + limit)
  const loadAutoRestockSchedules = useCallback(async () => {
    if (!uid) {
      setAutoSchedulesCount(0);
      setAutoSchedulesActiveCount(0);
      setAutoSchedulesTins(0);
      setSchedulesSynced(false);
      return;
    }
    const fb = (globalThis as any).__TALCHA_DASHBOARD_BRIDGE__?.firebase;
    if (!fb?.db || !fb?.collection || !fb?.query || !fb?.limit || !fb?.getDocs) {
      return;
    }
    try {
      const colRef = fb.collection(fb.db, 'auto_restock_schedules');
      const q = isAdmin
        ? fb.query(colRef, fb.limit(25))
        : fb.where
          ? fb.query(
              colRef,
              fb.where('ownerId', '==', safeUid),
              fb.where('uid', '==', safeUid),
              fb.limit(25)
            )
          : fb.query(colRef, fb.limit(25));
      const snap = await fb.getDocs(q);
      if (!mountedRef.current) return;
      let total = 0;
      let active = 0;
      let tins = 0;
      snap?.forEach?.((docSnap: any) => {
        total += 1;
        const d = docSnap.data?.() || {};
        const isActive = d.active !== false && d.enabled !== false && d.status !== 'paused';
        if (isActive) {
          active += 1;
          const qty = Number(d.monthlyTins ?? d.suggestedTins ?? d.quantityTins ?? d.tins ?? 0);
          if (Number.isFinite(qty) && qty > 0) tins += qty;
        }
      });
      setAutoSchedulesCount(total);
      setAutoSchedulesActiveCount(active);
      setAutoSchedulesTins(Math.round(tins));
      setSchedulesSynced(true);
    } catch {
      if (mountedRef.current) setSchedulesSynced(false);
    }
  }, [uid, isAdmin, safeUid]);

  // 3. Load supplier webhooks, delivery logs, and auto-restock schedules
  const refreshWebhooks = useCallback(async () => {
    if (!uid) {
      setWebhooks([]);
      setDeliveries([]);
      setWebhooksError(null);
      setAutoSchedulesCount(0);
      setAutoSchedulesActiveCount(0);
      setAutoSchedulesTins(0);
      setSchedulesSynced(false);
      return;
    }
    setLoadingWebhooks(true);
    setWebhooksError(null);
    const [res] = await Promise.all([
      fetchSupplierWebhooks(),
      loadAutoRestockSchedules(),
    ]);
    if (!mountedRef.current) return;
    setLoadingWebhooks(false);
    if (!res.ok) {
      setWebhooksError(res.error || localize('Erro ao carregar webhooks.', 'Failed to load webhooks.', 'Error al cargar webhooks.'));
      return;
    }
    setWebhooks(res.webhooks);
    setDeliveries(res.deliveries);
  }, [uid, localize, loadAutoRestockSchedules]);

  useEffect(() => {
    refreshWebhooks();
  }, [refreshWebhooks]);

  useEffect(() => {
    const onDispatched = () => {
      refreshWebhooks();
    };
    window.addEventListener('talcha_webhook_dispatched', onDispatched);
    return () => window.removeEventListener('talcha_webhook_dispatched', onDispatched);
  }, [refreshWebhooks]);

  const getRuleForBlend = useCallback(
    (blend: ResolvedBlendOption): BlendPushRuleDoc => {
      return rulesByBlend[blend.blendId] || buildDefaultRule(blend, safeUid);
    },
    [rulesByBlend, safeUid]
  );

  // Derived KPI metrics
  const metrics = useMemo(() => {
    const activeWebhooks = webhooks.filter((w) => w.enabled);
    const restockBoundWebhooks = activeWebhooks.filter((w) =>
      w.events.includes('blend_restock_alert')
    );
    const seasonalBoundWebhooks = activeWebhooks.filter((w) =>
      w.events.includes('seasonal_alert_triggered')
    );

    let restockLinkedRules = 0;
    let seasonalLinkedRules = 0;
    let totalLinkedRules = 0;
    for (const blend of blendOptions) {
      const r = getRuleForBlend(blend);
      if (r.webhookAlertEnabled) {
        totalLinkedRules += 1;
        if (r.autoRestockEnabled) restockLinkedRules += 1;
        if (r.seasonalAlertEnabled) seasonalLinkedRules += 1;
      }
    }

    const relevantDeliveries = deliveries.filter(
      (d) =>
        d.event === 'blend_restock_alert' ||
        d.event === 'seasonal_alert_triggered' ||
        d.event === 'test_ping'
    );
    const deliveredCount = relevantDeliveries.filter((d) => d.status === 'delivered').length;
    const failedCount = relevantDeliveries.filter((d) => d.status === 'failed').length;

    return {
      activeWebhooksCount: activeWebhooks.length,
      restockBoundCount: restockBoundWebhooks.length,
      seasonalBoundCount: seasonalBoundWebhooks.length,
      restockLinkedRules,
      seasonalLinkedRules,
      totalLinkedRules,
      relevantDeliveries,
      deliveredCount,
      failedCount,
    };
  }, [webhooks, deliveries, blendOptions, getRuleForBlend]);

  // Filtered blend list
  const filteredBlends = useMemo(() => {
    const q = normalizeSearch(search);
    const rows = blendOptions.filter((b) => {
      const r = getRuleForBlend(b);
      if (ruleFilter === 'selected' && !b.isSelectedInCarta) return false;
      if (ruleFilter === 'linked' && !r.webhookAlertEnabled) return false;
      if (ruleFilter === 'restock' && !r.autoRestockEnabled) return false;
      if (ruleFilter === 'seasonal' && !r.seasonalAlertEnabled) return false;
      if (q) {
        const hay = normalizeSearch(`${b.blendName} ${b.categoryLabel} ${b.cartaNames.join(' ')}`);
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    return compact ? rows.slice(0, 4) : rows;
  }, [blendOptions, getRuleForBlend, ruleFilter, search, compact]);

  // Persist a single blend rule change immediately to Firestore + local cache
  const updateBlendRule = useCallback(
    async (blend: ResolvedBlendOption, patch: Partial<BlendPushRuleDoc>) => {
      const current = getRuleForBlend(blend);
      const next: BlendPushRuleDoc = {
        ...current,
        ...patch,
        blendId: blend.blendId,
        blendName: blend.blendName,
        updatedAt: new Date().toISOString(),
      };
      setRulesByBlend((prev) => ({ ...prev, [blend.blendId]: next }));
      setSavingBlendId(blend.blendId);

      const { savedToCloud } = await saveBlendPushRule(
        {
          blendId: next.blendId,
          blendName: next.blendName,
          autoRestockEnabled: next.autoRestockEnabled,
          thresholdDays: next.thresholdDays,
          suggestedTins: next.suggestedTins,
          restockCadence: next.restockCadence,
          seasonalAlertEnabled: next.seasonalAlertEnabled,
          seasonalMonth: next.seasonalMonth,
          seasonalLeadDays: next.seasonalLeadDays,
          fcmTopic: next.fcmTopic,
          webhookAlertEnabled: next.webhookAlertEnabled,
          lastWebhookAt: next.lastWebhookAt,
          lastWebhookStatus: next.lastWebhookStatus,
        },
        { uid, emailVerified }
      );

      if (!mountedRef.current) return;
      setSavingBlendId((curr) => (curr === blend.blendId ? null : curr));
      if (savedToCloud) setRulesCloudSynced(true);
    },
    [getRuleForBlend, uid, emailVerified]
  );

  // Fire a real webhook alert for one blend
  const handleDispatchBlend = useCallback(
    async (
      blend: ResolvedBlendOption,
      event: 'blend_restock_alert' | 'seasonal_alert_triggered'
    ) => {
      const rule = getRuleForBlend(blend);
      const key = `${blend.blendId}:${event}`;
      setDispatchingKey(key);

      const result = await dispatchBlendAlertWebhook({
        event,
        blendId: blend.blendId,
        blendName: blend.blendName,
        thresholdDays: rule.thresholdDays,
        suggestedTins: rule.suggestedTins,
        restockCadence: rule.restockCadence,
        seasonalMonth: rule.seasonalMonth,
        seasonalLeadDays: rule.seasonalLeadDays,
        fcmTopic: rule.fcmTopic,
        establishmentName,
        force: true,
      });

      const nowIso = new Date().toISOString();
      await updateBlendRule(blend, {
        lastWebhookAt: nowIso,
        lastWebhookStatus: result.status,
      });

      if (!mountedRef.current) return;
      setDispatchingKey(null);
      refreshWebhooks();

      const labelPt =
        event === 'blend_restock_alert' ? 'reposição automática' : 'alerta sazonal';
      if (result.deliveredCount > 0) {
        notify(
          'success',
          localize(
            `Webhook de ${labelPt} enviado para ${blend.blendName} (${result.deliveredCount} entregue).`,
            `${labelPt} webhook delivered for ${blend.blendName} (${result.deliveredCount}).`,
            `Webhook enviado para ${blend.blendName} (${result.deliveredCount}).`
          )
        );
      } else if (result.matchedCount === 0) {
        notify(
          'error',
          localize(
            `Nenhum webhook ativo está inscrito em "${event === 'blend_restock_alert' ? 'Reposição automática' : 'Alerta sazonal'}". Vincule na aba Vínculo de Webhook.`,
            'No active webhook is subscribed to this event. Bind one in the Webhook Binding tab.',
            'Ningún webhook activo suscrito a este evento. Vincule uno en la pestaña Vínculo.'
          )
        );
        setView('webhooks');
      } else {
        notify(
          'error',
          result.error ||
            localize(
              `Falha ao entregar webhook para ${blend.blendName}. Verifique o log de entregas.`,
              `Webhook delivery failed for ${blend.blendName}.`,
              `Fallo al entregar webhook para ${blend.blendName}.`
            )
        );
      }
    },
    [getRuleForBlend, establishmentName, updateBlendRule, refreshWebhooks, notify, localize]
  );

  // Toggle event binding on a specific supplier webhook
  const handleToggleWebhookEvent = useCallback(
    async (wh: SupplierWebhookRecord, ev: SupplierWebhookEvent) => {
      const hasEv = wh.events.includes(ev);
      if (hasEv && wh.events.length <= 1) {
        notify(
          'error',
          localize(
            'Mantenha pelo menos um evento ativo no endpoint.',
            'Keep at least one event enabled on the endpoint.',
            'Mantenga al menos un evento activo en el endpoint.'
          )
        );
        return;
      }
      const nextEvents = hasEv ? wh.events.filter((e) => e !== ev) : [...wh.events, ev];
      setPatchingWebhookId(wh.id);
      const res = await patchSupplierWebhook(wh.id, { events: nextEvents });
      if (!mountedRef.current) return;
      setPatchingWebhookId(null);
      if (!res.ok || !res.webhook) {
        notify('error', res.error || localize('Falha ao atualizar eventos do webhook.', 'Failed to update webhook events.', 'Error al actualizar eventos.'));
        return;
      }
      setWebhooks((prev) => prev.map((item) => (item.id === wh.id ? res.webhook! : item)));
      notify(
        'success',
        hasEv
          ? localize(`Evento desvinculado de ${wh.supplierName}.`, `Event unbound from ${wh.supplierName}.`, `Evento desvinculado de ${wh.supplierName}.`)
          : localize(`Evento vinculado em ${wh.supplierName}.`, `Event bound to ${wh.supplierName}.`, `Evento vinculado a ${wh.supplierName}.`)
      );
    },
    [notify, localize]
  );

  const handleToggleWebhookEnabled = useCallback(
    async (wh: SupplierWebhookRecord) => {
      setPatchingWebhookId(wh.id);
      const res = await patchSupplierWebhook(wh.id, { enabled: !wh.enabled });
      if (!mountedRef.current) return;
      setPatchingWebhookId(null);
      if (!res.ok || !res.webhook) {
        notify('error', res.error || localize('Não foi possível alterar o status.', 'Failed to toggle status.', 'No se pudo cambiar el estado.'));
        return;
      }
      setWebhooks((prev) => prev.map((item) => (item.id === wh.id ? res.webhook! : item)));
      notify(
        'success',
        res.webhook.enabled
          ? localize(`Webhook ${wh.supplierName} ativado.`, `${wh.supplierName} enabled.`, `${wh.supplierName} activado.`)
          : localize(`Webhook ${wh.supplierName} pausado.`, `${wh.supplierName} paused.`, `${wh.supplierName} pausado.`)
      );
    },
    [notify, localize]
  );

  const handleQuickPing = useCallback(
    async (wh: SupplierWebhookRecord) => {
      setPingingWebhookId(wh.id);
      const res = await sendTestSupplierWebhook(wh.id, establishmentName);
      if (!mountedRef.current) return;
      setPingingWebhookId(null);
      refreshWebhooks();
      if (res.ok) {
        notify(
          'success',
          localize(
            `Ping recebido por ${wh.supplierName} (HTTP ${res.delivery?.httpStatus || 200}).`,
            `Ping delivered to ${wh.supplierName}.`,
            `Ping entregado a ${wh.supplierName}.`
          )
        );
      } else {
        notify(
          'error',
          res.error || localize('Falha ao enviar ping de teste.', 'Ping failed.', 'Fallo en el ping.')
        );
      }
    },
    [establishmentName, refreshWebhooks, notify, localize]
  );

  const handleQuickCreateWebhook = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      const sName = quickSupplierName.trim();
      const url = quickEndpointUrl.trim();
      if (!sName || !/^https:\/\/.+/i.test(url)) {
        notify(
          'error',
          localize(
            'Informe o nome do fornecedor/ERP e uma URL HTTPS válida.',
            'Enter supplier name and a valid HTTPS URL.',
            'Informe proveedor y una URL HTTPS válida.'
          )
        );
        return;
      }
      setQuickSaving(true);
      const res = await createOrUpdateSupplierWebhook({
        supplierName: sName,
        endpointUrl: url,
        events: ['blend_restock_alert', 'seasonal_alert_triggered', 'order_converted'],
        enabled: true,
        description: 'Vinculado ao painel de alertas sazonais e reposição automática',
        secretMode: 'auto',
      });
      if (!mountedRef.current) return;
      setQuickSaving(false);
      if (!res.ok || !res.webhook) {
        notify('error', res.error || localize('Falha ao criar webhook.', 'Failed to create webhook.', 'Error al crear webhook.'));
        return;
      }
      setWebhooks((prev) => [res.webhook!, ...prev]);
      setQuickSupplierName('');
      setQuickEndpointUrl('');
      setShowQuickForm(false);
      notify(
        'success',
        localize(
          `Webhook "${res.webhook.supplierName}" criado e já vinculado a reposição automática e alertas sazonais.`,
          `Webhook "${res.webhook.supplierName}" created and bound.`,
          `Webhook "${res.webhook.supplierName}" creado y vinculado.`
        )
      );
    },
    [quickSupplierName, quickEndpointUrl, notify, localize]
  );

  // Bulk link/enable filtered blends (capped at 16 writes for Firestore quota hygiene)
  const handleBulkLinkAndEnable = useCallback(async () => {
    const targets = filteredBlends.slice(0, 16);
    if (targets.length === 0) return;
    setBulkBusy(true);
    let savedCloud = 0;
    for (const blend of targets) {
      const curr = getRuleForBlend(blend);
      const next: BlendPushRuleDoc = {
        ...curr,
        autoRestockEnabled: true,
        seasonalAlertEnabled: true,
        webhookAlertEnabled: true,
        updatedAt: new Date().toISOString(),
      };
      setRulesByBlend((prev) => ({ ...prev, [blend.blendId]: next }));
      const r = await saveBlendPushRule(next, { uid, emailVerified });
      if (r.savedToCloud) savedCloud += 1;
    }
    if (!mountedRef.current) return;
    setBulkBusy(false);
    if (savedCloud > 0) setRulesCloudSynced(true);
    notify(
      'success',
      localize(
        `${targets.length} blends ativados e vinculados ao webhook de suprimentos.`,
        `${targets.length} blends enabled and linked to supplier webhook.`,
        `${targets.length} blends activados y vinculados al webhook.`
      )
    );
  }, [filteredBlends, getRuleForBlend, uid, emailVerified, notify, localize]);

  // Bulk dispatch linked blends (capped at 6 per click to prevent runaway bursts)
  const handleBulkDispatch = useCallback(
    async (event: 'blend_restock_alert' | 'seasonal_alert_triggered') => {
      const eligible = blendOptions
        .filter((b) => {
          const r = getRuleForBlend(b);
          if (!r.webhookAlertEnabled) return false;
          return event === 'blend_restock_alert' ? r.autoRestockEnabled : r.seasonalAlertEnabled;
        })
        .slice(0, 6);

      if (eligible.length === 0) {
        notify(
          'error',
          localize(
            'Nenhum blend está ativo e vinculado ao webhook para este tipo de alerta.',
            'No blend is active and linked for this alert type.',
            'Ningún blend activo y vinculado para este tipo de alerta.'
          )
        );
        return;
      }

      setBulkBusy(true);
      let delivered = 0;
      let failed = 0;
      let matchedAny = false;
      for (const b of eligible) {
        const rule = getRuleForBlend(b);
        const res = await dispatchBlendAlertWebhook({
          event,
          blendId: b.blendId,
          blendName: b.blendName,
          thresholdDays: rule.thresholdDays,
          suggestedTins: rule.suggestedTins,
          restockCadence: rule.restockCadence,
          seasonalMonth: rule.seasonalMonth,
          seasonalLeadDays: rule.seasonalLeadDays,
          fcmTopic: rule.fcmTopic,
          establishmentName,
          force: true,
        });
        if (res.matchedCount > 0) matchedAny = true;
        delivered += res.deliveredCount;
        failed += res.failedCount;
        await updateBlendRule(b, {
          lastWebhookAt: new Date().toISOString(),
          lastWebhookStatus: res.status,
        });
      }
      if (!mountedRef.current) return;
      setBulkBusy(false);
      refreshWebhooks();
      if (!matchedAny) {
        notify(
          'error',
          localize(
            'Nenhum webhook ativo escuta esse evento. Ative o vínculo na aba "Vínculo de Webhook".',
            'No active webhook listens to this event.',
            'Ningún webhook activo escucha este evento.'
          )
        );
        setView('webhooks');
      } else if (failed === 0 && delivered > 0) {
        notify(
          'success',
          localize(
            `Lote concluído: ${delivered} entrega(s) enviada(s) para ${eligible.length} blend(s).`,
            `Batch complete: ${delivered} delivery(ies) sent.`,
            `Lote completado: ${delivered} entrega(s) enviada(s).`
          )
        );
      } else {
        notify(
          'error',
          localize(
            `Lote finalizado com ${delivered} entregue(s) e ${failed} falha(s).`,
            `Batch finished: ${delivered} delivered, ${failed} failed.`,
            `Lote finalizado: ${delivered} entregada(s), ${failed} fallida(s).`
          )
        );
      }
    },
    [blendOptions, getRuleForBlend, establishmentName, updateBlendRule, refreshWebhooks, notify, localize]
  );

  const handleRetryDelivery = useCallback(
    async (deliveryId: string) => {
      setRetryingDeliveryId(deliveryId);
      const res = await retrySupplierWebhookDelivery(deliveryId);
      if (!mountedRef.current) return;
      setRetryingDeliveryId(null);
      refreshWebhooks();
      if (res.ok) {
        notify('success', localize('Reenvio entregue com sucesso.', 'Retry delivered.', 'Reenvío entregado.'));
      } else {
        notify('error', res.error || localize('Reenvio falhou.', 'Retry failed.', 'Reenvío falló.'));
      }
    },
    [refreshWebhooks, notify, localize]
  );

  // Build live simulated payload preview for the selected blend
  const simBlend = useMemo(() => {
    return blendOptions.find((b) => b.blendId === simBlendId) || blendOptions[0] || null;
  }, [blendOptions, simBlendId]);

  const simPayloadJson = useMemo(() => {
    if (!simBlend) return '{}';
    const r = getRuleForBlend(simBlend);
    const sample = {
      deliveryId: 'del_preview_talcha',
      event: simEvent,
      timestamp: new Date().toISOString(),
      source: 'talchapidia-b2b',
      establishment: establishmentName,
      blendAlert: {
        blendId: simBlend.blendId,
        blendName: simBlend.blendName,
        triggerType: simEvent === 'blend_restock_alert' ? 'auto_restock' : 'seasonal_window',
        thresholdDays: r.thresholdDays,
        suggestedTins250g: r.suggestedTins,
        estimatedKg: Number((r.suggestedTins * 0.25).toFixed(2)),
        restockCadence: r.restockCadence,
        seasonalMonth: r.seasonalMonth,
        seasonalLeadDays: r.seasonalLeadDays,
        fcmTopic: r.fcmTopic,
      },
    };
    return JSON.stringify(sample, null, 2);
  }, [simBlend, simEvent, getRuleForBlend, establishmentName]);

  const handleCopyPayload = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(simPayloadJson);
      setCopiedPayload(true);
      setTimeout(() => setCopiedPayload(false), 1800);
      notify('success', localize('Payload JSON copiado.', 'JSON payload copied.', 'Payload JSON copiado.'));
    } catch {
      notify('error', localize('Não foi possível copiar o payload.', 'Could not copy payload.', 'No se pudo copiar.'));
    }
  }, [simPayloadJson, notify, localize]);

  const renderDeliveryStatusDot = (status?: BlendWebhookStatus) => {
    if (status === 'delivered') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
          <CheckCircle2 className="w-3 h-3" />
          {localize('Entregue', 'Delivered', 'Entregado')}
        </span>
      );
    }
    if (status === 'failed') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 border border-rose-200 px-2 py-0.5 text-[10px] font-semibold text-rose-800">
          <AlertTriangle className="w-3 h-3" />
          {localize('Falhou', 'Failed', 'Falló')}
        </span>
      );
    }
    if (status === 'skipped') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
          {localize('Sem destino', 'Skipped', 'Sin destino')}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-stone-100 border border-stone-200 px-2 py-0.5 text-[10px] font-medium text-stone-600">
        {localize('Aguardando', 'Idle', 'En espera')}
      </span>
    );
  };

  return (
    <section
      id="seasonal-restock-webhook-panel"
      className="rounded-3xl border border-[#e3d6c5] bg-[#fffdf9] shadow-sm overflow-hidden"
    >
      {/* Header */}
      <div className="bg-gradient-to-r from-[#2f1c1d] via-[#3e2527] to-[#2f1c1d] px-5 py-5 sm:px-7 sm:py-6 text-[#faf6f0]">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 border border-[#c9a86a]/40 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#ebd5a7]">
              <Zap className="w-3.5 h-3.5 text-[#c9a86a]" />
              {localize(
                'Automação Integrada · Suprimentos',
                'Integrated Supply Automation',
                'Automatización de Suministros'
              )}
              {(rulesCloudSynced || schedulesSynced) && (
                <span className="inline-flex items-center gap-1 text-emerald-300 ml-1">
                  <ShieldCheck className="w-3 h-3" />
                  {localize('Firestore', 'Firestore', 'Firestore')}
                  {autoSchedulesActiveCount > 0 ? ` · ${autoSchedulesActiveCount} ${localize('agenda(s)', 'sched.', 'agenda(s)')}` : ''}
                </span>
              )}
            </div>
            <h3 className="font-serif text-xl sm:text-2xl font-medium tracking-tight text-white">
              {localize(
                'Alertas Sazonais & Reposição Automática via Webhook',
                'Seasonal Alerts & Auto-Restock via Webhook',
                'Alertas Estacionales y Reposición vía Webhook'
              )}
            </h3>
            <p className="text-xs sm:text-sm text-[#e7ddd0]/85 max-w-2xl">
              {localize(
                'Configure gatilhos de estoque mínimo, meses de safra e antecedência, e vincule cada alerta diretamente aos webhooks HTTPS do seu fornecedor ou ERP.',
                'Configure low-stock triggers, harvest months, and lead times, bound directly to your supplier HTTPS webhooks.',
                'Configure umbrales de stock mínimo, meses de cosecha y antelación vinculados a los webhooks HTTPS.'
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={refreshWebhooks}
              disabled={loadingWebhooks}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 hover:bg-white/15 px-3 py-2 text-xs font-semibold text-[#faf6f0] transition disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingWebhooks ? 'animate-spin' : ''}`} />
              {localize('Atualizar', 'Refresh', 'Actualizar')}
            </button>
            <button
              type="button"
              onClick={() => {
                setView('webhooks');
                setShowQuickForm(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#c9a86a] hover:bg-[#d4b67c] px-3.5 py-2 text-xs font-semibold text-[#231415] transition shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" />
              {localize('Novo Webhook', 'New Webhook', 'Nuevo Webhook')}
            </button>
            {compact && onOpenWebhooksTab && (
              <button
                type="button"
                onClick={onOpenWebhooksTab}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#c9a86a]/45 px-3 py-2 text-xs font-semibold text-[#f1ddb3] hover:bg-white/10 transition"
              >
                {localize('Ver painel completo', 'Open full panel', 'Ver panel completo')}
              </button>
            )}
          </div>
        </div>

        {/* 4 Live KPI Metrics */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-5">
          <div className="rounded-2xl bg-white/8 border border-white/10 px-4 py-3">
            <p className="text-[10px] uppercase tracking-[0.14em] text-[#e7ddd0]/70 font-semibold">
              {localize('Webhooks Ativos', 'Active Webhooks', 'Webhooks Activos')}
            </p>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-xl font-serif font-semibold text-white">
                {metrics.activeWebhooksCount}
              </span>
              <span className="text-[11px] text-[#ebd5a7]">
                {metrics.restockBoundCount > 0 || metrics.seasonalBoundCount > 0
                  ? localize(
                      `${metrics.restockBoundCount} rep · ${metrics.seasonalBoundCount} saz`,
                      `${metrics.restockBoundCount} rest · ${metrics.seasonalBoundCount} seas`,
                      `${metrics.restockBoundCount} rep · ${metrics.seasonalBoundCount} est`
                    )
                  : localize('sem vínculo ainda', 'unbound', 'sin vínculo')}
              </span>
            </div>
          </div>

          <div className="rounded-2xl bg-white/8 border border-white/10 px-4 py-3">
            <p className="text-[10px] uppercase tracking-[0.14em] text-[#e7ddd0]/70 font-semibold">
              {localize('Reposição Vinculada', 'Linked Auto-Restock', 'Reposición Vinculada')}
            </p>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-xl font-serif font-semibold text-white">
                {metrics.restockLinkedRules}
              </span>
              <span className="text-[11px] text-[#e7ddd0]/75">
                / {blendOptions.length} {localize('blends', 'blends', 'blends')}
              </span>
            </div>
            {schedulesSynced && (
              <p className="text-[10px] text-[#ebd5a7]/90 mt-0.5 truncate">
                {autoSchedulesActiveCount > 0
                  ? localize(
                      `${autoSchedulesActiveCount} agenda(s) mensal(is)${autoSchedulesTins > 0 ? ` · ${autoSchedulesTins} latas` : ''}`,
                      `${autoSchedulesActiveCount} monthly schedule(s)${autoSchedulesTins > 0 ? ` · ${autoSchedulesTins} tins` : ''}`,
                      `${autoSchedulesActiveCount} agenda(s) mensual(es)${autoSchedulesTins > 0 ? ` · ${autoSchedulesTins} latas` : ''}`
                    )
                  : autoSchedulesCount > 0
                    ? localize(
                        `${autoSchedulesCount} agenda(s) pausada(s)`,
                        `${autoSchedulesCount} paused schedule(s)`,
                        `${autoSchedulesCount} agenda(s) pausada(s)`
                      )
                    : localize(
                        '0 agendas mensais ativas',
                        '0 active monthly schedules',
                        '0 agendas mensuales activas'
                      )}
              </p>
            )}
          </div>

          <div className="rounded-2xl bg-white/8 border border-white/10 px-4 py-3">
            <p className="text-[10px] uppercase tracking-[0.14em] text-[#e7ddd0]/70 font-semibold">
              {localize('Alertas Sazonais', 'Seasonal Alerts', 'Alertas Estacionales')}
            </p>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-xl font-serif font-semibold text-white">
                {metrics.seasonalLinkedRules}
              </span>
              <span className="text-[11px] text-[#e7ddd0]/75">
                {localize('enviados ao ERP', 'routed to ERP', 'enviados al ERP')}
              </span>
            </div>
          </div>

          <div className="rounded-2xl bg-white/8 border border-white/10 px-4 py-3">
            <p className="text-[10px] uppercase tracking-[0.14em] text-[#e7ddd0]/70 font-semibold">
              {localize('Entregas Recentes', 'Recent Deliveries', 'Entregas Recientes')}
            </p>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-xl font-serif font-semibold text-emerald-300">
                {metrics.deliveredCount}
              </span>
              <span className="text-[11px] text-[#e7ddd0]/75">
                {metrics.failedCount > 0 ? (
                  <span className="text-rose-300 font-semibold">
                    {metrics.failedCount} {localize('falha(s)', 'failed', 'fallo(s)')}
                  </span>
                ) : (
                  localize('ok · HMAC-SHA256', 'ok · HMAC-SHA256', 'ok · HMAC-SHA256')
                )}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Warning banner when no webhook listens to seasonal/restock yet */}
      {uid && !loadingWebhooks && metrics.restockBoundCount === 0 && metrics.seasonalBoundCount === 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-amber-50 border-b border-amber-200 px-5 py-3 text-amber-900">
          <div className="flex items-start sm:items-center gap-2.5 text-xs">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5 sm:mt-0" />
            <span>
              {localize(
                'Nenhum webhook ativo está vinculado a "Reposição automática" ou "Alertas sazonais". Vincule um endpoint para automatizar os envios ao fornecedor.',
                'No active webhook is bound to auto-restock or seasonal alerts yet. Bind an endpoint to automate supplier notifications.',
                'Ningún webhook activo está vinculado a reposición automática o alertas estacionales todavía.'
              )}
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setView('webhooks');
              if (webhooks.length === 0) setShowQuickForm(true);
            }}
            className="shrink-0 inline-flex items-center gap-1.5 rounded-lg bg-amber-700 hover:bg-amber-800 px-3 py-1.5 text-[11px] font-semibold text-white transition"
          >
            <Link2 className="w-3.5 h-3.5" />
            {localize('Vincular agora', 'Bind now', 'Vincular ahora')}
          </button>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ebe1d3] bg-[#faf6f0] px-5 py-3 sm:px-7">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            {
              id: 'rules' as PanelView,
              icon: PackageCheck,
              label: localize('Regras por Blend', 'Per-Blend Rules', 'Reglas por Blend'),
              count: blendOptions.length,
            },
            {
              id: 'webhooks' as PanelView,
              icon: Webhook,
              label: localize('Vínculo de Webhook', 'Webhook Binding', 'Vínculo de Webhook'),
              count: webhooks.length,
            },
            {
              id: 'simulator' as PanelView,
              icon: Code2,
              label: localize('Payload & Entregas', 'Payload & Logs', 'Payload y Logs'),
              count: metrics.relevantDeliveries.length,
            },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = view === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setView(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                  active
                    ? 'bg-[#2f1c1d] text-white shadow-sm'
                    : 'bg-white text-[#4f3a3b] border border-[#e3d6c5] hover:bg-[#f3ece2]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                    active ? 'bg-white/20 text-white' : 'bg-[#f1e8db] text-[#5c4041]'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Quick bulk dispatch buttons visible on Rules tab */}
        {view === 'rules' && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={bulkBusy || filteredBlends.length === 0}
              onClick={handleBulkLinkAndEnable}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#d6c2a5] bg-white hover:bg-[#f6efe4] px-3 py-1.5 text-[11px] font-semibold text-[#3d2526] transition disabled:opacity-50"
            >
              <Link2 className="w-3.5 h-3.5 text-[#9a763a]" />
              {localize('Ativar & vincular todos', 'Enable & link all', 'Activar y vincular todos')}
            </button>
            <button
              type="button"
              disabled={bulkBusy || metrics.restockLinkedRules === 0}
              onClick={() => handleBulkDispatch('blend_restock_alert')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#2f1c1d] hover:bg-[#46292a] px-3 py-1.5 text-[11px] font-semibold text-[#f5e7cb] transition disabled:opacity-45"
            >
              <Send className="w-3 h-3" />
              {localize('Disparar reposição', 'Trigger restock', 'Disparar reposición')}
            </button>
            <button
              type="button"
              disabled={bulkBusy || metrics.seasonalLinkedRules === 0}
              onClick={() => handleBulkDispatch('seasonal_alert_triggered')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#9a763a] hover:bg-[#82612d] px-3 py-1.5 text-[11px] font-semibold text-white transition disabled:opacity-45"
            >
              <Calendar className="w-3 h-3" />
              {localize('Disparar sazonal', 'Trigger seasonal', 'Disparar estacional')}
            </button>
          </div>
        )}
      </div>

      {/* PANEL BODY */}
      <div className="p-5 sm:p-7">
        {/* ==================== TAB 1: RULES ==================== */}
        {view === 'rules' && (
          <div className="space-y-4">
            {/* Search & Filters */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={localize(
                    'Buscar blend, categoria ou carta...',
                    'Search blend, category or menu...',
                    'Buscar blend, categoría o carta...'
                  )}
                  className="w-full rounded-xl border border-[#dfd2c0] bg-[#faf6f0]/60 pl-9 pr-3 py-2 text-xs text-[#2f1c1d] placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-[#c9a86a]/45"
                />
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { id: 'all' as RuleFilter, label: localize('Todos', 'All', 'Todos') },
                  { id: 'selected' as RuleFilter, label: localize('Na Carta', 'On Menu', 'En Carta') },
                  { id: 'linked' as RuleFilter, label: localize('Com Webhook', 'Linked', 'Con Webhook') },
                  { id: 'restock' as RuleFilter, label: localize('Reposição ON', 'Restock ON', 'Reposición ON') },
                  { id: 'seasonal' as RuleFilter, label: localize('Sazonal ON', 'Seasonal ON', 'Estacional ON') },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setRuleFilter(f.id)}
                    className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                      ruleFilter === f.id
                        ? 'bg-[#c9a86a]/25 text-[#2f1c1d] border border-[#c9a86a]'
                        : 'bg-[#f6f1ea] text-stone-600 border border-transparent hover:border-[#dfd2c0]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredBlends.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#dfd2c0] bg-[#faf6f0]/50 py-10 text-center text-xs text-stone-500">
                {localize(
                  'Nenhum blend encontrado com os filtros atuais.',
                  'No blends match the current filters.',
                  'Ningún blend coincide con los filtros.'
                )}
              </div>
            ) : (
              <div className="space-y-3">
                {filteredBlends.map((blend) => {
                  const rule = getRuleForBlend(blend);
                  const isSaving = savingBlendId === blend.blendId;
                  const sendingRestock = dispatchingKey === `${blend.blendId}:blend_restock_alert`;
                  const sendingSeasonal =
                    dispatchingKey === `${blend.blendId}:seasonal_alert_triggered`;

                  return (
                    <div
                      key={blend.blendId}
                      className={`rounded-2xl border transition p-4 ${
                        rule.webhookAlertEnabled
                          ? 'border-[#d9c39c] bg-[#fffaf2]'
                          : 'border-[#ebe1d3] bg-white'
                      }`}
                    >
                      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
                        {/* Identity & Badges */}
                        <div className="min-w-[210px] space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h4 className="font-serif text-base font-semibold text-[#2f1c1d]">
                              {blend.blendName}
                            </h4>
                            {blend.isSelectedInCarta && (
                              <span className="rounded-full bg-[#2f1c1d]/8 border border-[#2f1c1d]/15 px-2 py-0.5 text-[10px] font-semibold text-[#2f1c1d]">
                                {localize('Selecionado', 'Selected', 'Seleccionado')}
                              </span>
                            )}
                            {isSaving && (
                              <span className="text-[10px] text-[#9a763a] font-medium inline-flex items-center gap-1">
                                <RefreshCw className="w-3 h-3 animate-spin" />
                                {localize('Salvando', 'Saving', 'Guardando')}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-stone-500">
                            {blend.categoryLabel}
                            {rule.lastWebhookAt ? (
                              <span className="ml-2 text-stone-400">
                                · {formatShortTime(rule.lastWebhookAt)}
                              </span>
                            ) : null}
                          </p>
                          <div className="pt-0.5 flex flex-wrap items-center gap-1.5">
                            {renderDeliveryStatusDot(rule.lastWebhookStatus)}
                            <span className="text-[10px] text-stone-500">
                              {localize('Tópico:', 'Topic:', 'Tópico:')}{' '}
                              <span className="font-mono text-[#5c4041]">{rule.fcmTopic}</span>
                            </span>
                          </div>
                        </div>

                        {/* Interactive Controls Grid */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 flex-1">
                          {/* Restock Block */}
                          <div className="rounded-xl border border-[#ece2d4] bg-white p-3 space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-semibold text-[#2f1c1d] inline-flex items-center gap-1.5">
                                <PackageCheck className="w-3.5 h-3.5 text-[#9a763a]" />
                                {localize('Reposição Auto', 'Auto-Restock', 'Reposición Auto')}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  updateBlendRule(blend, {
                                    autoRestockEnabled: !rule.autoRestockEnabled,
                                  })
                                }
                                className={`rounded-full px-2 py-0.5 text-[10px] font-bold transition ${
                                  rule.autoRestockEnabled
                                    ? 'bg-emerald-700 text-white'
                                    : 'bg-stone-200 text-stone-600'
                                }`}
                              >
                                {rule.autoRestockEnabled ? 'ON' : 'OFF'}
                              </button>
                            </div>
                            <div className="grid grid-cols-3 gap-1.5">
                              <label className="text-[10px] text-stone-500 flex flex-col gap-0.5">
                                {localize('Gatilho', 'Trigger', 'Umbral')}
                                <select
                                  value={rule.thresholdDays}
                                  onChange={(e) =>
                                    updateBlendRule(blend, {
                                      thresholdDays: Number(e.target.value) as BlendThresholdDays,
                                    })
                                  }
                                  className="rounded-lg border border-[#dfd2c0] bg-[#faf6f0] px-1.5 py-1 text-[11px] font-medium text-[#2f1c1d]"
                                >
                                  {THRESHOLD_OPTIONS.map((d) => (
                                    <option key={d} value={d}>
                                      {d}d
                                    </option>
                                  ))}
                                </select>
                              </label>
                              <label className="text-[10px] text-stone-500 flex flex-col gap-0.5">
                                {localize('Latas', 'Tins', 'Latas')}
                                <input
                                  type="number"
                                  min={1}
                                  max={24}
                                  value={rule.suggestedTins}
                                  onChange={(e) => {
                                    const n = Math.max(
                                      1,
                                      Math.min(24, Math.round(Number(e.target.value) || 1))
                                    );
                                    updateBlendRule(blend, { suggestedTins: n });
                                  }}
                                  className="rounded-lg border border-[#dfd2c0] bg-[#faf6f0] px-1.5 py-1 text-[11px] font-medium text-[#2f1c1d]"
                                />
                              </label>
                              <label className="text-[10px] text-stone-500 flex flex-col gap-0.5">
                                {localize('Ritmo', 'Cadence', 'Ritmo')}
                                <select
                                  value={rule.restockCadence}
                                  onChange={(e) =>
                                    updateBlendRule(blend, {
                                      restockCadence: e.target.value as BlendRestockCadence,
                                    })
                                  }
                                  className="rounded-lg border border-[#dfd2c0] bg-[#faf6f0] px-1 py-1 text-[11px] font-medium text-[#2f1c1d]"
                                >
                                  {CADENCE_OPTIONS.map((c) => (
                                    <option key={c.id} value={c.id}>
                                      {localize(c.pt, c.en, c.es)}
                                    </option>
                                  ))}
                                </select>
                              </label>
                            </div>
                          </div>

                          {/* Seasonal Block */}
                          <div className="rounded-xl border border-[#ece2d4] bg-white p-3 space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-semibold text-[#2f1c1d] inline-flex items-center gap-1.5">
                                <Sparkles className="w-3.5 h-3.5 text-[#9a763a]" />
                                {localize('Alerta Sazonal', 'Seasonal Alert', 'Alerta Estacional')}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  updateBlendRule(blend, {
                                    seasonalAlertEnabled: !rule.seasonalAlertEnabled,
                                  })
                                }
                                className={`rounded-full px-2 py-0.5 text-[10px] font-bold transition ${
                                  rule.seasonalAlertEnabled
                                    ? 'bg-amber-700 text-white'
                                    : 'bg-stone-200 text-stone-600'
                                }`}
                              >
                                {rule.seasonalAlertEnabled ? 'ON' : 'OFF'}
                              </button>
                            </div>
                            <div className="grid grid-cols-2 gap-1.5">
                              <label className="text-[10px] text-stone-500 flex flex-col gap-0.5">
                                {localize('Mês Safra', 'Season Month', 'Mes Cosecha')}
                                <select
                                  value={rule.seasonalMonth}
                                  onChange={(e) =>
                                    updateBlendRule(blend, {
                                      seasonalMonth: e.target.value as MesSazonalidadePt,
                                    })
                                  }
                                  className="rounded-lg border border-[#dfd2c0] bg-[#faf6f0] px-1.5 py-1 text-[11px] font-medium text-[#2f1c1d]"
                                >
                                  {MESES_SAZONALIDADE_PT.map((m) => (
                                    <option key={m} value={m}>
                                      {m}
                                    </option>
                                  ))}
                                </select>
                              </label>
                              <label className="text-[10px] text-stone-500 flex flex-col gap-0.5">
                                {localize('Antecedência', 'Lead Time', 'Antelación')}
                                <select
                                  value={rule.seasonalLeadDays}
                                  onChange={(e) =>
                                    updateBlendRule(blend, {
                                      seasonalLeadDays: Number(e.target.value) as BlendLeadDays,
                                    })
                                  }
                                  className="rounded-lg border border-[#dfd2c0] bg-[#faf6f0] px-1.5 py-1 text-[11px] font-medium text-[#2f1c1d]"
                                >
                                  {LEAD_OPTIONS.map((l) => (
                                    <option key={l} value={l}>
                                      {l === 0
                                        ? localize('No dia', 'Same day', 'El día')
                                        : `${l}d ${localize('antes', 'before', 'antes')}`}
                                    </option>
                                  ))}
                                </select>
                              </label>
                            </div>
                          </div>

                          {/* Webhook Link & Direct Trigger */}
                          <div className="rounded-xl border border-[#ece2d4] bg-[#faf6f0]/70 p-3 flex flex-col justify-between gap-2">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-semibold text-[#2f1c1d] inline-flex items-center gap-1.5">
                                {rule.webhookAlertEnabled ? (
                                  <Link2 className="w-3.5 h-3.5 text-emerald-700" />
                                ) : (
                                  <Unlink2 className="w-3.5 h-3.5 text-stone-400" />
                                )}
                                {localize('Webhook Suprimentos', 'Supplier Webhook', 'Webhook')}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  updateBlendRule(blend, {
                                    webhookAlertEnabled: !rule.webhookAlertEnabled,
                                  })
                                }
                                className={`rounded-full px-2 py-0.5 text-[10px] font-bold transition ${
                                  rule.webhookAlertEnabled
                                    ? 'bg-[#2f1c1d] text-[#ebd5a7]'
                                    : 'bg-stone-200 text-stone-600'
                                }`}
                              >
                                {rule.webhookAlertEnabled
                                  ? localize('Vinculado', 'Linked', 'Vinculado')
                                  : localize('Pausado', 'Unlinked', 'Pausado')}
                              </button>
                            </div>

                            <div className="grid grid-cols-2 gap-1.5">
                              <button
                                type="button"
                                disabled={!rule.webhookAlertEnabled || sendingRestock}
                                onClick={() =>
                                  handleDispatchBlend(blend, 'blend_restock_alert')
                                }
                                className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#2f1c1d] hover:bg-[#492c2d] px-2 py-1.5 text-[10px] font-semibold text-white transition disabled:opacity-40"
                              >
                                <Send className="w-3 h-3" />
                                {sendingRestock
                                  ? '...'
                                  : localize('Reposição', 'Restock', 'Reposición')}
                              </button>
                              <button
                                type="button"
                                disabled={!rule.webhookAlertEnabled || sendingSeasonal}
                                onClick={() =>
                                  handleDispatchBlend(blend, 'seasonal_alert_triggered')
                                }
                                className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#9a763a] hover:bg-[#7d5e2b] px-2 py-1.5 text-[10px] font-semibold text-white transition disabled:opacity-40"
                              >
                                <Calendar className="w-3 h-3" />
                                {sendingSeasonal
                                  ? '...'
                                  : localize('Sazonal', 'Seasonal', 'Estacional')}
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ==================== TAB 2: WEBHOOK BINDING ==================== */}
        {view === 'webhooks' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="font-serif text-base font-semibold text-[#2f1c1d]">
                  {localize(
                    'Endpoints de Suprimentos & Vínculo de Eventos',
                    'Supply Endpoints & Event Binding',
                    'Endpoints de Suministros y Vínculo'
                  )}
                </h4>
                <p className="text-xs text-stone-500">
                  {localize(
                    'Marque exatamente quais endpoints recebem reposição automática e alertas sazonais.',
                    'Choose which HTTPS endpoints receive auto-restock and seasonal alerts.',
                    'Elija qué endpoints HTTPS reciben reposición automática y alertas estacionales.'
                  )}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowQuickForm((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#d6c2a5] bg-[#faf6f0] hover:bg-[#f2e8da] px-3 py-1.5 text-xs font-semibold text-[#2f1c1d] transition"
              >
                <Plus className="w-3.5 h-3.5 text-[#9a763a]" />
                {showQuickForm
                  ? localize('Fechar formulário', 'Close form', 'Cerrar')
                  : localize('Adicionar endpoint rápido', 'Quick add endpoint', 'Agregar endpoint')}
              </button>
            </div>

            {showQuickForm && (
              <form
                onSubmit={handleQuickCreateWebhook}
                className="rounded-2xl border border-[#d9c39c] bg-[#fffaf2] p-4 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
              >
                <label className="md:col-span-4 text-[11px] font-semibold text-[#2f1c1d] flex flex-col gap-1">
                  {localize('Fornecedor / ERP', 'Supplier / ERP', 'Proveedor / ERP')}
                  <input
                    type="text"
                    required
                    value={quickSupplierName}
                    onChange={(e) => setQuickSupplierName(e.target.value)}
                    placeholder="Ex: CD Talchá / ERP Compras"
                    className="rounded-xl border border-[#dfd2c0] bg-white px-3 py-2 text-xs text-[#2f1c1d] focus:outline-none focus:ring-2 focus:ring-[#c9a86a]/45"
                  />
                </label>
                <label className="md:col-span-6 text-[11px] font-semibold text-[#2f1c1d] flex flex-col gap-1">
                  {localize('URL HTTPS do Webhook', 'Webhook HTTPS URL', 'URL HTTPS')}
                  <input
                    type="url"
                    required
                    value={quickEndpointUrl}
                    onChange={(e) => setQuickEndpointUrl(e.target.value)}
                    placeholder="https://erp.suaempresa.com.br/webhooks/talcha"
                    className="rounded-xl border border-[#dfd2c0] bg-white px-3 py-2 text-xs text-[#2f1c1d] font-mono focus:outline-none focus:ring-2 focus:ring-[#c9a86a]/45"
                  />
                </label>
                <div className="md:col-span-2">
                  <button
                    type="submit"
                    disabled={quickSaving}
                    className="w-full rounded-xl bg-[#2f1c1d] hover:bg-[#492c2d] py-2 px-3 text-xs font-semibold text-[#f5e7cb] transition disabled:opacity-50"
                  >
                    {quickSaving
                      ? localize('Salvando...', 'Saving...', 'Guardando...')
                      : localize('Criar & Vincular', 'Create & Bind', 'Crear y Vincular')}
                  </button>
                </div>
              </form>
            )}

            {webhooksError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
                {webhooksError}
              </div>
            )}

            {!uid ? (
              <div className="rounded-2xl border border-dashed border-[#dfd2c0] bg-[#faf6f0]/50 py-10 text-center text-xs text-stone-600">
                {localize(
                  'Faça login para gerenciar e vincular webhooks de suprimentos.',
                  'Sign in to manage and bind supplier webhooks.',
                  'Inicie sesión para vincular webhooks de suministros.'
                )}
              </div>
            ) : webhooks.length === 0 && !loadingWebhooks ? (
              <div className="rounded-2xl border border-dashed border-[#dfd2c0] bg-[#faf6f0]/60 py-10 text-center space-y-2">
                <Webhook className="w-6 h-6 text-[#9a763a] mx-auto" />
                <p className="text-xs font-medium text-[#2f1c1d]">
                  {localize(
                    'Nenhum webhook cadastrado ainda.',
                    'No supplier webhooks registered yet.',
                    'Ningún webhook registrado todavía.'
                  )}
                </p>
                <button
                  type="button"
                  onClick={() => setShowQuickForm(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#2f1c1d] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#46292a] transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {localize('Cadastrar primeiro webhook', 'Register first webhook', 'Registrar primer webhook')}
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {webhooks.map((wh) => {
                  const hasRestock = wh.events.includes('blend_restock_alert');
                  const hasSeasonal = wh.events.includes('seasonal_alert_triggered');
                  const isBusy = patchingWebhookId === wh.id;
                  const isPinging = pingingWebhookId === wh.id;

                  return (
                    <div
                      key={wh.id}
                      className={`rounded-2xl border p-4 transition ${
                        wh.enabled
                          ? 'border-[#dfd2c0] bg-white'
                          : 'border-stone-200 bg-stone-50 opacity-80'
                      }`}
                    >
                      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`w-2 h-2 rounded-full ${
                                wh.enabled ? 'bg-emerald-500' : 'bg-stone-400'
                              }`}
                            />
                            <h5 className="font-serif text-sm font-semibold text-[#2f1c1d]">
                              {wh.supplierName}
                            </h5>
                            {wh.lastStatusCode ? (
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                  wh.lastStatusCode >= 200 && wh.lastStatusCode < 300
                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                    : 'bg-rose-50 text-rose-700 border border-rose-200'
                                }`}
                              >
                                HTTP {wh.lastStatusCode}
                              </span>
                            ) : null}
                          </div>
                          <p className="text-[11px] font-mono text-stone-500 truncate max-w-lg">
                            {wh.endpointUrl}
                          </p>
                          <p className="text-[10px] text-stone-400">
                            {localize('Último disparo:', 'Last trigger:', 'Último disparo:')}{' '}
                            {formatShortTime(wh.lastTriggeredAt)}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleToggleWebhookEvent(wh, 'blend_restock_alert')}
                            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-[11px] font-semibold border transition ${
                              hasRestock
                                ? 'bg-[#2f1c1d] text-[#f5e7cb] border-[#2f1c1d]'
                                : 'bg-white text-stone-600 border-[#dfd2c0] hover:bg-[#faf6f0]'
                            }`}
                          >
                            {hasRestock ? (
                              <Check className="w-3.5 h-3.5 text-[#c9a86a]" />
                            ) : (
                              <PackageCheck className="w-3.5 h-3.5" />
                            )}
                            {localize('Reposição auto', 'Auto-restock', 'Reposición auto')}
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              handleToggleWebhookEvent(wh, 'seasonal_alert_triggered')
                            }
                            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-[11px] font-semibold border transition ${
                              hasSeasonal
                                ? 'bg-[#9a763a] text-white border-[#9a763a]'
                                : 'bg-white text-stone-600 border-[#dfd2c0] hover:bg-[#faf6f0]'
                            }`}
                          >
                            {hasSeasonal ? (
                              <Check className="w-3.5 h-3.5" />
                            ) : (
                              <Calendar className="w-3.5 h-3.5" />
                            )}
                            {localize('Alerta sazonal', 'Seasonal alert', 'Alerta estacional')}
                          </button>

                          <button
                            type="button"
                            disabled={isPinging}
                            onClick={() => handleQuickPing(wh)}
                            className="inline-flex items-center gap-1 rounded-xl border border-[#dfd2c0] bg-[#faf6f0] hover:bg-[#efe5d7] px-2.5 py-1.5 text-[11px] font-semibold text-[#2f1c1d] transition disabled:opacity-50"
                          >
                            <Send className="w-3 h-3" />
                            {isPinging ? '...' : 'Ping'}
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleToggleWebhookEnabled(wh)}
                            title={wh.enabled ? 'Pausar endpoint' : 'Ativar endpoint'}
                            className={`inline-flex items-center justify-center rounded-xl border p-1.5 transition ${
                              wh.enabled
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                                : 'border-stone-300 bg-stone-100 text-stone-500 hover:bg-stone-200'
                            }`}
                          >
                            <Power className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ==================== TAB 3: PAYLOAD & LOGS ==================== */}
        {view === 'simulator' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Simulator Column */}
            <div className="lg:col-span-6 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="font-serif text-base font-semibold text-[#2f1c1d]">
                  {localize('Prévia do Payload & Simulador', 'Payload Preview & Simulator', 'Payload y Simulador')}
                </h4>
                <button
                  type="button"
                  onClick={handleCopyPayload}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#dfd2c0] bg-[#faf6f0] hover:bg-[#efe5d7] px-2.5 py-1 text-[11px] font-semibold text-[#2f1c1d] transition"
                >
                  {copiedPayload ? <Check className="w-3 h-3 text-emerald-700" /> : <Copy className="w-3 h-3" />}
                  {copiedPayload
                    ? localize('Copiado', 'Copied', 'Copiado')
                    : localize('Copiar JSON', 'Copy JSON', 'Copiar JSON')}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <label className="text-[10px] font-semibold uppercase tracking-[0.12em] text-stone-500 flex flex-col gap-1">
                  {localize('Blend de teste', 'Test blend', 'Blend de prueba')}
                  <select
                    value={simBlend?.blendId || ''}
                    onChange={(e) => setSimBlendId(e.target.value)}
                    className="rounded-xl border border-[#dfd2c0] bg-[#faf6f0] px-3 py-2 text-xs font-medium text-[#2f1c1d]"
                  >
                    {blendOptions.map((b) => (
                      <option key={b.blendId} value={b.blendId}>
                        {b.blendName}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="text-[10px] font-semibold uppercase tracking-[0.12em] text-stone-500 flex flex-col gap-1">
                  {localize('Evento', 'Event', 'Evento')}
                  <select
                    value={simEvent}
                    onChange={(e) =>
                      setSimEvent(
                        e.target.value as 'blend_restock_alert' | 'seasonal_alert_triggered'
                      )
                    }
                    className="rounded-xl border border-[#dfd2c0] bg-[#faf6f0] px-3 py-2 text-xs font-medium text-[#2f1c1d]"
                  >
                    <option value="blend_restock_alert">blend_restock_alert</option>
                    <option value="seasonal_alert_triggered">seasonal_alert_triggered</option>
                  </select>
                </label>
              </div>

              <pre className="rounded-2xl bg-[#231617] text-[#f5e7cb] p-4 text-[11px] font-mono overflow-x-auto leading-relaxed border border-[#3e292a] max-h-72">
                {simPayloadJson}
              </pre>

              {simBlend && (
                <button
                  type="button"
                  disabled={Boolean(dispatchingKey)}
                  onClick={() => handleDispatchBlend(simBlend, simEvent)}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#2f1c1d] hover:bg-[#492c2d] py-2.5 px-4 text-xs font-semibold text-[#ebd5a7] transition disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  {dispatchingKey
                    ? localize('Enviando disparo assinado...', 'Sending signed delivery...', 'Enviando...')
                    : localize(
                        `Disparar "${simEvent}" para ${simBlend.blendName}`,
                        `Dispatch "${simEvent}" for ${simBlend.blendName}`,
                        `Disparar "${simEvent}" para ${simBlend.blendName}`
                      )}
                </button>
              )}
            </div>

            {/* Deliveries Log Column */}
            <div className="lg:col-span-6 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h4 className="font-serif text-base font-semibold text-[#2f1c1d]">
                  {localize('Entregas Recentes de Alertas', 'Recent Alert Deliveries', 'Entregas Recientes')}
                </h4>
                <span className="text-[11px] text-stone-500">
                  {metrics.relevantDeliveries.length} {localize('registro(s)', 'record(s)', 'registro(s)')}
                </span>
              </div>

              {metrics.relevantDeliveries.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#dfd2c0] bg-[#faf6f0]/50 py-12 px-4 text-center text-xs text-stone-500">
                  {localize(
                    'Nenhum disparo de reposição ou alerta sazonal registrado ainda. Use o simulador ao lado para validar sua integração.',
                    'No restock or seasonal deliveries recorded yet. Use the simulator to verify your integration.',
                    'Sin entregas de reposición o alertas estacionales todavía.'
                  )}
                </div>
              ) : (
                <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
                  {metrics.relevantDeliveries.slice(0, 12).map((d) => (
                    <div
                      key={d.id}
                      className="rounded-xl border border-[#ebe1d3] bg-white px-3.5 py-2.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-semibold text-[#2f1c1d] truncate">
                            {d.supplierName}
                          </span>
                          <span className="font-mono text-[10px] rounded bg-[#f5eee4] px-1.5 py-0.5 text-[#5c4041]">
                            {d.event}
                          </span>
                        </div>
                        <p className="text-[10px] text-stone-500">
                          HTTP {d.httpStatus || 0} · {d.latencyMs || 0}ms · {formatShortTime(d.createdAt)}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {renderDeliveryStatusDot(d.status)}
                        {d.status === 'failed' && (
                          <button
                            type="button"
                            disabled={retryingDeliveryId === d.id}
                            onClick={() => handleRetryDelivery(d.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 px-2 py-1 text-[10px] font-semibold text-rose-800 transition"
                          >
                            <RotateCcw className="w-3 h-3" />
                            {localize('Reenviar', 'Retry', 'Reintentar')}
                          </button>
                        )}
                      </div>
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
