/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type AutomationTriggerSource = 'scheduled_server' | 'manual_ui' | 'api_trigger';
export type AutomationRunStatus = 'success' | 'partial' | 'skipped' | 'failed';
export type AutomationIntervalMinutes = 15 | 60 | 360 | 720 | 1440;

export interface AutomationConfig {
  enabled: boolean;
  intervalMinutes: AutomationIntervalMinutes;
  runRestock: boolean;
  runSeasonal: boolean;
  establishmentName: string;
  lastRunAt: string | null;
  nextRunAt: string | null;
  updatedAt: string | null;
}

export interface AutomationRunRecord {
  id: string;
  uid: string;
  ownerId: string;
  triggerSource: AutomationTriggerSource;
  status: AutomationRunStatus;
  dryRun: boolean;
  evaluatedRules: number;
  matchedRestock: number;
  matchedSeasonal: number;
  dispatchedCount: number;
  deliveredCount: number;
  failedCount: number;
  skippedCount: number;
  durationMs: number;
  summary?: string;
  createdAt: string;
  persistedInFirestore?: boolean;
}

export interface AutomationStatusResponse {
  ok: boolean;
  error?: string;
  config?: AutomationConfig;
  syncedCounts?: {
    blendRules: number;
    restockSchedules: number;
    seasonalReminders: number;
    lastSyncedAt: string | null;
  };
  schedulerActive?: boolean;
  tickIntervalSeconds?: number;
  runs?: AutomationRunRecord[];
}

export interface SyncRulesPayload {
  blendRules: Array<{
    blendId: string;
    blendName: string;
    autoRestockEnabled: boolean;
    thresholdDays: number;
    suggestedTins: number;
    restockCadence: 'critico' | 'semanal' | 'mensal';
    seasonalAlertEnabled: boolean;
    seasonalMonth: string;
    seasonalLeadDays: number;
    fcmTopic: 'seasonal_stock_restock' | 'new_blend_launches';
    webhookAlertEnabled: boolean;
    lastWebhookAt?: string;
  }>;
  restockSchedules: Array<{
    id: string;
    name: string;
    dayOfMonth: number;
    coverDays: number;
    totalTins: number;
    blendNames: string[];
    enabled: boolean;
    priority: 'normal' | 'urgente';
    lastRunAt?: string;
  }>;
  seasonalReminders: Array<{
    id: string;
    blendId: string;
    blendName: string;
    scheduledForIso: string;
    topic: 'seasonal_stock_restock' | 'new_blend_launches';
    status: string;
  }>;
}

function getBridge(): any {
  return (globalThis as any).__TALCHA_DASHBOARD_BRIDGE__ || null;
}

function sanitizeId(raw: unknown): string {
  return String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 128);
}

async function getBearerHeaders(): Promise<Record<string, string> | null> {
  const user = getBridge()?.firebase?.auth?.currentUser;
  if (!user || typeof user.getIdToken !== 'function') return null;
  try {
    const token = await user.getIdToken();
    if (!token) return null;
    return {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    };
  } catch {
    return null;
  }
}

export async function fetchAutomationStatus(): Promise<AutomationStatusResponse> {
  const headers = await getBearerHeaders();
  if (!headers) {
    return { ok: false, error: 'Faça login para consultar a rotina automática.' };
  }
  try {
    const resp = await fetch('/api/automation/status', { method: 'GET', headers });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      return { ok: false, error: data?.error || `Erro HTTP ${resp.status}` };
    }
    return {
      ok: true,
      config: data.config,
      syncedCounts: data.syncedCounts,
      schedulerActive: Boolean(data.schedulerActive),
      tickIntervalSeconds: Number(data.tickIntervalSeconds || 60),
      runs: Array.isArray(data.runs) ? data.runs : [],
    };
  } catch {
    return { ok: false, error: 'Não foi possível conectar ao agendador do servidor.' };
  }
}

