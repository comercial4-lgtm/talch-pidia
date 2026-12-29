/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  collection,
  deleteDoc,
  doc,
  getFirestore,
  initializeFirestore,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { dispatchScheduledSeasonalPush } from './talchaFcm';

export type ReminderTriggerType =
  | 'season_start'
  | 'pre_season_7d'
  | 'mid_season_restock'
  | 'season_ending_7d'
  | 'custom_date';

export type ReminderRecurrence = 'once' | 'weekly' | 'monthly';
export type ReminderScope = 'self' | 'all_partners';
export type ReminderStatus = 'agendado' | 'enviado' | 'cancelado';
export type ReminderTopic = 'seasonal_stock_restock' | 'new_blend_launches';

export const SEASONAL_REMINDER_CONSTRAINTS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  DATE_PATTERN: /^\d{4}-\d{2}-\d{2}$/,
  TIME_PATTERN: /^\d{2}:\d{2}$/,
  MAX_ID_LEN: 128,
  MAX_BLEND_NAME_LEN: 120,
  MAX_SEASON_LABEL_LEN: 80,
  MAX_TITLE_LEN: 120,
  MAX_MESSAGE_LEN: 400,
  MAX_ESTABLISHMENT_LEN: 150,
  MAX_NOTES_LEN: 240,
} as const;

export interface SeasonalBlendWindow {
  id: string;
  blendId: string;
  blendName: string;
  isSeasonal: boolean;
  seasonLabel: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  notes?: string;
  category?: string;
  caffeine?: string;
  imageUrl?: string;
  profileHeadline?: string;
  benefitsText?: string;
  source: 'firestore' | 'default';
}

export interface SeasonalPushReminder {
  id: string;
  uid: string;
  ownerId: string;
  targetScope: ReminderScope;
  blendId: string;
  blendName: string;
  seasonLabel?: string;
  seasonStartDate: string;
  seasonEndDate: string;
  triggerType: ReminderTriggerType;
  scheduledDate: string;
  scheduledTime: string;
  scheduledForIso: string;
  recurrence: ReminderRecurrence;
  title: string;
  message: string;
  topic: ReminderTopic;
  establishmentName?: string;
  status: ReminderStatus;
  dispatchCount: number;
  lastDispatchedAtIso?: string;
  createdAt?: any;
  updatedAt?: any;
  _source?: 'firestore' | 'local';
}

export interface ReminderAuthContext {
  uid?: string | null;
  emailVerified?: boolean;
  isAdmin?: boolean;
  establishmentName?: string;
}

const LOCAL_REMINDERS_PREFIX = 'talcha_seasonal_reminders_v1_';
const DISPATCH_LOCK_PREFIX = 'talcha_reminder_sent_lock_v1_';

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
let standaloneDb: ReturnType<typeof getFirestore> | null = null;

export function getSeasonalStandaloneDb() {
  if (standaloneDb) return standaloneDb;
  try {
    standaloneDb = initializeFirestore(
      app,
      { experimentalForceLongPolling: true },
      firebaseConfig.firestoreDatabaseId
    );
  } catch {
    standaloneDb = getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
  return standaloneDb;
}

function getBridge(): any {
  return (globalThis as any).__TALCHA_DASHBOARD_BRIDGE__ || null;
}

export function sanitizeId(raw: string, fallback = 'item'): string {
  const clean = String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, SEASONAL_REMINDER_CONSTRAINTS.MAX_ID_LEN);
  return clean || fallback;
}

export function sanitizeText(raw: string | undefined | null, max: number, fallback = ''): string {
  const s = String(raw || '').replace(/[\r\n\t]+/g, ' ').trim();
  if (!s) return fallback;
  return s.slice(0, max);
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatLocalDate(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function formatLocalTime(date: Date): string {
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

export function addDaysToDateStr(dateStr: string, days: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) return formatLocalDate(new Date(Date.now() + days * 86400000));
  const d = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 9, 0, 0, 0);
  d.setDate(d.getDate() + days);
  return formatLocalDate(d);
}

export function addMonthsToDateStr(dateStr: string, months: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) return formatLocalDate(new Date());
  const d = new Date(Number(match[1]), Number(match[2]) - 1 + months, Number(match[3]), 9, 0, 0, 0);
  return formatLocalDate(d);
}

export function combineDateTimeToIso(dateStr: string, timeStr: string): string {
  const dm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  const tm = /^(\d{2}):(\d{2})$/.exec(timeStr);
  if (!dm || !tm) return new Date(Date.now() + 60000).toISOString();
  const local = new Date(
    Number(dm[1]),
    Number(dm[2]) - 1,
    Number(dm[3]),
    Number(tm[1]),
    Number(tm[2]),
    0,
    0
  );
  if (Number.isNaN(local.getTime())) return new Date(Date.now() + 60000).toISOString();
  return local.toISOString();
}

export function isValidYmd(val: string): boolean {
  return SEASONAL_REMINDER_CONSTRAINTS.DATE_PATTERN.test(val);
}

export function isValidHm(val: string): boolean {
  return SEASONAL_REMINDER_CONSTRAINTS.TIME_PATTERN.test(val);
}

