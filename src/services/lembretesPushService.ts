/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { getApp, getApps, initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  addDaysToDateStr,
  formatLocalDate,
  sanitizeId,
  sanitizeText,
  type SeasonalBlendWindow,
} from './seasonalRemindersService';
import {
  dispatchScheduledSeasonalPush,
  enableFcmPushAlerts,
  loadFcmSubscription,
} from './talchaFcm';

export const LEMBRETES_PUSH_CONSTRAINTS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  MAX_ID_LEN: 128,
  MAX_BLEND_NAME_LEN: 120,
  MAX_SEASON_LABEL_LEN: 80,
  MAX_ESTABLISHMENT_LEN: 150,
} as const;

export const MESES_SAZONALIDADE_PT = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
] as const;

export const MESES_ABREV_PT = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
] as const;

export type MesSazonalidadePt = (typeof MESES_SAZONALIDADE_PT)[number];
export type LembretePushStatus = 'ativo' | 'disparado' | 'cancelado';
export type LembretePushTriggerSource = 'dashboard_blend_card' | 'calendario_sazonal';

export interface LembretePushRecord {
  id: string;
  uid: string;
  ownerId: string;
  blendId: string;
  blendName: string;
  mesSazonalidade: MesSazonalidadePt;
  mesSazonalidadeNumero: number;
  periodoSazonal?: string;
  fcmTopic: 'seasonal_stock_restock' | 'new_blend_launches';
  fcmTriggerReady: boolean;
  status: LembretePushStatus;
  triggerSource: LembretePushTriggerSource;
  establishmentName?: string;
  createdAt?: any;
  updatedAt?: any;
}

export interface ResolvedBlendSeasonality {
  mesSazonalidade: MesSazonalidadePt;
  mesSazonalidadeNumero: number; // 1..12
  mesAbrev: string;
  periodoSazonal: string;
  fcmTopic: 'seasonal_stock_restock' | 'new_blend_launches';
}

export interface LembreteAuthContext {
  uid?: string | null;
  emailVerified?: boolean;
  isAdmin?: boolean;
  establishmentName?: string;
}

export enum LembreteOperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: LembreteOperationType;
  path: string | null;
  authInfo: {
    userId?: string;
    email?: string | null;
    emailVerified?: boolean;
    isAnonymous?: boolean;
    tenantId?: string | null;
    providerInfo: Array<{
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }>;
  };
}

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
let standaloneDb: ReturnType<typeof getFirestore> | null = null;
let connectionTested = false;

function getBridge(): any {
  return (globalThis as any).__TALCHA_DASHBOARD_BRIDGE__ || null;
}