export async function saveAutomationConfig(patch: {
  enabled: boolean;
  intervalMinutes: AutomationIntervalMinutes;
  runRestock: boolean;
  runSeasonal: boolean;
  establishmentName?: string;
}): Promise<{ ok: boolean; config?: AutomationConfig; error?: string }> {
  const headers = await getBearerHeaders();
  if (!headers) return { ok: false, error: 'Sessão expirada. Entre novamente.' };
  try {
    const resp = await fetch('/api/automation/config', {
      method: 'PUT',
      headers,
      body: JSON.stringify(patch),
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      return { ok: false, error: data?.error || `Erro HTTP ${resp.status}` };
    }
    return { ok: true, config: data.config };
  } catch {
    return { ok: false, error: 'Falha ao salvar agendamento automático.' };
  }
}

export async function syncAutomationRules(
  payload: SyncRulesPayload
): Promise<{ ok: boolean; counts?: AutomationStatusResponse['syncedCounts']; error?: string }> {
  const headers = await getBearerHeaders();
  if (!headers) return { ok: false, error: 'Sessão expirada. Entre novamente.' };
  try {
    const resp = await fetch('/api/automation/sync-rules', {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      return { ok: false, error: data?.error || `Erro HTTP ${resp.status}` };
    }
    return { ok: true, counts: data.syncedCounts };
  } catch {
    return { ok: false, error: 'Falha ao sincronizar regras com o servidor.' };
  }
}

export async function triggerAutomationRunNow(options: {
  dryRun?: boolean;
}): Promise<{ ok: boolean; run?: AutomationRunRecord; config?: AutomationConfig; error?: string }> {
  const headers = await getBearerHeaders();
  if (!headers) return { ok: false, error: 'Sessão expirada. Entre novamente.' };
  try {
    const resp = await fetch('/api/automation/run-now', {
      method: 'POST',
      headers,
      body: JSON.stringify({ dryRun: Boolean(options.dryRun) }),
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      return { ok: false, error: data?.error || `Erro HTTP ${resp.status}` };
    }
    return { ok: true, run: data.run, config: data.config };
  } catch {
    return { ok: false, error: 'Falha ao disparar execução imediata.' };
  }
}

export async function fetchAutomationRunsFromFirestore(params: {
  uid?: string | null;
  isAdmin?: boolean;
  maxDocs?: number;
}): Promise<{ ok: boolean; runs: AutomationRunRecord[]; error?: string }> {
  const fb = getBridge()?.firebase;
  const safeUid = sanitizeId(params.uid);
  if (!fb?.db || !fb?.collection || !fb?.query || !fb?.limit || !fb?.getDocs || !safeUid) {
    return { ok: false, runs: [], error: 'Firestore indisponível.' };
  }
  try {
    const maxDocs = Math.min(50, Math.max(1, params.maxDocs || 30));
    const colRef = fb.collection(fb.db, 'automation_runs');
    const q = params.isAdmin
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
    const runs: AutomationRunRecord[] = [];
    snap?.forEach?.((docSnap: any) => {
      const d = docSnap.data?.() || {};
      const createdAtIso =
        typeof d.createdAt?.toDate === 'function'
          ? d.createdAt.toDate().toISOString()
          : typeof d.createdAt === 'string'
            ? d.createdAt
            : new Date().toISOString();
      runs.push({
        id: sanitizeId(d.id || docSnap.id),
        uid: sanitizeId(d.uid),
        ownerId: sanitizeId(d.ownerId),
        triggerSource:
          d.triggerSource === 'scheduled_server' ||
          d.triggerSource === 'manual_ui' ||
          d.triggerSource === 'api_trigger'
            ? d.triggerSource
            : 'manual_ui',
        status:
          d.status === 'success' ||
          d.status === 'partial' ||
          d.status === 'skipped' ||
          d.status === 'failed'
            ? d.status
            : 'skipped',
        dryRun: Boolean(d.dryRun),
        evaluatedRules: Number(d.evaluatedRules || 0),
        matchedRestock: Number(d.matchedRestock || 0),
        matchedSeasonal: Number(d.matchedSeasonal || 0),
        dispatchedCount: Number(d.dispatchedCount || 0),
        deliveredCount: Number(d.deliveredCount || 0),
        failedCount: Number(d.failedCount || 0),
        skippedCount: Number(d.skippedCount || 0),
        durationMs: Number(d.durationMs || 0),
        summary: typeof d.summary === 'string' ? d.summary : '',
        createdAt: createdAtIso,
        persistedInFirestore: true,
      });
    });
    runs.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    return { ok: true, runs };
  } catch (err: any) {
    return { ok: false, runs: [], error: String(err?.message || 'Erro ao ler logs do Firestore.') };
  }
}

export async function mirrorAutomationRunToFirestore(params: {
  uid?: string | null;
  emailVerified?: boolean;
  run: AutomationRunRecord;
}): Promise<boolean> {
  const fb = getBridge()?.firebase;
  const safeUid = sanitizeId(params.uid);
  const runId = sanitizeId(params.run?.id);
  if (
    !safeUid ||
    !params.emailVerified ||
    !runId ||
    !fb?.db ||
    !fb?.doc ||
    !fb?.setDoc ||
    !fb?.serverTimestamp
  ) {
    return false;
  }
  const clamp = (n: unknown, max: number) => {
    const v = Math.round(Number(n || 0));
    if (!Number.isFinite(v) || v < 0) return 0;
    return Math.min(max, v);
  };
  try {
    const ref = fb.doc(fb.db, 'automation_runs', runId);
    const payload = {
      id: runId,
      uid: safeUid,
      ownerId: safeUid,
      triggerSource: params.run.triggerSource,
      status: params.run.status,
      dryRun: Boolean(params.run.dryRun),
      evaluatedRules: clamp(params.run.evaluatedRules, 1000),
      matchedRestock: clamp(params.run.matchedRestock, 1000),
      matchedSeasonal: clamp(params.run.matchedSeasonal, 1000),
      dispatchedCount: clamp(params.run.dispatchedCount, 1000),
      deliveredCount: clamp(params.run.deliveredCount, 1000),
      failedCount: clamp(params.run.failedCount, 1000),
      skippedCount: clamp(params.run.skippedCount, 1000),
      durationMs: clamp(params.run.durationMs, 300000),
      summary: String(params.run.summary || '').slice(0, 400),
      createdAt: fb.serverTimestamp(),
    };
    await fb.setDoc(ref, payload);
    return true;
  } catch {
    return false;
  }
}

export async function gatherRulesForServerSync(params: {
  uid?: string | null;
  isAdmin?: boolean;
}): Promise<SyncRulesPayload> {
  const fb = getBridge()?.firebase;
  const safeUid = sanitizeId(params.uid);
  const empty: SyncRulesPayload = {
    blendRules: [],
    restockSchedules: [],
    seasonalReminders: [],
  };
  if (!fb?.db || !fb?.collection || !fb?.query || !fb?.limit || !fb?.getDocs || !safeUid) {
    return empty;
  }

  const readBounded = async (colName: string, maxDocs: number) => {
    try {
      const colRef = fb.collection(fb.db, colName);
      const q = params.isAdmin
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
      const out: any[] = [];
      snap?.forEach?.((docSnap: any) => out.push({ id: docSnap.id, ...(docSnap.data?.() || {}) }));
      return out;
    } catch {
      return [];
    }
  };

  const [rulesRaw, schedulesRaw, remindersRaw] = await Promise.all([
    readBounded('blend_push_rules', 80),
    readBounded('auto_restock_schedules', 40),
    readBounded('seasonal_push_reminders', 40),
  ]);

  return {
    blendRules: rulesRaw
      .map((r) => ({
        blendId: sanitizeId(r.blendId).slice(0, 80),
        blendName: String(r.blendName || '').slice(0, 120),
        autoRestockEnabled: Boolean(r.autoRestockEnabled),
        thresholdDays: [7, 14, 21, 30].includes(Number(r.thresholdDays))
          ? Number(r.thresholdDays)
          : 14,
        suggestedTins: Math.max(1, Math.min(24, Math.round(Number(r.suggestedTins || 4)))),
        restockCadence: (r.restockCadence === 'semanal' || r.restockCadence === 'mensal'
          ? r.restockCadence
          : 'critico') as 'critico' | 'semanal' | 'mensal',
        seasonalAlertEnabled: Boolean(r.seasonalAlertEnabled),
        seasonalMonth: String(r.seasonalMonth || 'Maio').slice(0, 24),
        seasonalLeadDays: [0, 7, 14].includes(Number(r.seasonalLeadDays))
          ? Number(r.seasonalLeadDays)
          : 7,
        fcmTopic: (r.fcmTopic === 'new_blend_launches'
          ? 'new_blend_launches'
          : 'seasonal_stock_restock') as 'seasonal_stock_restock' | 'new_blend_launches',
        webhookAlertEnabled: Boolean(r.webhookAlertEnabled),
        lastWebhookAt:
          typeof r.lastWebhookAt === 'string' ? r.lastWebhookAt.slice(0, 40) : undefined,
      }))
      .filter((r) => r.blendId && r.blendName),
    restockSchedules: schedulesRaw
      .map((s) => ({
        id: sanitizeId(s.id),
        name: String(s.name || 'Agenda mensal').slice(0, 120),
        dayOfMonth: Math.max(1, Math.min(28, Math.round(Number(s.dayOfMonth || 1)))),
        coverDays: Math.max(7, Math.min(90, Math.round(Number(s.coverDays || 30)))),
        totalTins: Math.max(1, Math.min(500, Math.round(Number(s.totalTins || 4)))),
        blendNames: Array.isArray(s.blendNames)
          ? s.blendNames.slice(0, 20).map((b: unknown) => String(b || '').slice(0, 80)).filter(Boolean)
          : [],
        enabled: s.enabled !== false,
        priority: (s.priority === 'urgente' ? 'urgente' : 'normal') as 'normal' | 'urgente',
        lastRunAt: typeof s.lastRunAt === 'string' ? s.lastRunAt.slice(0, 40) : undefined,
      }))
      .filter((s) => s.id),
    seasonalReminders: remindersRaw
      .map((m) => ({
        id: sanitizeId(m.id),
        blendId: sanitizeId(m.blendId || 'custom').slice(0, 80),
        blendName: String(m.blendName || 'Blend sazonal').slice(0, 120),
        scheduledForIso: String(m.scheduledForIso || '').slice(0, 40),
        topic: (m.topic === 'new_blend_launches'
          ? 'new_blend_launches'
          : 'seasonal_stock_restock') as 'seasonal_stock_restock' | 'new_blend_launches',
        status: String(m.status || 'agendado').slice(0, 24),
      }))
      .filter((m) => m.id && m.scheduledForIso),
  };
}

let autoSyncTimer: ReturnType<typeof setTimeout> | null = null;
let autoSyncInFlight = false;

export function scheduleAutomationRulesAutoSync(params: {
  uid?: string | null;
  emailVerified?: boolean;
  isAdmin?: boolean;
  delayMs?: number;
}) {
  if (!params.uid || !params.emailVerified) return;
  if (autoSyncTimer) clearTimeout(autoSyncTimer);
  autoSyncTimer = setTimeout(async () => {
    autoSyncTimer = null;
    if (autoSyncInFlight) return;
    autoSyncInFlight = true;
    try {
      const payload = await gatherRulesForServerSync({
        uid: params.uid,
        isAdmin: params.isAdmin,
      });
      await syncAutomationRules(payload);
    } catch {
      // Silent best-effort background sync; manual button remains available
    } finally {
      autoSyncInFlight = false;
    }
  }, Math.max(400, params.delayMs ?? 1200));
}
