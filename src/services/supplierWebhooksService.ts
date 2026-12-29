/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type SupplierWebhookEvent =
  | 'proposal_approved'
  | 'order_converted'
  | 'revision_requested'
  | 'blend_restock_alert'
  | 'seasonal_alert_triggered';

export type WebhookDeliveryEvent = SupplierWebhookEvent | 'test_ping';

export interface SupplierWebhookRecord {
  id: string;
  uid: string;
  ownerId: string;
  supplierName: string;
  endpointUrl: string;
  events: SupplierWebhookEvent[];
  enabled: boolean;
  secretHint: string;
  secretSource?: 'auto' | 'custom';
  description?: string;
  lastTriggeredAt?: string | null;
  lastStatusCode?: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface WebhookDeliveryRecord {
  id: string;
  uid: string;
  ownerId: string;
  webhookId: string;
  supplierName: string;
  event: WebhookDeliveryEvent;
  proposalId: string;
  proposalCodigo: string;
  orderNumber?: string;
  status: 'delivered' | 'failed' | 'skipped';
  httpStatus: number;
  latencyMs: number;
  attemptNumber?: number;
  retryOfDeliveryId?: string;
  signaturePreview?: string;
  payloadSnapshot?: string;
  responseSnippet?: string;
  errorMessage?: string;
  createdAt: string;
}

export interface WebhookProposalPayload {
  id: string;
  codigo: string;
  titulo: string;
  estabelecimento: string;
  segmento?: string;
  valorMensalEstimado?: number;
  margemBrutaPct?: number;
  xicarasDia?: number;
  blends?: string[];
  aprovadoPorNome?: string;
  aprovadoPorCargo?: string;
  numeroPedidoCompra?: string;
  orderNumber?: string;
  decisaoEm?: string;
  decisaoNota?: string;
}

function getBridge(): any {
  return (globalThis as any).__TALCHA_DASHBOARD_BRIDGE__ || null;
}

export async function getAuthBearerToken(): Promise<string | null> {
  try {
    const authUser = getBridge()?.firebase?.auth?.currentUser;
    if (!authUser || typeof authUser.getIdToken !== 'function') return null;
    return await authUser.getIdToken();
  } catch {
    return null;
  }
}

export async function mirrorWebhookToFirestore(webhook: SupplierWebhookRecord): Promise<void> {
  const fb = getBridge()?.firebase;
  const authUser = fb?.auth?.currentUser;
  if (!fb?.db || !fb?.doc || !fb?.setDoc || !fb?.serverTimestamp || !authUser?.emailVerified) {
    return;
  }
  const uid = String(authUser.uid || '')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 128);
  if (!uid || webhook.ownerId !== uid) return;

  try {
    const ref = fb.doc(fb.db, 'supplier_webhooks', webhook.id);
    const payload: Record<string, any> = {
      id: webhook.id,
      uid,
      ownerId: uid,
      supplierName: webhook.supplierName.slice(0, 120),
      endpointUrl: webhook.endpointUrl.slice(0, 500),
      events: webhook.events.slice(0, 5),
      enabled: Boolean(webhook.enabled),
      secretHint: String(webhook.secretHint || '').slice(0, 32),
      secretSource: webhook.secretSource === 'custom' ? 'custom' : 'auto',
      createdAt: fb.serverTimestamp(),
      updatedAt: fb.serverTimestamp(),
    };
    if (webhook.description) payload.description = webhook.description.slice(0, 240);
    if (webhook.lastTriggeredAt) payload.lastTriggeredAt = webhook.lastTriggeredAt.slice(0, 40);
    if (typeof webhook.lastStatusCode === 'number') {
      payload.lastStatusCode = Math.max(0, Math.min(599, Math.round(webhook.lastStatusCode)));
    }
    await fb.setDoc(ref, payload);
  } catch {
    // Server store remains authoritative if Firestore mirror fails transiently
  }
}