export function buildDefaultSeasonalBlends(referenceNow = new Date()): SeasonalBlendWindow[] {
  const year = referenceNow.getFullYear();
  const nextYear = year + 1;
  const todayStr = formatLocalDate(referenceNow);
  const plus15 = addDaysToDateStr(todayStr, 15);
  const plus75 = addDaysToDateStr(todayStr, 75);
  const plus30 = addDaysToDateStr(todayStr, 30);
  const plus120 = addDaysToDateStr(todayStr, 120);

  return [
    {
      id: 'cherry-rose',
      blendId: 'cherry-rose',
      blendName: 'Cherry Rose (Chá Verde & Flor de Cerejeira)',
      isSeasonal: true,
      seasonLabel: 'Safra Primavera · Lote Floral Limitado',
      startDate: todayStr,
      endDate: plus75,
      notes: 'Sencha japonês de alta procura em brunch e confeitaria fina. Ideal antecipar estoque 7 dias antes.',
      source: 'default',
    },
    {
      id: 'doce-amendoa',
      blendId: 'doce-amendoa',
      blendName: 'Doce Amêndoa (Maçã, Canela & Amêndoas)',
      isSeasonal: true,
      seasonLabel: 'Edição Festiva & Conforto',
      startDate: plus15,
      endDate: plus120,
      notes: 'Infusão rubi aveludada de maior saída em cartas noturnas e sobremesas sazonais.',
      source: 'default',
    },
    {
      id: 'vermelho-intenso',
      blendId: 'vermelho-intenso',
      blendName: 'Vermelho Intenso (Hibisco & Frutas Vermelhas)',
      isSeasonal: true,
      seasonLabel: `Safra Verão & Coquetelaria ${year}/${String(nextYear).slice(-2)}`,
      startDate: todayStr,
      endDate: plus120,
      notes: 'Base principal para iced teas e drinks autorais sem álcool em rooftops e hotéis.',
      source: 'default',
    },
    {
      id: 'gengibre-fresh',
      blendId: 'gengibre-fresh',
      blendName: 'Gengibre Fresh (Gengibre, Hortelã & Capim-Limão)',
      isSeasonal: true,
      seasonLabel: 'Temporada Digestiva & Bem-Estar',
      startDate: addDaysToDateStr(todayStr, 7),
      endDate: plus75,
      notes: 'Alta rotação em menus degustação e almoços executivos.',
      source: 'default',
    },
    {
      id: 'earl-grey',
      blendId: 'earl-grey',
      blendName: 'Earl Grey Especial (Ceilão & Bergamota)',
      isSeasonal: true,
      seasonLabel: 'Colheita Alta Altitude Ceilão',
      startDate: todayStr,
      endDate: addDaysToDateStr(todayStr, 90),
      notes: 'Colheita sazonal selecionada com óleo natural prensado a frio de bergamota.',
      source: 'default',
    },
    {
      id: 'rooibos-equilibrio',
      blendId: 'rooibos-equilibrio',
      blendName: 'Rooibos Equilíbrio (Cederberg Sem Cafeína)',
      isSeasonal: true,
      seasonLabel: 'Colheita Sul-Africana Limitada',
      startDate: plus30,
      endDate: plus120,
      notes: 'Colheita anual de Cederberg ideal para serviço noturno e room service 5 estrelas.',
      source: 'default',
    },
  ];
}

export function computePresetScheduleDate(
  blend: SeasonalBlendWindow,
  triggerType: ReminderTriggerType
): { date: string; time: string } {
  const defaultTime = '09:00';
  const nowDate = formatLocalDate(new Date());

  let target = blend.startDate;
  if (triggerType === 'pre_season_7d') {
    target = addDaysToDateStr(blend.startDate, -7);
  } else if (triggerType === 'season_start') {
    target = blend.startDate;
  } else if (triggerType === 'mid_season_restock') {
    const s = new Date(`${blend.startDate}T09:00:00`).getTime();
    const e = new Date(`${blend.endDate}T09:00:00`).getTime();
    if (!Number.isNaN(s) && !Number.isNaN(e) && e >= s) {
      target = formatLocalDate(new Date(Math.round((s + e) / 2)));
    }
  } else if (triggerType === 'season_ending_7d') {
    target = addDaysToDateStr(blend.endDate, -7);
  } else {
    target = addDaysToDateStr(nowDate, 1);
  }

  if (target < nowDate) {
    target = addDaysToDateStr(nowDate, 1);
  }
  return { date: target, time: defaultTime };
}

export function getSeasonProximitySummary(
  startDate: string,
  endDate: string,
  localize: (pt: string, en?: string, es?: string) => string
): {
  phase: 'upcoming' | 'active' | 'ending_soon' | 'ended';
  label: string;
  daysToStart: number;
  daysToEnd: number;
} {
  const todayStr = formatLocalDate(new Date());
  const todayMs = new Date(`${todayStr}T00:00:00`).getTime();
  const startMs = new Date(`${startDate}T00:00:00`).getTime();
  const endMs = new Date(`${endDate}T00:00:00`).getTime();
  const daysToStart = Number.isNaN(startMs) ? 0 : Math.round((startMs - todayMs) / 86400000);
  const daysToEnd = Number.isNaN(endMs) ? 30 : Math.round((endMs - todayMs) / 86400000);

  if (daysToStart > 0) {
    return {
      phase: 'upcoming',
      label: localize(
        `Inicia em ${daysToStart}d`,
        `Starts in ${daysToStart}d`,
        `Inicia en ${daysToStart}d`
      ),
      daysToStart,
      daysToEnd,
    };
  }
  if (daysToEnd < 0) {
    return {
      phase: 'ended',
      label: localize('Janela encerrada', 'Season ended', 'Temporada finalizada'),
      daysToStart,
      daysToEnd,
    };
  }
  if (daysToEnd <= 14) {
    return {
      phase: 'ending_soon',
      label:
        daysToEnd === 0
          ? localize('Último dia da safra', 'Last day of harvest', 'Último día')
          : localize(
              `Encerra em ${daysToEnd}d`,
              `Ends in ${daysToEnd}d`,
              `Cierra en ${daysToEnd}d`
            ),
      daysToStart,
      daysToEnd,
    };
  }
  return {
    phase: 'active',
    label: localize(
      `Safra ativa · ${daysToEnd}d restantes`,
      `Active harvest · ${daysToEnd}d left`,
      `Activa · ${daysToEnd}d restantes`
    ),
    daysToStart,
    daysToEnd,
  };
}

