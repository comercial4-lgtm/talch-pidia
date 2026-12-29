/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { MESES_SAZONALIDADE_PT, type MesSazonalidadePt } from './lembretesPushService';
import { getAuthBearerToken, mirrorDeliveryToFirestore, type WebhookDeliveryRecord } from './supplierWebhooksService';

export type BlendRestockCadence = 'critico' | 'semanal' | 'mensal';
export type BlendThresholdDays = 7 | 14 | 21 | 30;
export type BlendLeadDays = 0 | 7 | 14;
export type BlendFcmTopic = 'seasonal_stock_restock' | 'new_blend_launches';
export type BlendWebhookStatus = 'delivered' | 'failed' | 'skipped';

export interface BlendPushRuleDoc {
  id: string;
  uid: string;
  ownerId: string;
  blendId: string;
  blendName: string;
  autoRestockEnabled: boolean;
  thresholdDays: BlendThresholdDays;
  suggestedTins: number;
  restockCadence: BlendRestockCadence;
  seasonalAlertEnabled: boolean;
  seasonalMonth: MesSazonalidadePt;
  seasonalLeadDays: BlendLeadDays;
  fcmTopic: BlendFcmTopic;
  webhookAlertEnabled: boolean;
  lastWebhookAt?: string;
  lastWebhookStatus?: BlendWebhookStatus;
  updatedAt: string;
}

export interface BlendRuleUpsertInput {
  blendId: string;
  blendName: string;
  autoRestockEnabled: boolean;
  thresholdDays: BlendThresholdDays;
  suggestedTins: number;
  restockCadence: BlendRestockCadence;
  seasonalAlertEnabled: boolean;
  seasonalMonth: MesSazonalidadePt;
  seasonalLeadDays: BlendLeadDays;
  fcmTopic: BlendFcmTopic;
  webhookAlertEnabled: boolean;
  lastWebhookAt?: string;
  lastWebhookStatus?: BlendWebhookStatus;
}

const COLLECTION = 'blend_push_rules';
const STORAGE_PREFIX = 'talchapidia_blend_push_rules_v1_';

function getBridge(): any {
  return (globalThis as any).__TALCHA_DASHBOARD_BRIDGE__ || null;
}

function sanitizeId(raw: unknown, maxLen = 128): string {
  return String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, maxLen);
}