export async function mirrorDeliveryToFirestore(delivery: WebhookDeliveryRecord): Promise<void> {
  const fb = getBridge()?.firebase;
  const authUser = fb?.auth?.currentUser;
  if (!fb?.db || !fb?.doc || !fb?.setDoc || !fb?.serverTimestamp || !authUser?.emailVerified) {
    return;
  }
  const uid = String(authUser.uid || '')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 128);
  if (!uid || delivery.ownerId !== uid) return;

  try {
    const safeId = String(delivery.id || '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
    const safeWhId = String(delivery.webhookId || '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
    const safePropId = String(delivery.proposalId || 'ping_test')
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 128);
    if (!safeId || !safeWhId || !safePropId) return;

    const payload: Record<string, any> = {
      id: safeId,
      uid,
      ownerId: uid,
      webhookId: safeWhId,
      supplierName: String(delivery.supplierName || 'Fornecedor').slice(0, 120),
      event: delivery.event,
      proposalId: safePropId,
      proposalCodigo: String(delivery.proposalCodigo || 'PROP').slice(0, 40),
      status: delivery.status,
      httpStatus: Math.max(0, Math.min(599, Math.round(delivery.httpStatus || 0))),
      latencyMs: Math.max(0, Math.min(60000, Math.round(delivery.latencyMs || 0))),
      createdAt: fb.serverTimestamp(),
    };
    if (delivery.orderNumber) payload.orderNumber = delivery.orderNumber.slice(0, 40);
    if (delivery.errorMessage) payload.errorMessage = delivery.errorMessage.slice(0, 240);
    await fb.setDoc(fb.doc(fb.db, 'webhook_deliveries', safeId), payload);
  } catch {
    // Non-blocking audit mirror
  }
}

export async function deleteWebhookFromFirestore(webhookId: string): Promise<void> {
  const fb = getBridge()?.firebase;
  const authUser = fb?.auth?.currentUser;
  if (!fb?.db || !fb?.doc || !fb?.deleteDoc || !authUser?.emailVerified) return;
  try {
    await fb.deleteDoc(fb.doc(fb.db, 'supplier_webhooks', webhookId));
  } catch {
    // Non-blocking
  }
}

export async function fetchSupplierWebhooks(): Promise<{
  ok: boolean;
  webhooks: SupplierWebhookRecord[];
  deliveries: WebhookDeliveryRecord[];
  error?: string;
}> {
  const token = await getAuthBearerToken();
  if (!token) {
    return { ok: false, webhooks: [], deliveries: [], error: 'Faça login para gerenciar webhooks.' };
  }
  try {
    const res = await fetch('/api/webhooks/supplier', {
      method: 'GET',
      headers: { Authorization: `Bearer ${token}` },
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { ok: false, webhooks: [], deliveries: [], error: json?.error || 'Erro ao carregar webhooks.' };
    }
    return {
      ok: true,
      webhooks: Array.isArray(json.webhooks) ? json.webhooks : [],
      deliveries: Array.isArray(json.deliveries) ? json.deliveries : [],
    };
  } catch {
    return { ok: false, webhooks: [], deliveries: [], error: 'Falha de conexão ao buscar webhooks.' };
  }
}

export async function createOrUpdateSupplierWebhook(input: {
  id?: string;
  supplierName: string;
  endpointUrl: string;
  events: SupplierWebhookEvent[];
  enabled?: boolean;
  description?: string;
  secretMode?: 'auto' | 'custom';
  secretToken?: string;
}): Promise<{
  ok: boolean;
  webhook?: SupplierWebhookRecord;
  signingSecret?: string;
  error?: string;
}> {
  const token = await getAuthBearerToken();
  if (!token) {
    return { ok: false, error: 'Sessão expirada. Faça login novamente.' };
  }
  try {
    const res = await fetch('/api/webhooks/supplier', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(input),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.webhook) {
      return { ok: false, error: json?.error || 'Não foi possível salvar o webhook.' };
    }
    await mirrorWebhookToFirestore(json.webhook);
    return { ok: true, webhook: json.webhook, signingSecret: json.signingSecret };
  } catch {
    return { ok: false, error: 'Erro de rede ao salvar webhook.' };
  }
}

export async function patchSupplierWebhook(
  id: string,
  patch: Partial<{
    supplierName: string;
    endpointUrl: string;
    events: SupplierWebhookEvent[];
    enabled: boolean;
    description: string;
    rotateSecret: boolean;
    secretMode: 'auto' | 'custom';
    secretToken: string;
  }>
): Promise<{
  ok: boolean;
  webhook?: SupplierWebhookRecord;
  signingSecret?: string;
  error?: string;
}> {
  const token = await getAuthBearerToken();
  if (!token) return { ok: false, error: 'Sessão expirada.' };
  try {
    const res = await fetch(`/api/webhooks/supplier/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(patch),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.webhook) {
      return { ok: false, error: json?.error || 'Não foi possível atualizar o webhook.' };
    }
    await mirrorWebhookToFirestore(json.webhook);
    return { ok: true, webhook: json.webhook, signingSecret: json.signingSecret };
  } catch {
    return { ok: false, error: 'Erro de rede ao atualizar webhook.' };
  }
}

export async function deleteSupplierWebhook(id: string): Promise<{ ok: boolean; error?: string }> {
  const token = await getAuthBearerToken();
  if (!token) return { ok: false, error: 'Sessão expirada.' };
  try {
    const res = await fetch(`/api/webhooks/supplier/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { ok: false, error: json?.error || 'Não foi possível remover o webhook.' };
    }
    await deleteWebhookFromFirestore(id);
    return { ok: true };
  } catch {
    return { ok: false, error: 'Erro de rede ao remover webhook.' };
  }
}

export async function sendTestSupplierWebhook(
  id: string,
  establishmentName?: string
): Promise<{
  ok: boolean;
  delivery?: WebhookDeliveryRecord;
  error?: string;
}> {
  const token = await getAuthBearerToken();
  if (!token) return { ok: false, error: 'Sessão expirada.' };
  try {
    const res = await fetch(`/api/webhooks/supplier/${encodeURIComponent(id)}/test`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ establishmentName }),
    });
    const json = await res.json().catch(() => ({}));
    const delivery: WebhookDeliveryRecord | undefined = json?.delivery;
    if (delivery) {
      await mirrorDeliveryToFirestore(delivery);
      try {
        window.dispatchEvent(
          new CustomEvent('talcha_webhook_dispatched', {
            detail: { deliveries: [delivery], event: 'test_ping' },
          })
        );
      } catch {
        // ignore
      }
    }
    if (!res.ok && !delivery) {
      return { ok: false, error: json?.error || 'Falha ao enviar teste.' };
    }
    return {
      ok: Boolean(json?.success),
      delivery,
      error: delivery && delivery.status !== 'delivered' ? delivery.errorMessage : json?.error,
    };
  } catch {
    return { ok: false, error: 'Erro de rede ao enviar teste.' };
  }
}