export function computeProximityDate(
  blend: SeasonalBlendWindow,
  offset: 'pre_15d' | 'pre_7d' | 'pre_3d' | 'start' | 'mid' | 'end_7d'
): { date: string; time: string; triggerType: ReminderTriggerType } {
  const nowDate = formatLocalDate(new Date());
  let raw = blend.startDate;
  let triggerType: ReminderTriggerType = 'custom_date';

  if (offset === 'pre_15d') {
    raw = addDaysToDateStr(blend.startDate, -15);
    triggerType = 'custom_date';
  } else if (offset === 'pre_7d') {
    raw = addDaysToDateStr(blend.startDate, -7);
    triggerType = 'pre_season_7d';
  } else if (offset === 'pre_3d') {
    raw = addDaysToDateStr(blend.startDate, -3);
    triggerType = 'custom_date';
  } else if (offset === 'start') {
    raw = blend.startDate;
    triggerType = 'season_start';
  } else if (offset === 'mid') {
    const s = new Date(`${blend.startDate}T09:00:00`).getTime();
    const e = new Date(`${blend.endDate}T09:00:00`).getTime();
    raw =
      !Number.isNaN(s) && !Number.isNaN(e) && e >= s
        ? formatLocalDate(new Date(Math.round((s + e) / 2)))
        : addDaysToDateStr(blend.startDate, 30);
    triggerType = 'mid_season_restock';
  } else if (offset === 'end_7d') {
    raw = addDaysToDateStr(blend.endDate, -7);
    triggerType = 'season_ending_7d';
  }

  return {
    date: raw < nowDate ? addDaysToDateStr(nowDate, 1) : raw,
    time: '09:00',
    triggerType,
  };
}

export function buildSuggestedReminderCopy(
  blend: SeasonalBlendWindow,
  triggerType: ReminderTriggerType
): { title: string; message: string; topic: ReminderTopic } {
  const shortName = blend.blendName.split('(')[0].trim();
  const periodText = `${blend.startDate.split('-').reverse().join('/')} a ${blend.endDate
    .split('-')
    .reverse()
    .join('/')}`;

  switch (triggerType) {
    case 'pre_season_7d':
      return {
        title: `Pré-Safra Sazonal: ${shortName} em 7 dias`,
        message: `O período sazonal de ${shortName} (${blend.seasonLabel || 'Edição Sazonal'}) inicia em breve (${periodText}). Antecipe sua reposição B2B para garantir a carta completa.`,
        topic: 'seasonal_stock_restock',
      };
    case 'season_start':
      return {
        title: `Início de Sazonalidade: ${shortName} liberado`,
        message: `Começa hoje o ciclo sazonal de ${shortName} (${periodText}). Atualize sua Carta de Chás e destaque as harmonizações para aumentar o ticket médio.`,
        topic: 'new_blend_launches',
      };
    case 'mid_season_restock':
      return {
        title: `Reposição de Meio de Safra: ${shortName}`,
        message: `Checagem programada de estoque para ${shortName} (${blend.seasonLabel || 'Sazonal'}). Revise suas reservas de granel e sachês piramidais no CD Talchá.`,
        topic: 'seasonal_stock_restock',
      };
    case 'season_ending_7d':
      return {
        title: `Últimos dias de Safra: ${shortName}`,
        message: `Faltam 7 dias para o encerramento da janela sazonal de ${shortName} (até ${blend.endDate
          .split('-')
          .reverse()
          .join('/')}). Garanta o último lote ou prepare a substituição na carta.`,
        topic: 'seasonal_stock_restock',
      };
    default:
      return {
        title: `Lembrete Sazonal Talchá: ${shortName}`,
        message: `Alerta programado sobre a disponibilidade sazonal de ${shortName} (${periodText}). Confira condições especiais e envio prioritário no Dashboard B2B.`,
        topic: 'seasonal_stock_restock',
      };
  }
}

