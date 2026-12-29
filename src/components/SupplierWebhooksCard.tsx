/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Pencil,
  Plus,
  Power,
  RefreshCw,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  Webhook,
  X,
} from 'lucide-react';
import {
  createOrUpdateSupplierWebhook,
  deleteSupplierWebhook,
  fetchSupplierWebhooks,
  patchSupplierWebhook,
  retrySupplierWebhookDelivery,
  sendTestSupplierWebhook,
  type SupplierWebhookEvent,
  type SupplierWebhookRecord,
  type WebhookDeliveryRecord,
} from '../services/supplierWebhooksService';

export interface SupplierWebhooksCardProps {
  uid?: string | null;
  emailVerified?: boolean;
  establishmentName?: string;
  language?: 'pt' | 'en' | 'es';
  compact?: boolean;
  dedicated?: boolean;
  onOpenDedicatedTab?: () => void;
  onWebhooksCountChange?: (count: number) => void;
  onStatusFeedback?: (type: 'success' | 'error', message: string) => void;
}

const EVENT_OPTIONS: Array<{
  id: SupplierWebhookEvent;
  pt: string;
  en: string;
  es: string;
  hintPt: string;
}> = [
  {
    id: 'proposal_approved',
    pt: 'Proposta aprovada',
    en: 'Proposal approved',
    es: 'Propuesta aprobada',
    hintPt: 'Dispara imediatamente quando uma proposta B2B recebe aprovação.',
  },
  {
    id: 'order_converted',
    pt: 'Pedido gerado',
    en: 'Order created',
    es: 'Pedido generado',
    hintPt: 'Notifica o fornecedor quando a proposta vira pedido oficial (PO).',
  },
  {
    id: 'revision_requested',
    pt: 'Ajuste solicitado',
    en: 'Revision requested',
    es: 'Ajuste solicitado',
    hintPt: 'Avisa a equipe quando o comprador solicita revisão de termos.',
  },
  {
    id: 'blend_restock_alert',
    pt: 'Reposição por blend',
    en: 'Blend restock alert',
    es: 'Reposición por blend',
    hintPt: 'Dispara quando uma regra individual de reposição automática é acionada.',
  },
  {
    id: 'seasonal_alert_triggered',
    pt: 'Alerta sazonal',
    en: 'Seasonal alert',
    es: 'Alerta estacional',
    hintPt: 'Notifica ERP/fornecedor quando uma janela sazonal de blend entra em aviso.',
  },
];

const SAMPLE_PAYLOAD = `{
  "deliveryId": "del_1766500000_a1b2c3d4",
  "event": "proposal_approved",
  "timestamp": "2026-12-23T15:18:00.000Z",
  "source": "talchapidia-b2b",
  "proposal": {
    "id": "prop_2026_01",
    "codigo": "PROP-2026-4812",
    "titulo": "Carta Autoral Outono/Inverno",
    "estabelecimento": "Bistrô Jardim Paulista",
    "valorMensalEstimado": 14800,
    "margemBrutaPct": 86,
    "xicarasDia": 32,
    "blends": ["Earl Grey Especial", "Cherry Rose", "Doce Amêndoa"],
    "aprovadoPorNome": "Helena Costa",
    "numeroPedidoCompra": "PO-2026-194"
  }
}`;

const SAMPLE_VERIFY_JS = `import crypto from 'node:crypto';

export function verifyTalchaSignature(rawBody, timestamp, sigHeader, secret) {
  const expected = 'sha256=' + crypto
    .createHmac('sha256', secret)
    .update(\`\${timestamp}.\${rawBody}\`)
    .digest('hex');
  return crypto.timingSafeEqual(
    Buffer.from(expected),
    Buffer.from(sigHeader || '')
  );
}`;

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