export async function dispatchSupplierWebhookEvent(params: {
  event: SupplierWebhookEvent;
  proposal: WebhookProposalPayload;
  force?: boolean;
}): Promise<{
  ok: boolean;
  deliveries: WebhookDeliveryRecord[];
  skippedCount: number;
  matchedCount: number;
  error?: string;
}> {
  const token = await getAuthBearerToken();
  if (!token) {
    return { ok: false, deliveries: [], skippedCount: 0, matchedCount: 0, error: 'Sem sessão ativa.' };
  }
  try {
    const res = await fetch('/api/webhooks/dispatch', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(params),
    });
    const json = await res.json().catch(() => ({}));
    const deliveries: WebhookDeliveryRecord[] = Array.isArray(json.deliveries) ? json.deliveries : [];
    if (deliveries.length > 0) {
      await Promise.allSettled(deliveries.map((d) => mirrorDeliveryToFirestore(d)));
      try {
        window.dispatchEvent(
          new CustomEvent('talcha_webhook_dispatched', {
            detail: {
              deliveries,
              event: params.event,
              proposalCodigo: params.proposal.codigo,
            },
          })
        );
      } catch {
        // ignore
      }
    }
    return {
      ok: res.ok,
      deliveries,
      skippedCount: Number(json.skippedCount || 0),
      matchedCount: Number(json.matchedCount || 0),
      error: res.ok ? undefined : json?.error,
    };
  } catch {
    return {
      ok: false,
      deliveries: [],
      skippedCount: 0,
      matchedCount: 0,
      error: 'Erro de conexão ao disparar webhook.',
    };
  }
}

export async function retrySupplierWebhookDelivery(
  deliveryId: string
): Promise<{
  ok: boolean;
  delivery?: WebhookDeliveryRecord;
  error?: string;
}> {
  const token = await getAuthBearerToken();
  if (!token) return { ok: false, error: 'Sessão expirada. Faça login novamente.' };
  try {
    const res = await fetch(
      `/api/webhooks/deliveries/${encodeURIComponent(deliveryId)}/retry`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      }
    );
    const json = await res.json().catch(() => ({}));
    const delivery: WebhookDeliveryRecord | undefined = json?.delivery;
    if (delivery) {
      await mirrorDeliveryToFirestore(delivery);
      try {
        window.dispatchEvent(
          new CustomEvent('talcha_webhook_dispatched', {
            detail: { deliveries: [delivery], event: delivery.event },
          })
        );
      } catch {
        // ignore
      }
    }
    if (!res.ok && !delivery) {
      return { ok: false, error: json?.error || 'Não foi possível reenviar a entrega.' };
    }
    return {
      ok: Boolean(json?.success),
      delivery,
      error: delivery && delivery.status !== 'delivered' ? delivery.errorMessage : json?.error,
    };
  } catch {
    return { ok: false, error: 'Erro de rede ao reenviar webhook.' };
  }
}

export async function dispatchSharedProposalWebhook(shareId: string): Promise<void> {
  if (!shareId || !/^[a-zA-Z0-9_-]{8,128}$/.test(shareId)) return;
  try {
    await fetch('/api/webhooks/dispatch-shared', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ shareId }),
    });
  } catch {
    // Non-blocking buyer approval notification
  }
}