function readLocalReminders(uid?: string | null): SeasonalPushReminder[] {
  try {
    const key = `${LOCAL_REMINDERS_PREFIX}${uid || 'guest'}`;
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalReminders(uid: string | null | undefined, items: SeasonalPushReminder[]) {
  try {
    const key = `${LOCAL_REMINDERS_PREFIX}${uid || 'guest'}`;
    localStorage.setItem(key, JSON.stringify(items.slice(0, 120)));
  } catch {}
}

export function syncRemindersToServiceWorker(reminders: SeasonalPushReminder[]) {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
  try {
    const upcoming = reminders
      .filter((r) => r.status === 'agendado')
      .slice(0, 25)
      .map((r) => ({
        id: r.id,
        title: r.title,
        message: r.message,
        blendId: r.blendId,
        blendName: r.blendName,
        topic: r.topic,
        scheduledForIso: r.scheduledForIso,
      }));
    navigator.serviceWorker.controller?.postMessage({
      type: 'SYNC_SEASONAL_REMINDERS',
      reminders: upcoming,
    });
  } catch {}
}

async function logReminderServerAudit(
  action: 'scheduled' | 'updated' | 'dispatched' | 'cancelled' | 'deleted',
  reminder: Partial<SeasonalPushReminder> & { id: string }
) {
  try {
    const authUser = (globalThis as any).__TALCHA_DASHBOARD_BRIDGE__?.firebase?.auth?.currentUser;
    const idToken =
      authUser && typeof authUser.getIdToken === 'function'
        ? await authUser.getIdToken().catch(() => null)
        : null;
    if (!idToken) return;
    await fetch('/api/notifications/seasonal-reminders', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({
        action,
        id: reminder.id,
        blendId: reminder.blendId,
        blendName: reminder.blendName,
        targetScope: reminder.targetScope,
        triggerType: reminder.triggerType,
        recurrence: reminder.recurrence,
        scheduledForIso: reminder.scheduledForIso,
        status: reminder.status,
        topic: reminder.topic,
      }),
    });
  } catch {}
}

export function subscribeSeasonalCatalog(
  extraCatalogBlends: Array<{ id?: string; name?: string; [k: string]: any }>,
  onUpdate: (windows: SeasonalBlendWindow[]) => void
): Unsubscribe {
  const defaults = buildDefaultSeasonalBlends();
  const catalogMetaMap = new Map<
    string,
    {
      name?: string;
      category?: string;
      caffeine?: string;
      imageUrl?: string;
      profileHeadline?: string;
      benefitsText?: string;
    }
  >();
  const catalogExtras: SeasonalBlendWindow[] = [];

  for (const item of extraCatalogBlends || []) {
    const bid = sanitizeId(String(item?.id || ''), '');
    if (!bid) continue;
    const img =
      (typeof item?.imageUrl === 'string' && item.imageUrl) ||
      (typeof item?.image === 'string' && item.image) ||
      undefined;
    const meta = {
      name: item?.name ? sanitizeText(item.name, SEASONAL_REMINDER_CONSTRAINTS.MAX_BLEND_NAME_LEN) : undefined,
      category: typeof item?.category === 'string' ? item.category : undefined,
      caffeine: typeof item?.caffeine === 'string' ? item.caffeine : undefined,
      imageUrl: img,
      profileHeadline:
        typeof item?.profileHeadline === 'string' ? item.profileHeadline : undefined,
      benefitsText: [
        ...(Array.isArray(item?.benefits) ? item.benefits : []),
        ...(Array.isArray(item?.factHighlights) ? item.factHighlights : []),
        ...(Array.isArray(item?.ingredients) ? item.ingredients : []),
      ]
        .filter(Boolean)
        .join(' '),
    };
    catalogMetaMap.set(bid, meta);

    if (defaults.some((d) => d.blendId === bid)) continue;
    const today = formatLocalDate(new Date());
    catalogExtras.push({
      id: bid,
      blendId: bid,
      blendName: meta.name || bid,
      isSeasonal: false,
      seasonLabel: 'Catálogo Talchá · Sob Demanda',
      startDate: today,
      endDate: addDaysToDateStr(today, 90),
      category: meta.category,
      caffeine: meta.caffeine,
      imageUrl: meta.imageUrl,
      profileHeadline: meta.profileHeadline,
      benefitsText: meta.benefitsText,
      source: 'default',
    });
  }

  const FALLBACK_IMAGES: Record<string, string> = {
    'cherry-rose': '/assets/cha-verde-cherry-rose-talcha-D4nTpJYj.jpg',
    'doce-amendoa': '/assets/doceamendoa-BlMYaqBT.jpg',
    'vermelho-intenso': '/assets/vermelho-intenso-talcha-BCZZNWYz.jpg',
    'gengibre-fresh': '/assets/infusaofrescor-DEKs3cbB.jpg',
    'earl-grey': '/assets/creamearlgrey-yC8DmIAI.jpg',
    'rooibos-equilibrio': '/assets/infusao-calmaria-talcha-DcWxjR94.jpg',
  };

  const enrichWindow = (w: SeasonalBlendWindow): SeasonalBlendWindow => {
    const meta = catalogMetaMap.get(w.blendId);
    return {
      ...w,
      category: w.category || meta?.category,
      caffeine: w.caffeine || meta?.caffeine,
      imageUrl: w.imageUrl || meta?.imageUrl || FALLBACK_IMAGES[w.blendId],
      profileHeadline: w.profileHeadline || meta?.profileHeadline,
      benefitsText: w.benefitsText || meta?.benefitsText,
    };
  };

  const mergeWindows = (cloudDocs: SeasonalBlendWindow[]): SeasonalBlendWindow[] => {
    const map = new Map<string, SeasonalBlendWindow>();
    for (const d of defaults) map.set(d.blendId, enrichWindow(d));
    for (const e of catalogExtras) map.set(e.blendId, enrichWindow(e));
    for (const c of cloudDocs) map.set(c.blendId, enrichWindow(c));
    return Array.from(map.values()).sort((a, b) => {
      if (a.isSeasonal !== b.isSeasonal) return a.isSeasonal ? -1 : 1;
      return a.blendName.localeCompare(b.blendName);
    });
  };

  onUpdate(mergeWindows([]));

  const db = getSeasonalStandaloneDb();
  const unsub = onSnapshot(
    collection(db, 'catalog_seasonal'),
    (snap) => {
      const cloud: SeasonalBlendWindow[] = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data() || {};
        const bid = sanitizeId(String(d.blendId || docSnap.id));
        if (!bid || !isValidYmd(String(d.startDate || '')) || !isValidYmd(String(d.endDate || ''))) {
          return;
        }
        cloud.push({
          id: docSnap.id,
          blendId: bid,
          blendName: sanitizeText(d.blendName, SEASONAL_REMINDER_CONSTRAINTS.MAX_BLEND_NAME_LEN, bid),
          isSeasonal: Boolean(d.isSeasonal),
          seasonLabel: sanitizeText(
            d.seasonLabel,
            SEASONAL_REMINDER_CONSTRAINTS.MAX_SEASON_LABEL_LEN,
            'Edição Sazonal'
          ),
          startDate: String(d.startDate),
          endDate: String(d.endDate),
          notes: d.notes ? sanitizeText(d.notes, SEASONAL_REMINDER_CONSTRAINTS.MAX_NOTES_LEN) : undefined,
          source: 'firestore',
        });
      });
      onUpdate(mergeWindows(cloud));
    },
    (err) => {
      console.warn('[SeasonalScheduler] catalog_seasonal listener warning:', err);
    }
  );

  return unsub;
}