function generateSecureClientToken(): string {
  const bytes = new Uint8Array(24);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return 'whsec_' + Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export default function SupplierWebhooksCard({
  uid,
  emailVerified = false,
  establishmentName,
  language = 'pt',
  compact = false,
  dedicated = false,
  onOpenDedicatedTab,
  onWebhooksCountChange,
  onStatusFeedback,
}: SupplierWebhooksCardProps) {
  const localize = useCallback(
    (pt: string, en: string, es: string) => (language === 'en' ? en : language === 'es' ? es : pt),
    [language]
  );

  const [tab, setTab] = useState<'endpoints' | 'deliveries' | 'payload'>('endpoints');
  const [webhooks, setWebhooks] = useState<SupplierWebhookRecord[]>([]);
  const [deliveries, setDeliveries] = useState<WebhookDeliveryRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [showForm, setShowForm] = useState(dedicated);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingSecretHint, setEditingSecretHint] = useState<string>('');
  const [supplierName, setSupplierName] = useState('');
  const [endpointUrl, setEndpointUrl] = useState('');
  const [description, setDescription] = useState('');
  const [secretMode, setSecretMode] = useState<'auto' | 'custom'>('auto');
  const [secretToken, setSecretToken] = useState('');
  const [showSecretToken, setShowSecretToken] = useState(false);
  const [selectedEvents, setSelectedEvents] = useState<SupplierWebhookEvent[]>([
    'proposal_approved',
    'order_converted',
  ]);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [busyId, setBusyId] = useState<string | null>(null);
  const [testingId, setTestingId] = useState<string | null>(null);
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const [bulkRetrying, setBulkRetrying] = useState(false);
  const [deliveryFilter, setDeliveryFilter] = useState<'all' | 'delivered' | 'failed'>('all');
  const [inspectedDelivery, setInspectedDelivery] = useState<WebhookDeliveryRecord | null>(null);
  const [revealedSecret, setRevealedSecret] = useState<{
    supplierName: string;
    secret: string;
  } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!uid || !emailVerified) return;
    setLoading(true);
    setLoadError(null);
    const res = await fetchSupplierWebhooks();
    if (res.ok) {
      setWebhooks(res.webhooks);
      setDeliveries(res.deliveries);
      onWebhooksCountChange?.(res.webhooks.length);
    } else if (res.error) {
      setLoadError(res.error);
    }
    setLoading(false);
  }, [uid, emailVerified, onWebhooksCountChange]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    onWebhooksCountChange?.(webhooks.length);
  }, [webhooks.length, onWebhooksCountChange]);

  useEffect(() => {
    const onDispatched = (ev: Event) => {
      const detail = (ev as CustomEvent)?.detail;
      const incoming: WebhookDeliveryRecord[] = Array.isArray(detail?.deliveries)
        ? detail.deliveries
        : [];
      if (incoming.length > 0) {
        setDeliveries((prev) => {
          const seen = new Set(incoming.map((d) => d.id));
          return [...incoming, ...prev.filter((p) => !seen.has(p.id))].slice(0, 60);
        });
        setWebhooks((prev) =>
          prev.map((wh) => {
            const match = incoming.find((d) => d.webhookId === wh.id);
            if (!match) return wh;
            return {
              ...wh,
              lastTriggeredAt: match.createdAt,
              lastStatusCode: match.httpStatus,
            };
          })
        );
      }
    };
    window.addEventListener('talcha_webhook_dispatched', onDispatched);
    return () => window.removeEventListener('talcha_webhook_dispatched', onDispatched);
  }, []);

  const stats = useMemo(() => {
    const activeCount = webhooks.filter((w) => w.enabled).length;
    const customTokenCount = webhooks.filter((w) => w.secretSource === 'custom').length;
    const deliveredCount = deliveries.filter((d) => d.status === 'delivered').length;
    const failedCount = deliveries.filter((d) => d.status === 'failed').length;
    const attempted = deliveredCount + failedCount;
    const successRate = attempted > 0 ? Math.round((deliveredCount / attempted) * 100) : 100;
    return {
      activeCount,
      totalHooks: webhooks.length,
      customTokenCount,
      deliveredCount,
      failedCount,
      successRate,
    };
  }, [webhooks, deliveries]);

  const copyText = useCallback(async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((curr) => (curr === key ? null : curr)), 1800);
    } catch {
      // ignore clipboard errors
    }
  }, []);

  const resetForm = useCallback(() => {
    setEditingId(null);
    setEditingSecretHint('');
    setSupplierName('');
    setEndpointUrl('');
    setDescription('');
    setSecretMode('auto');
    setSecretToken('');
    setShowSecretToken(false);
    setSelectedEvents(['proposal_approved', 'order_converted']);
    setFormError(null);
    setShowForm(false);
  }, []);

  const handleEditWebhook = useCallback((wh: SupplierWebhookRecord) => {
    setEditingId(wh.id);
    setEditingSecretHint(wh.secretHint || '');
    setSupplierName(wh.supplierName || '');
    setEndpointUrl(wh.endpointUrl || '');
    setDescription(wh.description || '');
    setSecretMode(wh.secretSource === 'custom' ? 'custom' : 'auto');
    setSecretToken('');
    setShowSecretToken(false);
    setSelectedEvents(
      Array.isArray(wh.events) && wh.events.length > 0 ? wh.events : ['proposal_approved']
    );
    setFormError(null);
    setTab('endpoints');
    setShowForm(true);
  }, []);

  const toggleEventSelection = (evId: SupplierWebhookEvent) => {
    setSelectedEvents((prev) =>
      prev.includes(evId) ? prev.filter((item) => item !== evId) : [...prev, evId]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!supplierName.trim()) {
      setFormError(
        localize(
          'Informe o nome do fornecedor ou sistema ERP.',
          'Enter the supplier or ERP name.',
          'Ingresa el nombre del proveedor.'
        )
      );
      return;
    }
    if (!endpointUrl.trim().startsWith('https://')) {
      setFormError(
        localize(
          'Informe uma URL HTTPS válida (ex.: https://erp.fornecedor.com.br/webhooks/talcha).',
          'Provide a valid HTTPS endpoint URL.',
          'Ingresa una URL HTTPS válida.'
        )
      );
      return;
    }
    if (selectedEvents.length === 0) {
      setFormError(
        localize(
          'Selecione ao menos um evento para notificação.',
          'Select at least one notification event.',
          'Selecciona al menos un evento.'
        )
      );
      return;
    }

    const trimmedToken = secretToken.trim();
    if (secretMode === 'custom' && (!editingId || trimmedToken.length > 0)) {
      if (trimmedToken.length < 16 || trimmedToken.length > 256) {
        setFormError(
          localize(
            'O token secreto personalizado deve ter entre 16 e 256 caracteres.',
            'Custom secret token must be between 16 and 256 characters.',
            'El token secreto debe tener entre 16 y 256 caracteres.'
          )
        );
        return;
      }
      if (/\s/.test(trimmedToken)) {
        setFormError(
          localize(
            'O token secreto não deve conter espaços.',
            'Secret token must not contain spaces.',
            'El token secreto no debe contener espacios.'
          )
        );
        return;
      }
    }

    setSaving(true);
    const res = await createOrUpdateSupplierWebhook({
      id: editingId || undefined,
      supplierName: supplierName.trim(),
      endpointUrl: endpointUrl.trim(),
      description: description.trim(),
      events: selectedEvents,
      enabled: true,
      secretMode,
      ...(secretMode === 'custom' && trimmedToken ? { secretToken: trimmedToken } : {}),
    });
    setSaving(false);

    if (!res.ok || !res.webhook) {
      setFormError(res.error || localize('Erro ao salvar webhook.', 'Failed to save webhook.', 'Error al guardar.'));
      return;
    }

    setWebhooks((prev) => {
      const idx = prev.findIndex((w) => w.id === res.webhook!.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = res.webhook!;
        return next;
      }
      return [res.webhook!, ...prev];
    });
    if (res.signingSecret) {
      setRevealedSecret({ supplierName: res.webhook.supplierName, secret: res.signingSecret });
    }
    onStatusFeedback?.(
      'success',
      editingId
        ? localize(
            `Webhook ${res.webhook.supplierName} atualizado.`,
            `Webhook ${res.webhook.supplierName} updated.`,
            `Webhook ${res.webhook.supplierName} actualizado.`
          )
        : localize(
            `Webhook ${res.webhook.supplierName} ativado para aprovações em tempo real.`,
            `Webhook ${res.webhook.supplierName} activated for real-time approvals.`,
            `Webhook ${res.webhook.supplierName} activado.`
          )
    );
    resetForm();
  };

  const handleToggleEnabled = async (wh: SupplierWebhookRecord) => {
    setBusyId(wh.id);
    const res = await patchSupplierWebhook(wh.id, { enabled: !wh.enabled });
    setBusyId(null);
    if (!res.ok || !res.webhook) {
      onStatusFeedback?.('error', res.error || localize('Falha ao atualizar status.', 'Update failed.', 'Error al actualizar.'));
      return;
    }
    setWebhooks((prev) => prev.map((item) => (item.id === wh.id ? res.webhook! : item)));
  };

  const handleRotateSecret = async (wh: SupplierWebhookRecord) => {
    setBusyId(wh.id);
    const res = await patchSupplierWebhook(wh.id, { rotateSecret: true });
    setBusyId(null);
    if (!res.ok || !res.webhook) {
      onStatusFeedback?.('error', res.error || localize('Falha ao rotacionar chave.', 'Failed to rotate secret.', 'Error al rotar clave.'));
      return;
    }
    setWebhooks((prev) => prev.map((item) => (item.id === wh.id ? res.webhook! : item)));
    if (res.signingSecret) {
      setRevealedSecret({ supplierName: wh.supplierName, secret: res.signingSecret });
    }
    onStatusFeedback?.(
      'success',
      localize(
        `Novo segredo HMAC gerado para ${wh.supplierName}.`,
        `New HMAC secret generated for ${wh.supplierName}.`,
        `Nuevo secreto HMAC generado para ${wh.supplierName}.`
      )
    );
  };

  const handleSendTest = async (wh: SupplierWebhookRecord) => {
    setTestingId(wh.id);
    const res = await sendTestSupplierWebhook(wh.id, establishmentName);
    setTestingId(null);
    if (res.ok && res.delivery) {
      onStatusFeedback?.(
        'success',
        localize(
          `Teste entregue para ${wh.supplierName} (HTTP ${res.delivery.httpStatus} · ${res.delivery.latencyMs}ms).`,
          `Test delivered to ${wh.supplierName} (HTTP ${res.delivery.httpStatus} · ${res.delivery.latencyMs}ms).`,
          `Prueba enviada a ${wh.supplierName} (HTTP ${res.delivery.httpStatus}).`
        )
      );
    } else {
      onStatusFeedback?.(
        'error',
        res.error ||
          localize(
            `Falha ao entregar teste para ${wh.supplierName}.`,
            `Failed to deliver test to ${wh.supplierName}.`,
            `Error al enviar prueba.`
          )
      );
    }
  };

  const handleDelete = async (wh: SupplierWebhookRecord) => {
    setBusyId(wh.id);
    const res = await deleteSupplierWebhook(wh.id);
    setBusyId(null);
    if (!res.ok) {
      onStatusFeedback?.('error', res.error || localize('Falha ao remover webhook.', 'Delete failed.', 'Error al eliminar.'));
      return;
    }
    setWebhooks((prev) => prev.filter((item) => item.id !== wh.id));
    onStatusFeedback?.(
      'success',
      localize(`Webhook ${wh.supplierName} removido.`, `Webhook ${wh.supplierName} removed.`, `Webhook eliminado.`)
    );
  };

  const handleRetryDelivery = async (d: WebhookDeliveryRecord) => {
    setRetryingId(d.id);
    const res = await retrySupplierWebhookDelivery(d.id);
    setRetryingId(null);
    if (res.delivery) {
      setInspectedDelivery((curr) => (curr && curr.id === d.id ? res.delivery! : curr));
    }
    if (res.ok && res.delivery) {
      onStatusFeedback?.(
        'success',
        localize(
          `Reenvio confirmado para ${d.supplierName} (HTTP ${res.delivery.httpStatus} · tentativa ${res.delivery.attemptNumber || 2}).`,
          `Retry delivered to ${d.supplierName} (HTTP ${res.delivery.httpStatus} · attempt ${res.delivery.attemptNumber || 2}).`,
          `Reenvío confirmado a ${d.supplierName} (HTTP ${res.delivery.httpStatus}).`
        )
      );
    } else {
      onStatusFeedback?.(
        'error',
        res.error ||
          localize(
            `Falha ao reenviar entrega para ${d.supplierName}.`,
            `Failed to retry delivery to ${d.supplierName}.`,
            `Error al reenviar entrega.`
          )
      );
    }
  };

  const handleRetryAllFailed = async () => {
    const failedItems = deliveries.filter((d) => d.status === 'failed').slice(0, 10);
    if (failedItems.length === 0) return;
    setBulkRetrying(true);
    let succeeded = 0;
    for (const item of failedItems) {
      const res = await retrySupplierWebhookDelivery(item.id);
      if (res.ok) succeeded += 1;
    }
    setBulkRetrying(false);
    onStatusFeedback?.(
      succeeded > 0 ? 'success' : 'error',
      localize(
        `${succeeded} de ${failedItems.length} falha(s) reenviada(s) com sucesso.`,
        `${succeeded} of ${failedItems.length} failed delivery(ies) succeeded on retry.`,
        `${succeeded} de ${failedItems.length} reenviadas con éxito.`
      )
    );
  };

  const formatJsonPretty = (raw?: string): string => {
    if (!raw) return localize('Payload indisponível para este registro antigo.', 'Payload unavailable for this legacy entry.', 'Payload no disponible.');
    try {
      return JSON.stringify(JSON.parse(raw), null, 2);
    } catch {
      return raw;
    }
  };

  const eventLabel = (ev: string) => {
    if (ev === 'test_ping') return localize('Teste', 'Test Ping', 'Prueba');
    const found = EVENT_OPTIONS.find((o) => o.id === ev);
    if (!found) return ev;
    return language === 'en' ? found.en : language === 'es' ? found.es : found.pt;
  };

  const failedDeliveriesCount = useMemo(
    () => deliveries.filter((d) => d.status === 'failed').length,
    [deliveries]
  );

  const filteredDeliveries = useMemo(() => {
    const base =
      deliveryFilter === 'all'
        ? deliveries
        : deliveries.filter((d) => d.status === deliveryFilter);
    return compact ? base.slice(0, 6) : base;
  }, [deliveries, deliveryFilter, compact]);

  const visibleDeliveries = filteredDeliveries;

  return (
    <section
      id="dashboard-supplier-webhooks-anchor"
      aria-labelledby="heading-supplier-webhooks"
      className="rounded-2xl bg-white dark:bg-[#1A1613] border border-[#E5DACB] dark:border-[#352C23] p-5 sm:p-6 space-y-5"
    >
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-[#EDE3D5] dark:border-[#2E251D]">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#6E6659] dark:text-[#A89E90] tabular-nums">
            <span className="font-semibold text-[#8B2635] dark:text-[#F3D78E]">
              {localize('Automação de Fornecedores', 'Supplier Automation', 'Automatización de Proveedores')}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {stats.activeCount} {stats.activeCount === 1 ? localize('endpoint ativo', 'active endpoint', 'endpoint activo') : localize('endpoints ativos', 'active endpoints', 'endpoints activos')}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {stats.deliveredCount} {localize('entregas confirmadas', 'delivered', 'entregadas')}
            </span>
            {stats.failedCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#8B2635] dark:text-[#F3A1AD]">
                  {stats.failedCount} {localize('falha(s)', 'failed', 'fallos')}
                </span>
              </>
            )}
          </div>
          <h3
            id="heading-supplier-webhooks"
            className="font-serif-editorial text-xl font-bold text-[#1E1B18] dark:text-[#FAF8F5] flex items-center gap-2"
          >
            <Webhook className="w-5 h-5 text-[#8B2635] dark:text-[#F3D78E] shrink-0" />
            <span>
              {localize(
                'Webhooks em Tempo Real para Fornecedores',
                'Real-Time Supplier Webhooks',
                'Webhooks en Tiempo Real para Proveedores'
              )}
            </span>
          </h3>
          <p className="text-xs text-[#665F54] dark:text-[#B5AB9D] max-w-2xl leading-relaxed">
            {localize(
              'Alertas instantâneos assinados com HMAC-SHA256 enviados ao ERP ou fluxo de expedição dos fornecedores assim que uma proposta B2B é aprovada.',
              'Instant HMAC-SHA256 signed alerts sent to supplier ERPs or fulfillment flows the moment a B2B proposal is approved.',
              'Alertas instantáneas firmadas con HMAC-SHA256 enviadas al ERP del proveedor al aprobar una propuesta B2B.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {compact && onOpenDedicatedTab && (
            <button
              id="btn-open-dedicated-webhooks"
              type="button"
              onClick={onOpenDedicatedTab}
              className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#171310] hover:bg-[#F2EAE0] dark:hover:bg-[#2C241E] text-[#1E1B18] dark:text-[#FAF8F5] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>{localize('Painel Completo', 'Full Panel', 'Panel Completo')}</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#DFD2BF] dark:border-[#3A3027] bg-[#FAF7F2] dark:bg-[#221C17] hover:bg-[#F2EAE0] dark:hover:bg-[#2C241E] text-[#1E1B18] dark:text-[#FAF8F5] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{localize('Atualizar', 'Refresh', 'Actualizar')}</span>
          </button>
          <button
            id="btn-add-supplier-webhook"
            type="button"
            onClick={() => {
              if (showForm && !editingId) {
                resetForm();
              } else {
                setEditingId(null);
                setEditingSecretHint('');
                setSecretMode('auto');
                setSecretToken('');
                setFormError(null);
                setShowForm(true);
                setTab('endpoints');
              }
            }}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-[#8B2635] hover:bg-[#701D2A] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{localize('Novo Webhook', 'Add Webhook', 'Nuevo Webhook')}</span>
          </button>
        </div>
      </div>

      {/* Dedicated Panel KPI Row */}
      {dedicated && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs tabular-nums">
          <div className="p-3.5 rounded-xl bg-[#FAF7F2] dark:bg-[#221C17] border border-[#E5DACB] dark:border-[#352C23]">
            <span className="text-[10.5px] font-semibold uppercase tracking-wider text-[#706B63] dark:text-[#A8A095] block">
              {localize('Endpoints Ativos', 'Active Endpoints', 'Endpoints Activos')}
            </span>
            <strong className="font-serif-editorial text-2xl font-bold text-[#1E1B18] dark:text-[#FAF8F5] mt-0.5 block">
              {stats.activeCount}
            </strong>
            <span className="text-[11px] text-[#6E6659] dark:text-[#A89E90]">
              {localize(`de ${stats.totalHooks} cadastrado(s)`, `of ${stats.totalHooks} registered`, `de ${stats.totalHooks}`)}
            </span>
          </div>
          <div className="p-3.5 rounded-xl bg-[#FAF7F2] dark:bg-[#221C17] border border-[#E5DACB] dark:border-[#352C23]">
            <span className="text-[10.5px] font-semibold uppercase tracking-wider text-[#706B63] dark:text-[#A8A095] block">
              {localize('Tokens Personalizados', 'Custom Tokens', 'Tokens Propios')}
            </span>
            <strong className="font-serif-editorial text-2xl font-bold text-[#8B2635] dark:text-[#F3D78E] mt-0.5 block">
              {stats.customTokenCount}
            </strong>
            <span className="text-[11px] text-[#6E6659] dark:text-[#A89E90]">
              {localize('assinatura HMAC-SHA256', 'HMAC-SHA256 signed', 'firma HMAC-SHA256')}
            </span>
          </div>
          <div className="p-3.5 rounded-xl bg-[#FAF7F2] dark:bg-[#221C17] border border-[#E5DACB] dark:border-[#352C23]">
            <span className="text-[10.5px] font-semibold uppercase tracking-wider text-[#706B63] dark:text-[#A8A095] block">
              {localize('Entregas Confirmadas', 'Confirmed Deliveries', 'Entregas Confirmadas')}
            </span>
            <strong className="font-serif-editorial text-2xl font-bold text-[#235428] dark:text-[#7FE08A] mt-0.5 block">
              {stats.deliveredCount}
            </strong>
            <span className="text-[11px] text-[#6E6659] dark:text-[#A89E90]">
              {stats.failedCount > 0
                ? localize(`${stats.failedCount} falha(s) recente(s)`, `${stats.failedCount} recent failure(s)`, `${stats.failedCount} fallos`)
                : localize('sem falhas recentes', 'no recent failures', 'sin fallos')}
            </span>
          </div>
          <div className="p-3.5 rounded-xl bg-[#FAF7F2] dark:bg-[#221C17] border border-[#E5DACB] dark:border-[#352C23]">
            <span className="text-[10.5px] font-semibold uppercase tracking-wider text-[#706B63] dark:text-[#A8A095] block">
              {localize('Taxa de Entrega', 'Delivery Rate', 'Tasa de Entrega')}
            </span>
            <strong className="font-serif-editorial text-2xl font-bold text-[#1E1B18] dark:text-[#FAF8F5] mt-0.5 block">
              {stats.successRate}%
            </strong>
            <span className="text-[11px] text-[#6E6659] dark:text-[#A89E90]">
              {localize('tempo real (timeout 6s)', 'real-time (6s timeout)', 'tiempo real (6s)')}
            </span>
          </div>
        </div>
      )}

      {/* Segmented Tab Controls */}
      <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#F4EFE7] dark:bg-[#241F1A] w-fit max-w-full">
        {(
          [
            { id: 'endpoints', label: localize(`Endpoints (${webhooks.length})`, `Endpoints (${webhooks.length})`, `Endpoints (${webhooks.length})`) },
            { id: 'deliveries', label: localize(`Entregas (${deliveries.length})`, `Deliveries (${deliveries.length})`, `Entregas (${deliveries.length})`) },
            { id: 'payload', label: localize('Payload & Assinatura', 'Payload & Signing', 'Payload y Firma') },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors tabular-nums ${
              tab === item.id
                ? 'bg-white dark:bg-[#171310] text-[#1E1B18] dark:text-[#FAF8F5] shadow-xs font-semibold'
                : 'text-[#665F54] dark:text-[#A89E90] hover:text-[#1E1B18] dark:hover:text-[#FAF8F5]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* One-time Signing Secret Banner */}
      {revealedSecret && (
        <div
          role="status"
          className="rounded-xl border border-[#D8C5A3] dark:border-[#5C4928] bg-[#FAF6EC] dark:bg-[#241E14] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#6B4A14] dark:text-[#F3D78E]">
              <KeyRound className="w-4 h-4 shrink-0" />
              <span>
                {localize(
                  `Chave secreta HMAC para ${revealedSecret.supplierName} (exibida uma única vez)`,
                  `HMAC signing secret for ${revealedSecret.supplierName} (shown once)`,
                  `Clave secreta HMAC para ${revealedSecret.supplierName}`
                )}
              </span>
            </div>
            <p className="font-mono text-xs text-[#1E1B18] dark:text-[#FAF8F5] break-all select-all">
              {revealedSecret.secret}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => copyText('secret', revealedSecret.secret)}
              className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#C9B38C] dark:border-[#6A542F] bg-white dark:bg-[#1A1613] text-xs font-semibold text-[#1E1B18] dark:text-[#FAF8F5] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              {copiedKey === 'secret' ? <Check className="w-3.5 h-3.5 text-[#2E6B34]" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedKey === 'secret' ? localize('Copiado', 'Copied', 'Copiado') : localize('Copiar', 'Copy', 'Copiar')}</span>
            </button>
            <button
              type="button"
              aria-label={localize('Fechar aviso de segredo', 'Dismiss secret notice', 'Cerrar')}
              onClick={() => setRevealedSecret(null)}
              className="min-h-[38px] w-[38px] rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] text-[#665F54] dark:text-[#A89E90] hover:text-[#1E1B18] dark:hover:text-[#FAF8F5] inline-flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {loadError && (
        <div className="rounded-xl border border-[#DFC0C4] dark:border-[#542830] bg-[#FAF1F2] dark:bg-[#29171A] px-4 py-3 text-xs text-[#8B2635] dark:text-[#F3A1AD] flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{loadError}</span>
        </div>
      )}

      {/* Create / Edit Form */}
      {showForm && tab === 'endpoints' && (
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-[#DFD2BF] dark:border-[#3A3027] bg-[#FAF7F2] dark:bg-[#211C17] p-4 sm:p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-sm font-semibold text-[#1E1B18] dark:text-[#FAF8F5]">
              {editingId
                ? localize('Editar endpoint de fornecedor', 'Edit supplier endpoint', 'Editar endpoint')
                : localize('Cadastrar endpoint HTTPS do fornecedor', 'Register supplier HTTPS endpoint', 'Registrar endpoint HTTPS')}
            </h4>
            <button
              type="button"
              onClick={resetForm}
              className="min-h-[36px] px-2.5 rounded-lg text-xs text-[#665F54] dark:text-[#A89E90] hover:text-[#1E1B18] dark:hover:text-[#FAF8F5] cursor-pointer"
            >
              {localize('Cancelar', 'Cancel', 'Cancelar')}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <label className="space-y-1.5 text-xs">
              <span className="font-semibold text-[#3D362D] dark:text-[#E6DDD0] block">
                {localize('Fornecedor ou sistema destino', 'Supplier or target system', 'Proveedor o sistema')}
              </span>
              <input
                type="text"
                maxLength={120}
                value={supplierName}
                onChange={(e) => setSupplierName(e.target.value)}
                placeholder={localize('Ex.: Expedição Matriz Talchá · ERP Omie', 'e.g., Supplier ERP · Fulfillment', 'Ej.: ERP Proveedor')}
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#DFD2BF] dark:border-[#3D3329] bg-white dark:bg-[#171310] text-[#1E1B18] dark:text-[#FAF8F5] placeholder:text-[#8E867B] focus:outline-none focus:ring-2 focus:ring-[#8B2635]/30"
              />
            </label>

            <label className="space-y-1.5 text-xs">
              <span className="font-semibold text-[#3D362D] dark:text-[#E6DDD0] block">
                {localize('URL do Webhook (somente HTTPS)', 'Webhook URL (HTTPS only)', 'URL del Webhook (HTTPS)')}
              </span>
              <input
                type="url"
                maxLength={500}
                value={endpointUrl}
                onChange={(e) => setEndpointUrl(e.target.value)}
                placeholder="https://erp.fornecedor.com.br/hooks/talcha"
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#DFD2BF] dark:border-[#3D3329] bg-white dark:bg-[#171310] text-[#1E1B18] dark:text-[#FAF8F5] font-mono text-[12px] placeholder:text-[#8E867B] focus:outline-none focus:ring-2 focus:ring-[#8B2635]/30"
              />
            </label>
          </div>

          <label className="space-y-1.5 text-xs block">
            <span className="font-semibold text-[#3D362D] dark:text-[#E6DDD0] block">
              {localize('Observação operacional (opcional)', 'Operational note (optional)', 'Nota operativa (opcional)')}
            </span>
            <input
              type="text"
              maxLength={240}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={localize('Ex.: Aciona separação automática de latas 250g e faturamento', 'e.g., Triggers 250g tin picking & invoicing', 'Ej.: Activa preparación automática')}
              className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#DFD2BF] dark:border-[#3D3329] bg-white dark:bg-[#171310] text-[#1E1B18] dark:text-[#FAF8F5] placeholder:text-[#8E867B] focus:outline-none focus:ring-2 focus:ring-[#8B2635]/30"
            />
          </label>

          <div className="space-y-2">
            <span className="text-xs font-semibold text-[#3D362D] dark:text-[#E6DDD0] block">
              {localize('Eventos monitorados', 'Subscribed events', 'Eventos suscritos')}
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {EVENT_OPTIONS.map((opt) => {
                const checked = selectedEvents.includes(opt.id);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => toggleEventSelection(opt.id)}
                    className={`min-h-[44px] px-3 py-2 rounded-xl border text-left transition-colors cursor-pointer ${
                      checked
                        ? 'border-[#8B2635] bg-white dark:bg-[#2A1A1D] text-[#1E1B18] dark:text-[#FAF8F5]'
                        : 'border-[#DFD2BF] dark:border-[#3A3027] bg-white/60 dark:bg-[#171310]/60 text-[#665F54] dark:text-[#A89E90]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                      <span>{language === 'en' ? opt.en : language === 'es' ? opt.es : opt.pt}</span>
                      {checked && <CheckCircle2 className="w-3.5 h-3.5 text-[#8B2635] dark:text-[#F3D78E] shrink-0" />}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2.5 pt-1 border-t border-[#E5DACB] dark:border-[#352C23]">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#3D362D] dark:text-[#E6DDD0] flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5 text-[#8B2635] dark:text-[#F3D78E]" />
                <span>{localize('Token Secreto de Assinatura (HMAC-SHA256)', 'Signing Secret Token (HMAC-SHA256)', 'Token Secreto (HMAC-SHA256)')}</span>
              </span>
              <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-[#EDE5D8] dark:bg-[#171310] w-fit">
                <button
                  type="button"
                  onClick={() => setSecretMode('auto')}
                  className={`min-h-[32px] px-3 py-1 rounded-md text-[11px] font-medium cursor-pointer transition-colors ${
                    secretMode === 'auto'
                      ? 'bg-white dark:bg-[#2A231C] text-[#1E1B18] dark:text-[#FAF8F5] font-semibold'
                      : 'text-[#665F54] dark:text-[#A89E90]'
                  }`}
                >
                  {localize('Gerar automaticamente', 'Auto-generate', 'Generar auto')}
                </button>
                <button
                  id="btn-webhook-secret-custom"
                  type="button"
                  onClick={() => setSecretMode('custom')}
                  className={`min-h-[32px] px-3 py-1 rounded-md text-[11px] font-medium cursor-pointer transition-colors ${
                    secretMode === 'custom'
                      ? 'bg-white dark:bg-[#2A231C] text-[#1E1B18] dark:text-[#FAF8F5] font-semibold'
                      : 'text-[#665F54] dark:text-[#A89E90]'
                  }`}
                >
                  {localize('Token personalizado', 'Custom token', 'Token propio')}
                </button>
              </div>
            </div>

            {secretMode === 'custom' ? (
              <div className="space-y-1.5">
                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="relative flex-1 min-w-0">
                    <input
                      id="input-webhook-secret-token"
                      type={showSecretToken ? 'text' : 'password'}
                      autoComplete="new-password"
                      maxLength={256}
                      value={secretToken}
                      onChange={(e) => setSecretToken(e.target.value)}
                      placeholder={
                        editingId
                          ? localize(
                              `Manter token atual (${editingSecretHint || '••••'}) ou digite novo (16–256 caracteres)`,
                              `Keep current token (${editingSecretHint || '••••'}) or enter new`,
                              `Mantener actual (${editingSecretHint || '••••'}) o ingresar nuevo`
                            )
                          : localize(
                              'Cole ou gere seu token secreto (mín. 16 caracteres, sem espaços)',
                              'Paste or generate your secret token (min 16 chars, no spaces)',
                              'Pega o genera tu token secreto (mín. 16 caracteres)'
                            )
                      }
                      className="w-full min-h-[42px] pl-3 pr-10 py-2 rounded-xl border border-[#DFD2BF] dark:border-[#3D3329] bg-white dark:bg-[#171310] text-[#1E1B18] dark:text-[#FAF8F5] font-mono text-[12px] placeholder:text-[#8E867B] focus:outline-none focus:ring-2 focus:ring-[#8B2635]/30"
                    />
                    <button
                      type="button"
                      aria-label={showSecretToken ? localize('Ocultar token', 'Hide token', 'Ocultar') : localize('Mostrar token', 'Show token', 'Mostrar')}
                      onClick={() => setShowSecretToken((v) => !v)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-[#6E6659] dark:text-[#A89E90] hover:text-[#1E1B18] dark:hover:text-[#FAF8F5] cursor-pointer"
                    >
                      {showSecretToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const generated = generateSecureClientToken();
                      setSecretToken(generated);
                      setShowSecretToken(true);
                    }}
                    className="min-h-[42px] px-3.5 py-2 rounded-xl border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#171310] hover:bg-[#F2EAE0] dark:hover:bg-[#2C241E] text-[#1E1B18] dark:text-[#FAF8F5] text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-[#8B2635] dark:text-[#F3D78E]" />
                    <span>{localize('Gerar Token', 'Generate', 'Generar')}</span>
                  </button>
                  {secretToken && (
                    <button
                      type="button"
                      onClick={() => copyText('draft_token', secretToken)}
                      className="min-h-[42px] px-3 py-2 rounded-xl border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#171310] text-xs font-medium text-[#1E1B18] dark:text-[#FAF8F5] inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      {copiedKey === 'draft_token' ? <Check className="w-3.5 h-3.5 text-[#2E6B34]" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedKey === 'draft_token' ? localize('Copiado', 'Copied', 'Copiado') : localize('Copiar', 'Copy', 'Copiar')}</span>
                    </button>
                  )}
                </div>
                <p className="text-[11px] text-[#6E6659] dark:text-[#A89E90]">
                  {localize(
                    'Armazenado criptografado apenas no servidor e usado para assinar o cabeçalho X-Talcha-Signature-256. Nunca exibido novamente após salvar.',
                    'Encrypted server-side only and used to sign X-Talcha-Signature-256. Never shown again after saving.',
                    'Guardado cifrado solo en el servidor para firmar X-Talcha-Signature-256.'
                  )}
                </p>
              </div>
            ) : (
              <p className="text-[11px] text-[#6E6659] dark:text-[#A89E90]">
                {editingId
                  ? localize(
                      'Mantém a chave HMAC automática atual. Para emitir uma nova, clique em rotacionar chave na lista abaixo.',
                      'Keeps the current auto-generated HMAC key. Use the rotate action on the row to issue a new one.',
                      'Mantiene la clave HMAC automática actual.'
                    )
                  : localize(
                      'Uma chave HMAC-SHA256 exclusiva será gerada pelo servidor e exibida uma única vez após salvar.',
                      'A unique HMAC-SHA256 key will be generated by the server and revealed once after saving.',
                      'Se generará una clave HMAC-SHA256 única en el servidor.'
                    )}
              </p>
            )}
          </div>

          {formError && (
            <p className="text-xs text-[#8B2635] dark:text-[#F3A1AD] flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{formError}</span>
            </p>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            <button
              id="btn-submit-supplier-webhook"
              type="submit"
              disabled={saving}
              className="min-h-[40px] px-5 py-2 rounded-xl bg-[#173322] hover:bg-[#1F422D] text-[#FAF7F2] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[#F3D78E]" />
              <span>
                {saving
                  ? localize('Validando e salvando...', 'Validating & saving...', 'Guardando...')
                  : editingId
                  ? localize('Salvar Alterações', 'Save Changes', 'Guardar Cambios')
                  : secretMode === 'custom'
                  ? localize('Salvar Endpoint & Token', 'Save Endpoint & Token', 'Guardar Endpoint y Token')
                  : localize('Salvar & Gerar Segredo', 'Save & Generate Secret', 'Guardar y Generar')}
              </span>
            </button>
          </div>
        </form>
      )}

      {/* TAB: ENDPOINTS */}
      {tab === 'endpoints' && (
        <div className="space-y-3">
          {loading && webhooks.length === 0 ? (
            <div className="space-y-2.5">
              <div className="h-[72px] rounded-xl bg-[#F4EFE7]/70 dark:bg-[#241F1A]/70 animate-pulse" />
              <div className="h-[72px] rounded-xl bg-[#F4EFE7]/70 dark:bg-[#241F1A]/70 animate-pulse" />
            </div>
          ) : webhooks.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#DFD2BF] dark:border-[#3D3329] p-6 text-center space-y-3">
              <p className="text-sm font-semibold text-[#1E1B18] dark:text-[#FAF8F5]">
                {localize(
                  'Nenhum fornecedor conectado ainda',
                  'No supplier webhooks configured yet',
                  'Aún no hay webhooks configurados'
                )}
              </p>
              <p className="text-xs text-[#665F54] dark:text-[#A89E90] max-w-md mx-auto">
                {localize(
                  'Cadastre o endpoint HTTPS do seu ERP, Zapier, Make ou n8n para disparar alertas imediatos assim que propostas B2B forem aprovadas.',
                  'Add your ERP, Zapier, Make, or n8n HTTPS endpoint to trigger instant alerts on approved B2B proposals.',
                  'Agrega tu endpoint HTTPS para enviar alertas inmediatas cuando se apruebe una propuesta.'
                )}
              </p>
              <button
                type="button"
                onClick={() => setShowForm(true)}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-[#8B2635] hover:bg-[#701D2A] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{localize('Cadastrar Primeiro Webhook', 'Add First Webhook', 'Agregar Primer Webhook')}</span>
              </button>
            </div>
          ) : (
            <div className="divide-y divide-[#EDE3D5] dark:divide-[#2E251D] border border-[#E5DACB] dark:border-[#352C23] rounded-xl overflow-hidden">
              {webhooks.map((wh) => (
                <div
                  key={wh.id}
                  className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white dark:bg-[#1A1613] hover:bg-[#FCF9F4] dark:hover:bg-[#201B16] transition-colors"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-[#1E1B18] dark:text-[#FAF8F5]">
                      <span className="truncate">{wh.supplierName}</span>
                      <span className="text-[11px] font-medium text-[#665F54] dark:text-[#A89E90]">
                        ·{' '}
                        <span
                          className={
                            wh.enabled
                              ? 'text-[#235428] dark:text-[#7FE08A]'
                              : 'text-[#8E867B] dark:text-[#8E867B]'
                          }
                        >
                          {wh.enabled ? localize('Ativo', 'Active', 'Activo') : localize('Pausado', 'Paused', 'Pausado')}
                        </span>
                      </span>
                      {wh.secretHint && (
                        <span className="font-mono text-[11px] font-normal text-[#7A7265] dark:text-[#9E9587]">
                          · {wh.secretSource === 'custom'
                            ? localize('Token próprio', 'Custom token', 'Token propio')
                            : localize('Chave auto', 'Auto key', 'Clave auto')}{' '}
                          {wh.secretHint}
                        </span>
                      )}
                    </div>
                    <p className="font-mono text-[11.5px] text-[#5C554B] dark:text-[#B5AB9D] truncate">
                      {wh.endpointUrl}
                    </p>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#706B63] dark:text-[#A89E90] tabular-nums">
                      <span>{wh.events.map(eventLabel).join(' · ')}</span>
                      {wh.lastTriggeredAt && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>
                            {localize('Último envio', 'Last sent', 'Último')}: {formatShortTime(wh.lastTriggeredAt)}
                            {typeof wh.lastStatusCode === 'number' && wh.lastStatusCode > 0
                              ? ` (HTTP ${wh.lastStatusCode})`
                              : ''}
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={testingId === wh.id}
                      onClick={() => handleSendTest(wh)}
                      className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] bg-[#FAF7F2] dark:bg-[#221C17] hover:bg-[#EFE7DA] dark:hover:bg-[#2D251E] text-[#1E1B18] dark:text-[#FAF8F5] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-60"
                    >
                      <Send className={`w-3.5 h-3.5 ${testingId === wh.id ? 'animate-pulse' : ''}`} />
                      <span>
                        {testingId === wh.id
                          ? localize('Enviando...', 'Sending...', 'Enviando...')
                          : localize('Testar', 'Send Test', 'Probar')}
                      </span>
                    </button>
                    <button
                      type="button"
                      disabled={busyId === wh.id}
                      onClick={() => handleEditWebhook(wh)}
                      title={localize('Editar endpoint e token', 'Edit endpoint and token', 'Editar')}
                      className="min-h-[38px] px-2.5 py-1.5 rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] text-[#5C554B] dark:text-[#B5AB9D] hover:text-[#1E1B18] dark:hover:text-[#FAF8F5] inline-flex items-center gap-1 text-xs cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={busyId === wh.id}
                      onClick={() => handleRotateSecret(wh)}
                      title={localize('Gerar novo segredo automático', 'Rotate to new auto HMAC secret', 'Rotar clave')}
                      className="min-h-[38px] px-2.5 py-1.5 rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] text-[#5C554B] dark:text-[#B5AB9D] hover:text-[#1E1B18] dark:hover:text-[#FAF8F5] inline-flex items-center gap-1 text-xs cursor-pointer"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={busyId === wh.id}
                      onClick={() => handleToggleEnabled(wh)}
                      title={wh.enabled ? localize('Pausar', 'Pause', 'Pausar') : localize('Ativar', 'Enable', 'Activar')}
                      className="min-h-[38px] px-2.5 py-1.5 rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] text-[#5C554B] dark:text-[#B5AB9D] hover:text-[#1E1B18] dark:hover:text-[#FAF8F5] inline-flex items-center gap-1 text-xs cursor-pointer"
                    >
                      <Power className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={busyId === wh.id}
                      onClick={() => handleDelete(wh)}
                      title={localize('Remover webhook', 'Delete webhook', 'Eliminar')}
                      className="min-h-[38px] px-2.5 py-1.5 rounded-lg border border-[#DFC0C4] dark:border-[#542830] text-[#8B2635] dark:text-[#F3A1AD] hover:bg-[#FAF1F2] dark:hover:bg-[#29171A] inline-flex items-center gap-1 text-xs cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB: DELIVERIES */}
      {tab === 'deliveries' && (
        <div className="space-y-3">
          {/* Filter & Bulk Retry Bar */}
          {deliveries.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-[#F4EFE7] dark:bg-[#241F1A]">
                {(
                  [
                    { id: 'all', label: localize(`Todas (${deliveries.length})`, `All (${deliveries.length})`, `Todas (${deliveries.length})`) },
                    { id: 'delivered', label: localize(`Entregues (${stats.deliveredCount})`, `Delivered (${stats.deliveredCount})`, `Entregadas (${stats.deliveredCount})`) },
                    { id: 'failed', label: localize(`Falhas (${failedDeliveriesCount})`, `Failed (${failedDeliveriesCount})`, `Fallos (${failedDeliveriesCount})`) },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setDeliveryFilter(f.id)}
                    className={`min-h-[34px] px-3 py-1 rounded-md text-[11px] font-medium cursor-pointer tabular-nums transition-colors ${
                      deliveryFilter === f.id
                        ? 'bg-white dark:bg-[#171310] text-[#1E1B18] dark:text-[#FAF8F5] font-semibold'
                        : 'text-[#665F54] dark:text-[#A89E90] hover:text-[#1E1B18] dark:hover:text-[#FAF8F5]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              {failedDeliveriesCount > 0 && (
                <button
                  id="btn-retry-all-failed-webhooks"
                  type="button"
                  disabled={bulkRetrying || Boolean(retryingId)}
                  onClick={handleRetryAllFailed}
                  className="min-h-[36px] px-3.5 py-1.5 rounded-lg border border-[#DFC0C4] dark:border-[#542830] bg-[#FAF1F2] dark:bg-[#29171A] hover:bg-[#F3E1E4] dark:hover:bg-[#381E22] text-[#8B2635] dark:text-[#F3A1AD] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <RotateCcw className={`w-3.5 h-3.5 ${bulkRetrying ? 'animate-spin' : ''}`} />
                  <span>
                    {bulkRetrying
                      ? localize('Reenviando falhas...', 'Retrying failed...', 'Reenviando...')
                      : localize(
                          `Reenviar falhas (${Math.min(failedDeliveriesCount, 10)})`,
                          `Retry failed (${Math.min(failedDeliveriesCount, 10)})`,
                          `Reintentar fallos (${Math.min(failedDeliveriesCount, 10)})`
                        )}
                  </span>
                </button>
              )}
            </div>
          )}

          {visibleDeliveries.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#DFD2BF] dark:border-[#3D3329] p-6 text-center text-xs text-[#665F54] dark:text-[#A89E90]">
              {deliveries.length > 0
                ? localize(
                    'Nenhum registro encontrado neste filtro.',
                    'No deliveries match this filter.',
                    'No hay registros para este filtro.'
                  )
                : localize(
                    'Nenhum disparo registrado ainda. Aprove uma proposta B2B ou envie um teste em um endpoint ativo.',
                    'No deliveries recorded yet. Approve a B2B proposal or send a test ping on an active endpoint.',
                    'Aún no hay entregas registradas.'
                  )}
            </div>
          ) : (
            <div className="overflow-x-auto border border-[#E5DACB] dark:border-[#352C23] rounded-xl">
              <table className="w-full text-left text-xs tabular-nums">
                <thead className="bg-[#FAF7F2] dark:bg-[#221C17] border-b border-[#EDE3D5] dark:border-[#2E251D] text-[11px] font-semibold text-[#665F54] dark:text-[#A89E90]">
                  <tr>
                    <th className="py-2.5 px-3.5">{localize('Data/Hora', 'Time', 'Fecha')}</th>
                    <th className="py-2.5 px-3.5">{localize('Fornecedor', 'Supplier', 'Proveedor')}</th>
                    <th className="py-2.5 px-3.5">{localize('Evento', 'Event', 'Evento')}</th>
                    <th className="py-2.5 px-3.5">{localize('Proposta', 'Proposal', 'Propuesta')}</th>
                    <th className="py-2.5 px-3.5 text-right">{localize('HTTP / Latência', 'HTTP / Latency', 'HTTP / Latencia')}</th>
                    <th className="py-2.5 px-3.5">{localize('Status', 'Status', 'Estado')}</th>
                    <th className="py-2.5 px-3.5 text-right">{localize('Ações', 'Actions', 'Acciones')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDE3D5] dark:divide-[#2E251D]">
                  {visibleDeliveries.map((d) => {
                    const isInspected = inspectedDelivery?.id === d.id;
                    return (
                      <tr
                        key={d.id}
                        onClick={() => setInspectedDelivery(isInspected ? null : d)}
                        className={`cursor-pointer transition-colors ${
                          isInspected
                            ? 'bg-[#FAF5EB] dark:bg-[#241E16]'
                            : 'hover:bg-[#FCF9F4] dark:hover:bg-[#201B16]'
                        }`}
                      >
                        <td className="py-2.5 px-3.5 whitespace-nowrap text-[#5C554B] dark:text-[#B5AB9D]">
                          {formatShortTime(d.createdAt)}
                        </td>
                        <td className="py-2.5 px-3.5 font-medium text-[#1E1B18] dark:text-[#FAF8F5]">
                          {d.supplierName}
                          {d.attemptNumber && d.attemptNumber > 1 && (
                            <span className="ml-1.5 text-[10.5px] font-normal text-[#7A7265] dark:text-[#9E9587]">
                              · #{d.attemptNumber}
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3.5 text-[#5C554B] dark:text-[#B5AB9D]">
                          {eventLabel(d.event)}
                        </td>
                        <td className="py-2.5 px-3.5 font-mono text-[11px] text-[#3D362D] dark:text-[#E6DDD0]">
                          {d.proposalCodigo}
                          {d.orderNumber ? ` · ${d.orderNumber}` : ''}
                        </td>
                        <td className="py-2.5 px-3.5 text-right font-mono text-[11px] text-[#5C554B] dark:text-[#B5AB9D]">
                          {d.httpStatus > 0 ? `HTTP ${d.httpStatus}` : '—'} · {d.latencyMs}ms
                        </td>
                        <td className="py-2.5 px-3.5">
                          <span
                            className={
                              d.status === 'delivered'
                                ? 'text-[#235428] dark:text-[#7FE08A] font-semibold'
                                : 'text-[#8B2635] dark:text-[#F3A1AD] font-semibold'
                            }
                          >
                            {d.status === 'delivered'
                              ? localize('Entregue', 'Delivered', 'Entregado')
                              : localize('Falhou', 'Failed', 'Falló')}
                          </span>
                          {d.errorMessage && (
                            <span className="block text-[10.5px] text-[#7A7265] dark:text-[#9E9587] max-w-[200px] truncate" title={d.errorMessage}>
                              {d.errorMessage}
                            </span>
                          )}
                        </td>
                        <td
                          className="py-2.5 px-3.5 text-right whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setInspectedDelivery(isInspected ? null : d)}
                              title={localize('Inspecionar payload e resposta', 'Inspect payload and response', 'Inspeccionar')}
                              className={`min-h-[34px] px-2.5 py-1 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer ${
                                isInspected
                                  ? 'border-[#8B2635] bg-[#FAF1F2] dark:bg-[#2A1A1D] text-[#8B2635] dark:text-[#F3D78E]'
                                  : 'border-[#DFD2BF] dark:border-[#3A3027] text-[#5C554B] dark:text-[#B5AB9D] hover:text-[#1E1B18] dark:hover:text-[#FAF8F5]'
                              }`}
                            >
                              <Code2 className="w-3.5 h-3.5" />
                              <span className="hidden sm:inline">{localize('Payload', 'Payload', 'Payload')}</span>
                            </button>
                            <button
                              type="button"
                              disabled={retryingId === d.id || bulkRetrying}
                              onClick={() => handleRetryDelivery(d)}
                              title={localize('Reenviar entrega', 'Retry delivery', 'Reenviar')}
                              className={`min-h-[34px] px-2.5 py-1 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-60 ${
                                d.status === 'failed'
                                  ? 'border-[#8B2635] bg-[#8B2635] hover:bg-[#701D2A] text-white'
                                  : 'border-[#DFD2BF] dark:border-[#3A3027] text-[#1E1B18] dark:text-[#FAF8F5] hover:bg-[#EFE7DA] dark:hover:bg-[#2D251E]'
                              }`}
                            >
                              <RotateCcw className={`w-3.5 h-3.5 ${retryingId === d.id ? 'animate-spin' : ''}`} />
                              <span className="hidden sm:inline">
                                {retryingId === d.id
                                  ? localize('Enviando...', 'Retrying...', 'Enviando...')
                                  : localize('Reenviar', 'Retry', 'Reenviar')}
                              </span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Payload & Response Inspector Panel */}
          {inspectedDelivery && (
            <div
              id="webhook-delivery-inspector"
              className="rounded-xl border border-[#D8C5A3] dark:border-[#5C4928] bg-[#FAF7F2] dark:bg-[#171310] p-4 sm:p-5 space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#E5DACB] dark:border-[#2E251D]">
                <div className="space-y-0.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#1E1B18] dark:text-[#FAF8F5]">
                    <Code2 className="w-4 h-4 text-[#8B2635] dark:text-[#F3D78E] shrink-0" />
                    <span>{localize('Inspetor de Entrega', 'Delivery Inspector', 'Inspector de Entrega')}</span>
                    <span className="font-mono text-[11px] font-normal text-[#6E6659] dark:text-[#A89E90]">
                      {inspectedDelivery.id}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#665F54] dark:text-[#A89E90] tabular-nums">
                    {inspectedDelivery.supplierName} · {eventLabel(inspectedDelivery.event)} ·{' '}
                    {localize('Tentativa', 'Attempt', 'Intento')} #{inspectedDelivery.attemptNumber || 1}
                    {inspectedDelivery.retryOfDeliveryId
                      ? ` (${localize('reenvio de', 'retry of', 'reenvío de')} ${inspectedDelivery.retryOfDeliveryId})`
                      : ''}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={retryingId === inspectedDelivery.id}
                    onClick={() => handleRetryDelivery(inspectedDelivery)}
                    className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-[#8B2635] hover:bg-[#701D2A] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    <RotateCcw className={`w-3.5 h-3.5 ${retryingId === inspectedDelivery.id ? 'animate-spin' : ''}`} />
                    <span>{localize('Reenviar agora', 'Retry now', 'Reenviar ahora')}</span>
                  </button>
                  <button
                    type="button"
                    aria-label={localize('Fechar inspetor', 'Close inspector', 'Cerrar')}
                    onClick={() => setInspectedDelivery(null)}
                    className="min-h-[36px] w-[36px] rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] text-[#665F54] dark:text-[#A89E90] hover:text-[#1E1B18] dark:hover:text-[#FAF8F5] inline-flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#1E1B18] dark:text-[#FAF8F5]">
                      {localize('Payload JSON enviado', 'Sent JSON Payload', 'Payload JSON enviado')}
                    </span>
                    {inspectedDelivery.payloadSnapshot && (
                      <button
                        type="button"
                        onClick={() =>
                          copyText('inspect_payload', formatJsonPretty(inspectedDelivery.payloadSnapshot))
                        }
                        className="text-[11px] font-medium text-[#8B2635] dark:text-[#F3D78E] hover:underline inline-flex items-center gap-1 cursor-pointer"
                      >
                        {copiedKey === 'inspect_payload' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedKey === 'inspect_payload' ? localize('Copiado', 'Copied', 'Copiado') : localize('Copiar', 'Copy', 'Copiar')}</span>
                      </button>
                    )}
                  </div>
                  <pre className="rounded-lg border border-[#E5DACB] dark:border-[#352C23] bg-white dark:bg-[#120F0D] p-3 text-[11px] font-mono text-[#2F2A24] dark:text-[#E6DDD0] overflow-x-auto max-h-[260px] leading-relaxed">
                    {formatJsonPretty(inspectedDelivery.payloadSnapshot)}
                  </pre>
                </div>

                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <span className="font-semibold text-xs text-[#1E1B18] dark:text-[#FAF8F5] block">
                      {localize('Cabeçalhos enviados', 'Request Headers', 'Encabezados enviados')}
                    </span>
                    <div className="rounded-lg border border-[#E5DACB] dark:border-[#352C23] bg-white dark:bg-[#120F0D] p-3 text-[11px] font-mono text-[#3D362D] dark:text-[#D9D0C3] space-y-1 break-all">
                      <div><span className="text-[#7A7265]">X-Talcha-Event:</span> {inspectedDelivery.event}</div>
                      <div><span className="text-[#7A7265]">X-Talcha-Delivery-Id:</span> {inspectedDelivery.id}</div>
                      <div><span className="text-[#7A7265]">X-Talcha-Attempt:</span> {inspectedDelivery.attemptNumber || 1}</div>
                      <div><span className="text-[#7A7265]">X-Talcha-Timestamp:</span> {inspectedDelivery.createdAt}</div>
                      <div>
                        <span className="text-[#7A7265]">X-Talcha-Signature-256:</span>{' '}
                        {inspectedDelivery.signaturePreview || 'sha256=••••'}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <span className="font-semibold text-xs text-[#1E1B18] dark:text-[#FAF8F5] block">
                      {localize('Resposta do endpoint', 'Endpoint Response', 'Respuesta del endpoint')}
                    </span>
                    <div className="rounded-lg border border-[#E5DACB] dark:border-[#352C23] bg-white dark:bg-[#120F0D] p-3 text-[11px] font-mono text-[#3D362D] dark:text-[#D9D0C3] max-h-[120px] overflow-auto whitespace-pre-wrap break-words">
                      <div className="mb-1 text-[#7A7265]">
                        {inspectedDelivery.httpStatus > 0
                          ? `HTTP ${inspectedDelivery.httpStatus} · ${inspectedDelivery.latencyMs}ms`
                          : localize(`Erro de conexão · ${inspectedDelivery.latencyMs}ms`, `Connection error · ${inspectedDelivery.latencyMs}ms`, `Error de conexión`)}
                      </div>
                      {inspectedDelivery.responseSnippet ||
                        inspectedDelivery.errorMessage ||
                        localize('(sem corpo de resposta)', '(empty response body)', '(sin cuerpo de respuesta)')}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB: PAYLOAD & SIGNING */}
      {tab === 'payload' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-[#1E1B18] dark:text-[#FAF8F5]">
                {localize('Exemplo de payload (JSON)', 'Sample payload (JSON)', 'Ejemplo de payload (JSON)')}
              </span>
              <button
                type="button"
                onClick={() => copyText('payload', SAMPLE_PAYLOAD)}
                className="text-[11px] font-medium text-[#8B2635] dark:text-[#F3D78E] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                {copiedKey === 'payload' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                <span>{copiedKey === 'payload' ? localize('Copiado', 'Copied', 'Copiado') : localize('Copiar', 'Copy', 'Copiar')}</span>
              </button>
            </div>
            <pre className="rounded-xl border border-[#E5DACB] dark:border-[#352C23] bg-[#FAF7F2] dark:bg-[#14110E] p-3.5 text-[11px] font-mono text-[#2F2A24] dark:text-[#E6DDD0] overflow-x-auto leading-relaxed">
              {SAMPLE_PAYLOAD}
            </pre>
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-[#1E1B18] dark:text-[#FAF8F5]">
                {localize('Validação HMAC-SHA256 (Node.js)', 'HMAC-SHA256 verification (Node.js)', 'Verificación HMAC-SHA256')}
              </span>
              <button
                type="button"
                onClick={() => copyText('verify', SAMPLE_VERIFY_JS)}
                className="text-[11px] font-medium text-[#8B2635] dark:text-[#F3D78E] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                {copiedKey === 'verify' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                <span>{copiedKey === 'verify' ? localize('Copiado', 'Copied', 'Copiado') : localize('Copiar', 'Copy', 'Copiar')}</span>
              </button>
            </div>
            <pre className="rounded-xl border border-[#E5DACB] dark:border-[#352C23] bg-[#FAF7F2] dark:bg-[#14110E] p-3.5 text-[11px] font-mono text-[#2F2A24] dark:text-[#E6DDD0] overflow-x-auto leading-relaxed">
              {SAMPLE_VERIFY_JS}
            </pre>
            <p className="text-[11px] text-[#665F54] dark:text-[#A89E90]">
              {localize(
                'Cabeçalhos enviados: X-Talcha-Event, X-Talcha-Delivery-Id, X-Talcha-Timestamp e X-Talcha-Signature-256.',
                'Headers sent: X-Talcha-Event, X-Talcha-Delivery-Id, X-Talcha-Timestamp, and X-Talcha-Signature-256.',
                'Encabezados: X-Talcha-Event, X-Talcha-Delivery-Id, X-Talcha-Timestamp y X-Talcha-Signature-256.'
              )}
            </p>
          </div>
        </div>
      )}
    </section>
  );
}