function getDb() {
  const bridgeDb = getBridge()?.firebase?.db;
  if (bridgeDb) return bridgeDb;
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

function getAuthInstance() {
  return getBridge()?.firebase?.auth || getAuth(app);
}

export function handleLembreteFirestoreError(
  error: unknown,
  operationType: LembreteOperationType,
  path: string | null
): never {
  const auth = getAuthInstance();
  const currentUser = auth?.currentUser;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: currentUser?.uid,
      email: currentUser?.email,
      emailVerified: currentUser?.emailVerified,
      isAnonymous: currentUser?.isAnonymous,
      tenantId: currentUser?.tenantId,
      providerInfo:
        currentUser?.providerData?.map((provider: any) => ({
          providerId: provider.providerId,
          displayName: provider.displayName,
          email: provider.email,
          photoUrl: provider.photoURL,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testLembretesConnection(): Promise<void> {
  if (connectionTested) return;
  connectionTested = true;
  try {
    const db = getDb();
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration (Firestore client offline).');
    }
  }
}

function normText(v: unknown): string {
  return String(v || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function resolveBlendSeasonalityMonth(
  blend: {
    id?: string;
    name?: string;
    category?: string;
    benefits?: string[];
    factHighlights?: string[];
    profileHeadline?: string;
    keyIngredient?: string;
  },
  seasonalWindows?: SeasonalBlendWindow[]
): ResolvedBlendSeasonality {
  const cleanId = sanitizeId(String(blend.id || blend.name || 'blend'), 'blend');
  const matchedWindow = seasonalWindows?.find(
    (w) => sanitizeId(w.blendId) === cleanId || normText(w.blendName) === normText(blend.name)
  );

  if (matchedWindow?.startDate) {
    const m = /^\d{4}-(\d{2})-\d{2}$/.exec(matchedWindow.startDate);
    if (m) {
      const monthNum = Math.min(12, Math.max(1, Number(m[1])));
      const idx = monthNum - 1;
      return {
        mesSazonalidade: MESES_SAZONALIDADE_PT[idx],
        mesSazonalidadeNumero: monthNum,
        mesAbrev: MESES_ABREV_PT[idx],
        periodoSazonal: sanitizeText(
          matchedWindow.seasonLabel || `Temporada ${MESES_SAZONALIDADE_PT[idx]}`,
          LEMBRETES_PUSH_CONSTRAINTS.MAX_SEASON_LABEL_LEN,
          `Temporada ${MESES_SAZONALIDADE_PT[idx]}`
        ),
        fcmTopic: matchedWindow.isSeasonal ? 'seasonal_stock_restock' : 'new_blend_launches',
      };
    }
  }

  const hay = normText(
    [
      blend.id,
      blend.name,
      blend.category,
      blend.profileHeadline,
      blend.keyIngredient,
      ...(Array.isArray(blend.benefits) ? blend.benefits : []),
      ...(Array.isArray(blend.factHighlights) ? blend.factHighlights : []),
    ].join(' ')
  );

  let monthIdx = 5; // Junho padrão (Outono/Inverno)
  let seasonLabel = 'Curadoria Gastronômica Sazonal';
  let fcmTopic: 'seasonal_stock_restock' | 'new_blend_launches' = 'seasonal_stock_restock';

  if (
    hay.includes('cherry') ||
    hay.includes('cerejeira') ||
    hay.includes('jasmim') ||
    hay.includes('jasmine') ||
    hay.includes('branco') ||
    hay.includes('white') ||
    hay.includes('floral')
  ) {
    monthIdx = 8; // Setembro (Primavera & Brunch)
    seasonLabel = 'Primavera · Colheita Floral & Brunch';
  } else if (
    hay.includes('vermelho') ||
    hay.includes('hibisc') ||
    hay.includes('frutas') ||
    hay.includes('citric') ||
    hay.includes('hortela') ||
    hay.includes('morango') ||
    hay.includes('rtd')
  ) {
    monthIdx = 0; // Janeiro (Verão & Iced Tea)
    seasonLabel = 'Verão · Iced Teas & Mocktails Autorais';
  } else if (
    hay.includes('amendoa') ||
    hay.includes('canela') ||
    hay.includes('masala') ||
    hay.includes('chai') ||
    hay.includes('cacau') ||
    hay.includes('chocolate') ||
    hay.includes('baunilha')
  ) {
    monthIdx = 5; // Junho (Outono/Inverno & Conforto)
    seasonLabel = 'Outono/Inverno · Conforto & Sobremesas';
  } else if (
    hay.includes('gengibre') ||
    hay.includes('capim') ||
    hay.includes('digestiv') ||
    hay.includes('frescor') ||
    hay.includes('matcha') ||
    hay.includes('verde')
  ) {
    monthIdx = 3; // Abril (Meia-estação & Almoço Executivo)
    seasonLabel = 'Temporada Bem-Estar & Digestivo';
  } else if (
    hay.includes('rooibos') ||
    hay.includes('camomila') ||
    hay.includes('lavanda') ||
    hay.includes('calmaria') ||
    hay.includes('equilibrio') ||
    hay.includes('sono')
  ) {
    monthIdx = 4; // Maio (Ritual Noturno)
    seasonLabel = 'Ritual Noturno · Sem Cafeína';
  } else if (
    hay.includes('preto') ||
    hay.includes('black') ||
    hay.includes('earl') ||
    hay.includes('ceilao') ||
    hay.includes('breakfast') ||
    hay.includes('assam')
  ) {
    monthIdx = 6; // Julho (Alta Estação Matinal & Inverno)
    seasonLabel = 'Alta Estação Matinal & Inverno';
  }

  return {
    mesSazonalidade: MESES_SAZONALIDADE_PT[monthIdx],
    mesSazonalidadeNumero: monthIdx + 1,
    mesAbrev: MESES_ABREV_PT[monthIdx],
    periodoSazonal: sanitizeText(
      seasonLabel,
      LEMBRETES_PUSH_CONSTRAINTS.MAX_SEASON_LABEL_LEN,
      seasonLabel
    ),
    fcmTopic,
  };
}

export async function registerBlendPushReminderTrigger(
  input: {
    blendId: string;
    blendName: string;
    mesSazonalidade?: MesSazonalidadePt;
    mesSazonalidadeNumero?: number;
    periodoSazonal?: string;
    fcmTopic?: 'seasonal_stock_restock' | 'new_blend_launches';
    triggerSource?: LembretePushTriggerSource;
    establishmentName?: string;
    seasonalWindows?: SeasonalBlendWindow[];
    blendMeta?: {
      category?: string;
      benefits?: string[];
      factHighlights?: string[];
      profileHeadline?: string;
      keyIngredient?: string;
    };
  },
  authCtx: LembreteAuthContext
): Promise<LembretePushRecord> {
  await testLembretesConnection();

  const auth = getAuthInstance();
  const firebaseUser = auth?.currentUser;
  const uid = sanitizeId(String(firebaseUser?.uid || authCtx.uid || ''), '');
  const isVerified = Boolean(firebaseUser?.emailVerified || authCtx.emailVerified);

  if (!firebaseUser || !uid || !isVerified) {
    throw new Error(
      'Faça login com uma conta Google verificada para registrar o gatilho na coleção lembretes_push do Firestore.'
    );
  }

  const cleanBlendId = sanitizeId(input.blendId || input.blendName, 'blend');
  const resolved = resolveBlendSeasonalityMonth(
    {
      id: cleanBlendId,
      name: input.blendName,
      ...input.blendMeta,
    },
    input.seasonalWindows
  );

  const monthIdx =
    typeof input.mesSazonalidadeNumero === 'number' &&
    input.mesSazonalidadeNumero >= 1 &&
    input.mesSazonalidadeNumero <= 12
      ? Math.round(input.mesSazonalidadeNumero) - 1
      : resolved.mesSazonalidadeNumero - 1;

  const mesSazonalidade = input.mesSazonalidade && MESES_SAZONALIDADE_PT.includes(input.mesSazonalidade)
    ? input.mesSazonalidade
    : MESES_SAZONALIDADE_PT[monthIdx];
  const mesSazonalidadeNumero = MESES_SAZONALIDADE_PT.indexOf(mesSazonalidade) + 1;

  const cleanBlendName = sanitizeText(
    input.blendName,
    LEMBRETES_PUSH_CONSTRAINTS.MAX_BLEND_NAME_LEN,
    cleanBlendId
  );
  const fcmTopic =
    input.fcmTopic === 'new_blend_launches' ? 'new_blend_launches' : resolved.fcmTopic;
  const triggerSource: LembretePushTriggerSource =
    input.triggerSource === 'calendario_sazonal'
      ? 'calendario_sazonal'
      : 'dashboard_blend_card';

  const docId = sanitizeId(`lp_${Date.now()}_${cleanBlendId}`, `lp_${Date.now()}`);
  const db = getDb();
  const docPath = `lembretes_push/${docId}`;
  const ref = doc(db, 'lembretes_push', docId);

  const payload: Record<string, any> = {
    id: docId,
    uid,
    ownerId: uid,
    blendId: cleanBlendId,
    blendName: cleanBlendName,
    mesSazonalidade,
    mesSazonalidadeNumero,
    fcmTopic,
    fcmTriggerReady: true,
    status: 'ativo',
    triggerSource,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const cleanSeason = sanitizeText(
    input.periodoSazonal || resolved.periodoSazonal,
    LEMBRETES_PUSH_CONSTRAINTS.MAX_SEASON_LABEL_LEN
  );
  if (cleanSeason) payload.periodoSazonal = cleanSeason;

  const cleanEst = sanitizeText(
    input.establishmentName || authCtx.establishmentName,
    LEMBRETES_PUSH_CONSTRAINTS.MAX_ESTABLISHMENT_LEN
  );
  if (cleanEst) payload.establishmentName = cleanEst;

  try {
    await setDoc(ref, payload);
  } catch (err) {
    handleLembreteFirestoreError(err, LembreteOperationType.CREATE, docPath);
  }

  // Configure Firebase Cloud Messaging opt-in & notify local history/SW non-blockingly
  try {
    const fcm = await loadFcmSubscription(uid);
    if (!fcm.enabled || !fcm.seasonalStockAlerts) {
      await enableFcmPushAlerts({
        uid,
        seasonalStockAlerts: true,
        newBlendLaunches: fcm.newBlendLaunches,
        monthlyReorder: fcm.monthlyReorder,
      }).catch(() => {});
    }

    const todayStr = formatLocalDate(new Date());
    const triggerTitle = `Talchá FCM • Lembrete Sazonal: ${cleanBlendName}`;
    const triggerBody = `Gatilho configurado em ${mesSazonalidade} (${cleanSeason || 'Alta Temporada'}) para reposição B2B no Firebase Messaging.`;

    await dispatchScheduledSeasonalPush({
      reminderId: docId,
      title: triggerTitle,
      body: triggerBody,
      blendId: cleanBlendId,
      blendName: cleanBlendName,
      topic: fcmTopic,
      actionUrl: '/?mode=catalogo',
      forceDisplay: false,
    }).catch(() => {});

    fetch('/api/notifications/seasonal-reminders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: docId,
        uid,
        blendId: cleanBlendId,
        blendName: cleanBlendName,
        topic: fcmTopic,
        triggerType: 'season_start',
        scheduledDate: addDaysToDateStr(todayStr, 0),
        scheduledTime: '09:00',
        scheduledForIso: new Date().toISOString(),
        status: 'ativo',
        title: triggerTitle,
        message: triggerBody,
      }),
    }).catch(() => {});
  } catch {
    // Firestore lembretes_push write succeeded; non-critical client notification helpers never break primary save
  }

  const record: LembretePushRecord = {
    id: docId,
    uid,
    ownerId: uid,
    blendId: cleanBlendId,
    blendName: cleanBlendName,
    mesSazonalidade,
    mesSazonalidadeNumero,
    periodoSazonal: cleanSeason || undefined,
    fcmTopic,
    fcmTriggerReady: true,
    status: 'ativo',
    triggerSource,
    establishmentName: cleanEst || undefined,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  try {
    window.dispatchEvent(
      new CustomEvent('talcha_lembretes_push_updated', { detail: record })
    );
  } catch {}

  return record;
}

export function subscribeLembretesPush(opts: {
  uid?: string | null;
  isAdmin?: boolean;
  onUpdate: (items: LembretePushRecord[]) => void;
  onError?: (err: unknown) => void;
}): Unsubscribe {
  const auth = getAuthInstance();
  const activeAuthUid = auth?.currentUser?.uid || '';
  const cleanUid = sanitizeId(String(activeAuthUid || opts.uid || ''), '');

  if (!cleanUid || !auth?.currentUser) {
    opts.onUpdate([]);
    return () => {};
  }

  testLembretesConnection().catch(() => {});

  const db = getDb();
  const q = opts.isAdmin
    ? query(collection(db, 'lembretes_push'), limit(100))
    : query(
        collection(db, 'lembretes_push'),
        where('ownerId', '==', cleanUid),
        limit(50)
      );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: LembretePushRecord[] = [];
      snapshot.forEach((docSnap) => {
        const d = docSnap.data() || {};
        const id = String(d.id || docSnap.id || '');
        if (!id) return;
        const mesRaw = String(d.mesSazonalidade || 'Junho') as MesSazonalidadePt;
        const mesSazonalidade = MESES_SAZONALIDADE_PT.includes(mesRaw)
          ? mesRaw
          : 'Junho';
        items.push({
          id,
          uid: String(d.uid || cleanUid),
          ownerId: String(d.ownerId || cleanUid),
          blendId: String(d.blendId || ''),
          blendName: String(d.blendName || ''),
          mesSazonalidade,
          mesSazonalidadeNumero: Number(d.mesSazonalidadeNumero || 6),
          periodoSazonal:
            typeof d.periodoSazonal === 'string' ? d.periodoSazonal : undefined,
          fcmTopic:
            d.fcmTopic === 'new_blend_launches'
              ? 'new_blend_launches'
              : 'seasonal_stock_restock',
          fcmTriggerReady: Boolean(d.fcmTriggerReady),
          status: (d.status || 'ativo') as LembretePushStatus,
          triggerSource: (d.triggerSource ||
            'dashboard_blend_card') as LembretePushTriggerSource,
          establishmentName:
            typeof d.establishmentName === 'string'
              ? d.establishmentName
              : undefined,
          createdAt: d.createdAt,
          updatedAt: d.updatedAt,
        });
      });

      items.sort((a, b) => {
        const aSec =
          typeof a.createdAt?.seconds === 'number'
            ? a.createdAt.seconds
            : Date.parse(String(a.createdAt || '')) / 1000 || 0;
        const bSec =
          typeof b.createdAt?.seconds === 'number'
            ? b.createdAt.seconds
            : Date.parse(String(b.createdAt || '')) / 1000 || 0;
        return bSec - aSec;
      });

      opts.onUpdate(items);
    },
    (err) => {
      opts.onError?.(err);
      try {
        handleLembreteFirestoreError(
          err,
          LembreteOperationType.LIST,
          'lembretes_push'
        );
      } catch (handledErr) {
        console.warn('[lembretes_push] Listener error logged:', handledErr);
      }
    }
  );
}

export async function removeBlendLembretePush(lembreteId: string): Promise<void> {
  const cleanId = sanitizeId(lembreteId, '');
  if (!cleanId) return;
  const db = getDb();
  const docPath = `lembretes_push/${cleanId}`;
  try {
    await deleteDoc(doc(db, 'lembretes_push', cleanId));
  } catch (err) {
    handleLembreteFirestoreError(err, LembreteOperationType.DELETE, docPath);
  }
}