export async function saveCatalogSeasonalWindow(
  input: {
    blendId: string;
    blendName: string;
    isSeasonal: boolean;
    seasonLabel?: string;
    startDate: string;
    endDate: string;
    notes?: string;
  },
  authCtx: ReminderAuthContext
): Promise<void> {
  const uid = sanitizeId(String(authCtx.uid || ''), '');
  if (!uid || !authCtx.isAdmin) {
    throw new Error('Apenas administradores podem publicar janelas em catalog_seasonal.');
  }
  const cleanBlendId = sanitizeId(input.blendId);
  const startDate = isValidYmd(input.startDate) ? input.startDate : formatLocalDate(new Date());
  const endDate =
    isValidYmd(input.endDate) && input.endDate >= startDate
      ? input.endDate
      : addDaysToDateStr(startDate, 60);

  const db = getSeasonalStandaloneDb();
  const ref = doc(db, 'catalog_seasonal', cleanBlendId);
  const payload: Record<string, any> = {
    id: cleanBlendId,
    blendId: cleanBlendId,
    blendName: sanitizeText(
      input.blendName,
      SEASONAL_REMINDER_CONSTRAINTS.MAX_BLEND_NAME_LEN,
      cleanBlendId
    ),
    isSeasonal: Boolean(input.isSeasonal),
    startDate,
    endDate,
    updatedByUid: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const cleanLabel = sanitizeText(input.seasonLabel, SEASONAL_REMINDER_CONSTRAINTS.MAX_SEASON_LABEL_LEN);
  if (cleanLabel) payload.seasonLabel = cleanLabel;
  const cleanNotes = sanitizeText(input.notes, SEASONAL_REMINDER_CONSTRAINTS.MAX_NOTES_LEN);
  if (cleanNotes) payload.notes = cleanNotes;

  try {
    await setDoc(ref, payload);
  } catch (err) {
    const fb = getBridge()?.firebase;
    if (fb?.handleFirestoreError && fb?.OperationType) {
      try {
        fb.handleFirestoreError(err, fb.OperationType.WRITE, `catalog_seasonal/${cleanBlendId}`);
      } catch {}
    }
    throw err;
  }
}

export function subscribeSeasonalReminders(opts: {
  uid?: string | null;
  emailVerified?: boolean;
  isAdmin?: boolean;
  onUpdate: (items: SeasonalPushReminder[]) => void;
  onError?: (message: string) => void;
}): Unsubscribe {
  const cleanUid = opts.uid ? sanitizeId(opts.uid, '') : '';
  const initialLocal = readLocalReminders(cleanUid);
  opts.onUpdate(initialLocal);
  syncRemindersToServiceWorker(initialLocal);

  if (!cleanUid) {
    return () => {};
  }

  const db = getSeasonalStandaloneDb();
  const ownMap = new Map<string, SeasonalPushReminder>();
  const broadcastMap = new Map<string, SeasonalPushReminder>();
  const adminMap = new Map<string, SeasonalPushReminder>();

  const emitMerged = () => {
    const combined = new Map<string, SeasonalPushReminder>();
    for (const item of readLocalReminders(cleanUid)) {
      if (item._source === 'local') combined.set(item.id, item);
    }
    if (opts.isAdmin) {
      adminMap.forEach((v, k) => combined.set(k, v));
    } else {
      broadcastMap.forEach((v, k) => combined.set(k, v));
      ownMap.forEach((v, k) => combined.set(k, v));
    }

    const sorted = Array.from(combined.values()).sort((a, b) => {
      if (a.status !== b.status) {
        if (a.status === 'agendado') return -1;
        if (b.status === 'agendado') return 1;
      }
      return String(a.scheduledForIso).localeCompare(String(b.scheduledForIso));
    });

    writeLocalReminders(cleanUid, sorted);
    syncRemindersToServiceWorker(sorted);
    opts.onUpdate(sorted);
  };

  const mapSnapDoc = (docSnap: any): SeasonalPushReminder | null => {
    const d = docSnap.data?.() || {};
    if (!d.id && !docSnap.id) return null;
    return {
      id: String(d.id || docSnap.id),
      uid: String(d.uid || ''),
      ownerId: String(d.ownerId || ''),
      targetScope: d.targetScope === 'all_partners' ? 'all_partners' : 'self',
      blendId: String(d.blendId || ''),
      blendName: String(d.blendName || ''),
      seasonLabel: typeof d.seasonLabel === 'string' ? d.seasonLabel : undefined,
      seasonStartDate: String(d.seasonStartDate || ''),
      seasonEndDate: String(d.seasonEndDate || ''),
      triggerType: (d.triggerType || 'custom_date') as ReminderTriggerType,
      scheduledDate: String(d.scheduledDate || ''),
      scheduledTime: String(d.scheduledTime || '09:00'),
      scheduledForIso: String(d.scheduledForIso || ''),
      recurrence: (d.recurrence || 'once') as ReminderRecurrence,
      title: String(d.title || ''),
      message: String(d.message || ''),
      topic: d.topic === 'new_blend_launches' ? 'new_blend_launches' : 'seasonal_stock_restock',
      establishmentName:
        typeof d.establishmentName === 'string' ? d.establishmentName : undefined,
      status: (d.status || 'agendado') as ReminderStatus,
      dispatchCount: Number(d.dispatchCount || 0),
      lastDispatchedAtIso:
        typeof d.lastDispatchedAtIso === 'string' ? d.lastDispatchedAtIso : undefined,
      createdAt: d.createdAt,
      updatedAt: d.updatedAt,
      _source: 'firestore',
    };
  };

  const unsubs: Unsubscribe[] = [];

  if (opts.isAdmin) {
    const u = onSnapshot(
      collection(db, 'seasonal_push_reminders'),
      (snap) => {
        adminMap.clear();
        snap.forEach((ds) => {
          const item = mapSnapDoc(ds);
          if (item) adminMap.set(item.id, item);
        });
        emitMerged();
      },
      (err) => {
        const fb = getBridge()?.firebase;
        if (fb?.handleFirestoreError && fb?.OperationType) {
          try {
            fb.handleFirestoreError(err, fb.OperationType.LIST, 'seasonal_push_reminders');
          } catch {}
        }
        opts.onError?.(err?.message || 'Erro ao sincronizar lembretes sazonais no Firestore.');
      }
    );
    unsubs.push(u);
  } else {
    const qOwn = query(
      collection(db, 'seasonal_push_reminders'),
      where('ownerId', '==', cleanUid)
    );
    const qBroadcast = query(
      collection(db, 'seasonal_push_reminders'),
      where('targetScope', '==', 'all_partners')
    );

    unsubs.push(
      onSnapshot(
        qOwn,
        (snap) => {
          ownMap.clear();
          snap.forEach((ds) => {
            const item = mapSnapDoc(ds);
            if (item) ownMap.set(item.id, item);
          });
          emitMerged();
        },
        (err) => {
          const fb = getBridge()?.firebase;
          if (fb?.handleFirestoreError && fb?.OperationType) {
            try {
              fb.handleFirestoreError(err, fb.OperationType.LIST, 'seasonal_push_reminders');
            } catch {}
          }
          opts.onError?.(err?.message || 'Erro ao carregar lembretes da conta no Firestore.');
        }
      )
    );

    unsubs.push(
      onSnapshot(
        qBroadcast,
        (snap) => {
          broadcastMap.clear();
          snap.forEach((ds) => {
            const item = mapSnapDoc(ds);
            if (item) broadcastMap.set(item.id, item);
          });
          emitMerged();
        },
        (err) => {
          console.warn('[SeasonalScheduler] Broadcast subscription warning:', err?.message || err);
        }
      )
    );
  }

  return () => {
    for (const u of unsubs) {
      try {
        u();
      } catch {}
    }
  };
}

export interface CreateSeasonalReminderInput {
  blendId: string;
  blendName: string;
  seasonLabel?: string;
  seasonStartDate: string;
  seasonEndDate: string;
  triggerType: ReminderTriggerType;
  scheduledDate: string;
  scheduledTime: string;
  recurrence: ReminderRecurrence;
  targetScope: ReminderScope;
  topic: ReminderTopic;
  title: string;
  message: string;
  establishmentName?: string;
}

export async function createSeasonalReminder(
  input: CreateSeasonalReminderInput,
  authCtx: ReminderAuthContext
): Promise<{ reminder: SeasonalPushReminder; syncedToCloud: boolean }> {
  const uid = sanitizeId(String(authCtx.uid || 'guest'), 'guest');
  const id = `rem_${Date.now()}_${Math.random().toString(36).replace(/[^a-z0-9]/g, '').slice(0, 6) || '1'}`;

  const blendId = sanitizeId(input.blendId, 'cherry-rose');
  const blendName = sanitizeText(
    input.blendName,
    SEASONAL_REMINDER_CONSTRAINTS.MAX_BLEND_NAME_LEN,
    'Blend Sazonal'
  );
  const seasonStartDate = isValidYmd(input.seasonStartDate)
    ? input.seasonStartDate
    : formatLocalDate(new Date());
  const seasonEndDate =
    isValidYmd(input.seasonEndDate) && input.seasonEndDate >= seasonStartDate
      ? input.seasonEndDate
      : addDaysToDateStr(seasonStartDate, 60);
  const scheduledDate = isValidYmd(input.scheduledDate)
    ? input.scheduledDate
    : formatLocalDate(new Date());
  const scheduledTime = isValidHm(input.scheduledTime) ? input.scheduledTime : '09:00';
  const scheduledForIso = combineDateTimeToIso(scheduledDate, scheduledTime);
  const targetScope: ReminderScope =
    input.targetScope === 'all_partners' && authCtx.isAdmin ? 'all_partners' : 'self';

  const cleanTitle = sanitizeText(
    input.title,
    SEASONAL_REMINDER_CONSTRAINTS.MAX_TITLE_LEN,
    `Lembrete Sazonal: ${blendName}`
  );
  const cleanMessage = sanitizeText(
    input.message,
    SEASONAL_REMINDER_CONSTRAINTS.MAX_MESSAGE_LEN,
    `Confira o período sazonal de ${blendName}.`
  );

  const localItem: SeasonalPushReminder = {
    id,
    uid,
    ownerId: uid,
    targetScope,
    blendId,
    blendName,
    ...(sanitizeText(input.seasonLabel, SEASONAL_REMINDER_CONSTRAINTS.MAX_SEASON_LABEL_LEN)
      ? {
          seasonLabel: sanitizeText(
            input.seasonLabel,
            SEASONAL_REMINDER_CONSTRAINTS.MAX_SEASON_LABEL_LEN
          ),
        }
      : {}),
    seasonStartDate,
    seasonEndDate,
    triggerType: input.triggerType,
    scheduledDate,
    scheduledTime,
    scheduledForIso,
    recurrence: input.recurrence,
    title: cleanTitle,
    message: cleanMessage,
    topic: input.topic,
    ...(sanitizeText(
      input.establishmentName || authCtx.establishmentName,
      SEASONAL_REMINDER_CONSTRAINTS.MAX_ESTABLISHMENT_LEN
    )
      ? {
          establishmentName: sanitizeText(
            input.establishmentName || authCtx.establishmentName,
            SEASONAL_REMINDER_CONSTRAINTS.MAX_ESTABLISHMENT_LEN
          ),
        }
      : {}),
    status: 'agendado',
    dispatchCount: 0,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    _source: 'local',
  };

  let syncedToCloud = false;

  if (authCtx.uid && authCtx.emailVerified) {
    const db = getSeasonalStandaloneDb();
    const firestorePayload: Record<string, any> = {
      id: localItem.id,
      uid: localItem.uid,
      ownerId: localItem.ownerId,
      targetScope: localItem.targetScope,
      blendId: localItem.blendId,
      blendName: localItem.blendName,
      seasonStartDate: localItem.seasonStartDate,
      seasonEndDate: localItem.seasonEndDate,
      triggerType: localItem.triggerType,
      scheduledDate: localItem.scheduledDate,
      scheduledTime: localItem.scheduledTime,
      scheduledForIso: localItem.scheduledForIso,
      recurrence: localItem.recurrence,
      title: localItem.title,
      message: localItem.message,
      topic: localItem.topic,
      status: 'agendado',
      dispatchCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (localItem.seasonLabel) firestorePayload.seasonLabel = localItem.seasonLabel;
    if (localItem.establishmentName) {
      firestorePayload.establishmentName = localItem.establishmentName;
    }

    try {
      await setDoc(doc(db, 'seasonal_push_reminders', id), firestorePayload);
      localItem._source = 'firestore';
      syncedToCloud = true;
    } catch (err) {
      const fb = getBridge()?.firebase;
      if (fb?.handleFirestoreError && fb?.OperationType) {
        try {
          fb.handleFirestoreError(err, fb.OperationType.CREATE, `seasonal_push_reminders/${id}`);
        } catch {}
      }
      throw err;
    }
  }

  const existingLocal = readLocalReminders(authCtx.uid);
  const updatedLocal = [localItem, ...existingLocal.filter((r) => r.id !== localItem.id)];
  writeLocalReminders(authCtx.uid, updatedLocal);
  syncRemindersToServiceWorker(updatedLocal);
  logReminderServerAudit('scheduled', localItem).catch(() => {});
  try {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('talcha_automation_rules_dirty', { detail: { source: 'seasonal_push_reminders', action: 'create' } }));
    }
  } catch {}

  return { reminder: localItem, syncedToCloud };
}