function sanitizeBlendId(raw: unknown): string {
  return String(raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export function buildBlendRuleDocId(uid: string, blendId: string): string {
  const safeUid = sanitizeId(uid, 44);
  const safeBlend = sanitizeBlendId(blendId).slice(0, 80);
  const raw = `${safeUid}_${safeBlend}`.slice(0, 128);
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_');
}

function toIso(value: any): string {
  if (!value) return new Date().toISOString();
  if (typeof value === 'string') return value.slice(0, 40);
  if (typeof value?.toDate === 'function') {
    try {
      return value.toDate().toISOString();
    } catch {}
  }
  if (typeof value?.seconds === 'number') {
    return new Date(value.seconds * 1000).toISOString();
  }
  return new Date().toISOString();
}

function normalizeThreshold(v: unknown): BlendThresholdDays {
  const n = Number(v);
  if (n === 7 || n === 14 || n === 21 || n === 30) return n;
  return 14;
}

function normalizeLead(v: unknown): BlendLeadDays {
  const n = Number(v);
  if (n === 0 || n === 7 || n === 14) return n;
  return 7;
}

function normalizeCadence(v: unknown): BlendRestockCadence {
  if (v === 'critico' || v === 'semanal' || v === 'mensal') return v;
  return 'critico';
}

function normalizeMonth(v: unknown): MesSazonalidadePt {
  if (typeof v === 'string' && (MESES_SAZONALIDADE_PT as readonly string[]).includes(v)) {
    return v as MesSazonalidadePt;
  }
  return 'Maio';
}

function normalizeTopic(v: unknown): BlendFcmTopic {
  return v === 'new_blend_launches' ? 'new_blend_launches' : 'seasonal_stock_restock';
}

function normalizeStatus(v: unknown): BlendWebhookStatus | undefined {
  if (v === 'delivered' || v === 'failed' || v === 'skipped') return v;
  return undefined;
}

function readLocalCache(uid?: string | null): Record<string, BlendPushRuleDoc> {
  const key = `${STORAGE_PREFIX}${sanitizeId(uid) || 'guest'}`;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeLocalCache(uid: string | null | undefined, map: Record<string, BlendPushRuleDoc>) {
  const key = `${STORAGE_PREFIX}${sanitizeId(uid) || 'guest'}`;
  try {
    localStorage.setItem(key, JSON.stringify(map));
    window.dispatchEvent(new CustomEvent('talcha_blend_push_rules_updated', { detail: { uid, rules: map } }));
  } catch {}
}

export function subscribeBlendPushRules(params: {
  uid?: string | null;
  isAdmin?: boolean;
  onUpdate: (rulesByBlendId: Record<string, BlendPushRuleDoc>, syncedFromCloud: boolean) => void;
}): () => void {
  const safeUid = sanitizeId(params.uid);
  const localMap = readLocalCache(safeUid);
  params.onUpdate(localMap, false);

  const fb = getBridge()?.firebase;
  if (!fb?.db || !fb?.collection || !fb?.query || !fb?.where || !fb?.limit || !fb?.onSnapshot || !safeUid) {
    return () => {};
  }

  try {
    const baseCol = fb.collection(fb.db, COLLECTION);
    const q = params.isAdmin
      ? fb.query(baseCol, fb.limit(120))
      : fb.query(baseCol, fb.where('ownerId', '==', safeUid), fb.limit(80));

    return fb.onSnapshot(
      q,
      (snap: any) => {
        const merged: Record<string, BlendPushRuleDoc> = { ...readLocalCache(safeUid) };
        if (snap && Array.isArray(snap.docs)) {
          for (const docSnap of snap.docs) {
            const d = docSnap.data?.() || {};
            const blendId = sanitizeBlendId(d.blendId || d.id);
            if (!blendId) continue;
            const lastStatus = normalizeStatus(d.lastWebhookStatus);
            merged[blendId] = {
              id: sanitizeId(d.id || docSnap.id),
              uid: sanitizeId(d.uid || safeUid),
              ownerId: sanitizeId(d.ownerId || safeUid),
              blendId,
              blendName: String(d.blendName || blendId).slice(0, 120),
              autoRestockEnabled: Boolean(d.autoRestockEnabled),
              thresholdDays: normalizeThreshold(d.thresholdDays),
              suggestedTins: Math.max(1, Math.min(24, Math.round(Number(d.suggestedTins || 4)))),
              restockCadence: normalizeCadence(d.restockCadence),
              seasonalAlertEnabled: Boolean(d.seasonalAlertEnabled),
              seasonalMonth: normalizeMonth(d.seasonalMonth),
              seasonalLeadDays: normalizeLead(d.seasonalLeadDays),
              fcmTopic: normalizeTopic(d.fcmTopic),
              webhookAlertEnabled: Boolean(d.webhookAlertEnabled),
              ...(typeof d.lastWebhookAt === 'string' && d.lastWebhookAt
                ? { lastWebhookAt: d.lastWebhookAt.slice(0, 40) }
                : {}),
              ...(lastStatus ? { lastWebhookStatus: lastStatus } : {}),
              updatedAt: toIso(d.updatedAt),
            };
          }
        }
        writeLocalCache(safeUid, merged);
        params.onUpdate(merged, true);
      },
      (err: any) => {
        console.warn('[Talchá Firestore] Erro ao sincronizar blend_push_rules:', err?.code || err?.message);
      }
    );
  } catch {
    return () => {};
  }
}

export async function saveBlendPushRule(
  input: BlendRuleUpsertInput,
  ctx: { uid?: string | null; emailVerified?: boolean }
): Promise<{ savedToCloud: boolean; rule: BlendPushRuleDoc }> {
  const safeUid = sanitizeId(ctx.uid) || 'guest';
  const blendId = sanitizeBlendId(input.blendId);
  const id = buildBlendRuleDocId(safeUid, blendId);
  const nowIso = new Date().toISOString();

  const normalized: BlendPushRuleDoc = {
    id,
    uid: safeUid,
    ownerId: safeUid,
    blendId,
    blendName: String(input.blendName || blendId).trim().slice(0, 120),
    autoRestockEnabled: Boolean(input.autoRestockEnabled),
    thresholdDays: normalizeThreshold(input.thresholdDays),
    suggestedTins: Math.max(1, Math.min(24, Math.round(Number(input.suggestedTins || 4)))),
    restockCadence: normalizeCadence(input.restockCadence),
    seasonalAlertEnabled: Boolean(input.seasonalAlertEnabled),
    seasonalMonth: normalizeMonth(input.seasonalMonth),
    seasonalLeadDays: normalizeLead(input.seasonalLeadDays),
    fcmTopic: normalizeTopic(input.fcmTopic),
    webhookAlertEnabled: Boolean(input.webhookAlertEnabled),
    ...(input.lastWebhookAt ? { lastWebhookAt: input.lastWebhookAt.slice(0, 40) } : {}),
    ...(input.lastWebhookStatus ? { lastWebhookStatus: input.lastWebhookStatus } : {}),
    updatedAt: nowIso,
  };

  // Persist local cache immediately for instant UI responsiveness
  const currLocal = readLocalCache(ctx.uid);
  currLocal[blendId] = normalized;
  writeLocalCache(ctx.uid, currLocal);

  const fb = getBridge()?.firebase;
  const authUser = fb?.auth?.currentUser;
  if (
    !ctx.emailVerified ||
    !authUser?.uid ||
    !fb?.db ||
    !fb?.doc ||
    !fb?.getDoc ||
    !fb?.setDoc ||
    !fb?.updateDoc ||
    !fb?.serverTimestamp
  ) {
    return { savedToCloud: false, rule: normalized };
  }

  const realUid = sanitizeId(authUser.uid);
  const realId = buildBlendRuleDocId(realUid, blendId);
  const ref = fb.doc(fb.db, COLLECTION, realId);

  const mutableFields: Record<string, any> = {
    blendName: normalized.blendName,
    autoRestockEnabled: normalized.autoRestockEnabled,
    thresholdDays: normalized.thresholdDays,
    suggestedTins: normalized.suggestedTins,
    restockCadence: normalized.restockCadence,
    seasonalAlertEnabled: normalized.seasonalAlertEnabled,
    seasonalMonth: normalized.seasonalMonth,
    seasonalLeadDays: normalized.seasonalLeadDays,
    fcmTopic: normalized.fcmTopic,
    webhookAlertEnabled: normalized.webhookAlertEnabled,
    updatedAt: fb.serverTimestamp(),
  };
  if (normalized.lastWebhookAt) mutableFields.lastWebhookAt = normalized.lastWebhookAt;
  if (normalized.lastWebhookStatus) mutableFields.lastWebhookStatus = normalized.lastWebhookStatus;

  try {
    const snap = await fb.getDoc(ref);
    if (snap && snap.exists?.()) {
      await fb.updateDoc(ref, mutableFields);
    } else {
      await fb.setDoc(ref, {
        id: realId,
        uid: realUid,
        ownerId: realUid,
        blendId,
        ...mutableFields,
        createdAt: fb.serverTimestamp(),
      });
    }
    try {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('talcha_automation_rules_dirty', { detail: { source: 'blend_push_rules', blendId } }));
      }
    } catch {}
    return { savedToCloud: true, rule: { ...normalized, id: realId, uid: realUid, ownerId: realUid } };
  } catch (err: any) {
    console.warn('[Talchá Firestore] Falha ao salvar blend_push_rules:', err?.code || err?.message);
    return { savedToCloud: false, rule: normalized };
  }
}

export async function dispatchBlendAlertWebhook(params: {
  event: 'blend_restock_alert' | 'seasonal_alert_triggered';
  blendId: string;
  blendName: string;
  thresholdDays: BlendThresholdDays;
  suggestedTins: number;
  restockCadence: BlendRestockCadence;
  seasonalMonth: MesSazonalidadePt;
  seasonalLeadDays: BlendLeadDays;
  fcmTopic: BlendFcmTopic;
  establishmentName?: string;
  force?: boolean;
}): Promise<{
  ok: boolean;
  matchedCount: number;
  deliveredCount: number;
  failedCount: number;
  skippedCount: number;
  deliveries: WebhookDeliveryRecord[];
  status: BlendWebhookStatus;
  error?: string;
}> {
  const token = await getAuthBearerToken();
  if (!token) {
    return {
      ok: false,
      matchedCount: 0,
      deliveredCount: 0,
      failedCount: 0,
      skippedCount: 0,
      deliveries: [],
      status: 'skipped',
      error: 'Faça login verificado para disparar webhooks.',
    };
  }
  try {
    const res = await fetch('/api/webhooks/dispatch-blend-alert', {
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
            detail: { deliveries, event: params.event, blendName: params.blendName },
          })
        );
      } catch {}
    }
    const deliveredCount = deliveries.filter((d) => d.status === 'delivered').length;
    const failedCount = deliveries.filter((d) => d.status === 'failed').length;
    const skippedCount = Number(json.skippedCount || 0);
    const matchedCount = Number(json.matchedCount || 0);
    const status: BlendWebhookStatus =
      deliveredCount > 0 ? 'delivered' : failedCount > 0 ? 'failed' : 'skipped';
    return {
      ok: res.ok && failedCount === 0,
      matchedCount,
      deliveredCount,
      failedCount,
      skippedCount,
      deliveries,
      status,
      error: !res.ok ? json?.error : undefined,
    };
  } catch {
    return {
      ok: false,
      matchedCount: 0,
      deliveredCount: 0,
      failedCount: 0,
      skippedCount: 0,
      deliveries: [],
      status: 'failed',
      error: 'Falha de rede ao acionar webhook de reposição.',
    };
  }
}