export async function updateSeasonalReminder(
  reminder: SeasonalPushReminder,
  patch: Partial<{
    scheduledDate: string;
    scheduledTime: string;
    scheduledForIso: string;
    recurrence: ReminderRecurrence;
    title: string;
    message: string;
    status: ReminderStatus;
    dispatchCount: number;
    lastDispatchedAtIso: string;
  }>,
  authCtx: ReminderAuthContext
): Promise<SeasonalPushReminder> {
  const nextDate =
    patch.scheduledDate && isValidYmd(patch.scheduledDate)
      ? patch.scheduledDate
      : reminder.scheduledDate;
  const nextTime =
    patch.scheduledTime && isValidHm(patch.scheduledTime)
      ? patch.scheduledTime
      : reminder.scheduledTime;
  const nextIso =
    patch.scheduledForIso ||
    (patch.scheduledDate || patch.scheduledTime
      ? combineDateTimeToIso(nextDate, nextTime)
      : reminder.scheduledForIso);

  const nextItem: SeasonalPushReminder = {
    ...reminder,
    ...(patch.title
      ? { title: sanitizeText(patch.title, SEASONAL_REMINDER_CONSTRAINTS.MAX_TITLE_LEN, reminder.title) }
      : {}),
    ...(patch.message
      ? {
          message: sanitizeText(
            patch.message,
            SEASONAL_REMINDER_CONSTRAINTS.MAX_MESSAGE_LEN,
            reminder.message
          ),
        }
      : {}),
    scheduledDate: nextDate,
    scheduledTime: nextTime,
    scheduledForIso: nextIso,
    recurrence: patch.recurrence || reminder.recurrence,
    status: patch.status || reminder.status,
    dispatchCount:
      typeof patch.dispatchCount === 'number' ? patch.dispatchCount : reminder.dispatchCount,
    ...(patch.lastDispatchedAtIso ? { lastDispatchedAtIso: patch.lastDispatchedAtIso } : {}),
    updatedAt: new Date().toISOString(),
  };

  const canWriteCloud =
    Boolean(authCtx.uid) &&
    Boolean(authCtx.emailVerified) &&
    reminder._source !== 'local' &&
    (Boolean(authCtx.isAdmin) || reminder.ownerId === sanitizeId(String(authCtx.uid)));

  if (canWriteCloud) {
    const db = getSeasonalStandaloneDb();
    const firestorePatch: Record<string, any> = {
      scheduledDate: nextItem.scheduledDate,
      scheduledTime: nextItem.scheduledTime,
      scheduledForIso: nextItem.scheduledForIso,
      recurrence: nextItem.recurrence,
      title: nextItem.title,
      message: nextItem.message,
      status: nextItem.status,
      dispatchCount: nextItem.dispatchCount,
      updatedAt: serverTimestamp(),
    };
    if (nextItem.lastDispatchedAtIso) {
      firestorePatch.lastDispatchedAtIso = nextItem.lastDispatchedAtIso;
    }

    try {
      await updateDoc(doc(db, 'seasonal_push_reminders', reminder.id), firestorePatch);
    } catch (err) {
      const fb = getBridge()?.firebase;
      if (fb?.handleFirestoreError && fb?.OperationType) {
        try {
          fb.handleFirestoreError(
            err,
            fb.OperationType.UPDATE,
            `seasonal_push_reminders/${reminder.id}`
          );
        } catch {}
      }
      throw err;
    }
  }

  const list = readLocalReminders(authCtx.uid);
  const nextList = list.map((r) => (r.id === reminder.id ? nextItem : r));
  writeLocalReminders(authCtx.uid, nextList);
  syncRemindersToServiceWorker(nextList);

  if (patch.status === 'cancelado') {
    logReminderServerAudit('cancelled', nextItem).catch(() => {});
  } else {
    logReminderServerAudit('updated', nextItem).catch(() => {});
  }
  try {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('talcha_automation_rules_dirty', { detail: { source: 'seasonal_push_reminders', action: 'update' } }));
    }
  } catch {}

  return nextItem;
}

export async function deleteSeasonalReminder(
  reminder: SeasonalPushReminder,
  authCtx: ReminderAuthContext
): Promise<void> {
  const canDeleteCloud =
    Boolean(authCtx.uid) &&
    Boolean(authCtx.emailVerified) &&
    reminder._source !== 'local' &&
    (Boolean(authCtx.isAdmin) || reminder.ownerId === sanitizeId(String(authCtx.uid)));

  if (canDeleteCloud) {
    const db = getSeasonalStandaloneDb();
    try {
      await deleteDoc(doc(db, 'seasonal_push_reminders', reminder.id));
    } catch (err) {
      const fb = getBridge()?.firebase;
      if (fb?.handleFirestoreError && fb?.OperationType) {
        try {
          fb.handleFirestoreError(
            err,
            fb.OperationType.DELETE,
            `seasonal_push_reminders/${reminder.id}`
          );
        } catch {}
      }
      throw err;
    }
  }

  const list = readLocalReminders(authCtx.uid).filter((r) => r.id !== reminder.id);
  writeLocalReminders(authCtx.uid, list);
  syncRemindersToServiceWorker(list);
  logReminderServerAudit('deleted', reminder).catch(() => {});
  try {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('talcha_automation_rules_dirty', { detail: { source: 'seasonal_push_reminders', action: 'delete' } }));
    }
  } catch {}
}

export async function dispatchSeasonalReminderNow(
  reminder: SeasonalPushReminder,
  authCtx: ReminderAuthContext,
  opts?: { isManualTrigger?: boolean }
): Promise<{
  reminder: SeasonalPushReminder;
  deliveredNotification: boolean;
  loggedToHistory: boolean;
}> {
  const isManual = Boolean(opts?.isManualTrigger);
  const lockKey = `${DISPATCH_LOCK_PREFIX}${reminder.id}_${reminder.scheduledForIso}`;

  if (!isManual) {
    try {
      if (localStorage.getItem(lockKey)) {
        return { reminder, deliveredNotification: false, loggedToHistory: false };
      }
      localStorage.setItem(lockKey, new Date().toISOString());
    } catch {}
  }

  const delivery = await dispatchScheduledSeasonalPush({
    reminderId: reminder.id,
    title: reminder.title,
    body: reminder.message,
    blendId: reminder.blendId,
    blendName: reminder.blendName,
    topic: reminder.topic,
    actionUrl: '/?mode=catalogo',
    forceDisplay: isManual,
  });

  const nowIso = new Date().toISOString();
  const nextDispatchCount = Math.min(10000, Number(reminder.dispatchCount || 0) + 1);

  let nextStatus: ReminderStatus = reminder.status;
  let nextDate = reminder.scheduledDate;
  let nextIso = reminder.scheduledForIso;

  if (reminder.recurrence === 'weekly') {
    nextStatus = 'agendado';
    nextDate = addDaysToDateStr(isManual ? formatLocalDate(new Date()) : reminder.scheduledDate, 7);
    nextIso = combineDateTimeToIso(nextDate, reminder.scheduledTime);
  } else if (reminder.recurrence === 'monthly') {
    nextStatus = 'agendado';
    nextDate = addMonthsToDateStr(isManual ? formatLocalDate(new Date()) : reminder.scheduledDate, 1);
    nextIso = combineDateTimeToIso(nextDate, reminder.scheduledTime);
  } else {
    nextStatus = 'enviado';
  }

  let updatedReminder: SeasonalPushReminder = {
    ...reminder,
    status: nextStatus,
    scheduledDate: nextDate,
    scheduledForIso: nextIso,
    dispatchCount: nextDispatchCount,
    lastDispatchedAtIso: nowIso,
  };

  const canPersistUpdate =
    Boolean(authCtx.uid) &&
    Boolean(authCtx.emailVerified) &&
    (Boolean(authCtx.isAdmin) || reminder.ownerId === sanitizeId(String(authCtx.uid)));

  if (canPersistUpdate || reminder._source === 'local') {
    try {
      updatedReminder = await updateSeasonalReminder(
        reminder,
        {
          status: nextStatus,
          scheduledDate: nextDate,
          scheduledForIso: nextIso,
          dispatchCount: nextDispatchCount,
          lastDispatchedAtIso: nowIso,
        },
        authCtx
      );
    } catch (err) {
      console.warn('[SeasonalScheduler] Failed to persist post-dispatch status:', err);
    }
  }

  logReminderServerAudit('dispatched', updatedReminder).catch(() => {});

  return {
    reminder: updatedReminder,
    deliveredNotification: delivery.deliveredNotification,
    loggedToHistory: delivery.loggedToHistory,
  };
}
