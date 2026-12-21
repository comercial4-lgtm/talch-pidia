/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  deleteToken,
  getMessaging,
  getToken,
  isSupported as isFcmBrowserSupported,
  onMessage,
  type Messaging,
  type Unsubscribe,
} from 'firebase/messaging';
import {
  doc as fsDoc,
  getDoc as fsGetDoc,
  getFirestore,
  initializeFirestore,
  serverTimestamp as fsServerTimestamp,
  setDoc as fsSetDoc,
  updateDoc as fsUpdateDoc,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

export type FcmTopicId =
  | 'seasonal_stock_restock'
  | 'new_blend_launches'
  | 'monthly_reorder';

export type FcmTokenStatus =
  | 'disabled'
  | 'active'
  | 'sw_ready_no_vapid'
  | 'permission_denied'
  | 'unsupported';

export interface FcmSubscriptionState {
  enabled: boolean;
  seasonalStockAlerts: boolean;
  newBlendLaunches: boolean;
  monthlyReorder: boolean;
  fcmToken: string;
  permissionStatus: NotificationPermission | 'unsupported';
  fcmSupported: boolean;
  tokenStatus: FcmTokenStatus;
  topics: FcmTopicId[];
  syncedToCloud: boolean;
  lastSyncedAt: string | null;
  statusMessage?: string | null;
}

const PUSH_PREFS_KEY = 'talchapidia_push_prefs';
const FCM_META_KEY = 'talchapidia_fcm_meta_v1';

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

let standaloneDb: ReturnType<typeof getFirestore> | null = null;
function getStandaloneDb() {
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

function sanitizeUid(raw?: string | null): string {
  return String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 128);
}

export function buildSubscribedTopics(prefs: {
  enabled: boolean;
  seasonalStockAlerts: boolean;
  newBlendLaunches: boolean;
  monthlyReorder: boolean;
}): FcmTopicId[] {
  if (!prefs.enabled) return [];
  const topics: FcmTopicId[] = [];
  if (prefs.seasonalStockAlerts) topics.push('seasonal_stock_restock');
  if (prefs.newBlendLaunches) topics.push('new_blend_launches');
  if (prefs.monthlyReorder) topics.push('monthly_reorder');
  return topics;
}

function readLocalFcmState(): FcmSubscriptionState {
  const permissionStatus: NotificationPermission | 'unsupported' =
    typeof window !== 'undefined' && 'Notification' in window
      ? Notification.permission
      : 'unsupported';

  let rawPrefs: any = {};
  let rawMeta: any = {};
  try {
    const p = localStorage.getItem(PUSH_PREFS_KEY);
    if (p) rawPrefs = JSON.parse(p);
  } catch {}
  try {
    const m = localStorage.getItem(FCM_META_KEY);
    if (m) rawMeta = JSON.parse(m);
  } catch {}

  const seasonalStockAlerts =
    typeof rawPrefs.seasonalStockAlerts === 'boolean'
      ? rawPrefs.seasonalStockAlerts
      : typeof rawPrefs.stockAlerts === 'boolean'
      ? rawPrefs.stockAlerts
      : true;
  const newBlendLaunches =
    typeof rawPrefs.newBlendLaunches === 'boolean'
      ? rawPrefs.newBlendLaunches
      : typeof rawPrefs.newLaunches === 'boolean'
      ? rawPrefs.newLaunches
      : true;
  const monthlyReorder =
    typeof rawPrefs.monthlyReorder === 'boolean' ? rawPrefs.monthlyReorder : true;
  const enabled =
    typeof rawPrefs.enabled === 'boolean'
      ? rawPrefs.enabled
      : permissionStatus === 'granted';

  const fcmToken = typeof rawMeta.fcmToken === 'string' ? rawMeta.fcmToken : '';
  const topics = buildSubscribedTopics({
    enabled,
    seasonalStockAlerts,
    newBlendLaunches,
    monthlyReorder,
  });

  let tokenStatus: FcmTokenStatus = 'disabled';
  if (permissionStatus === 'unsupported') tokenStatus = 'unsupported';
  else if (permissionStatus === 'denied') tokenStatus = 'permission_denied';
  else if (enabled && fcmToken) tokenStatus = 'active';
  else if (enabled) tokenStatus = rawMeta.tokenStatus || 'sw_ready_no_vapid';

  return {
    enabled,
    seasonalStockAlerts,
    newBlendLaunches,
    monthlyReorder,
    fcmToken,
    permissionStatus,
    fcmSupported:
      typeof window !== 'undefined' &&
      'serviceWorker' in navigator &&
      'Notification' in window,
    tokenStatus,
    topics,
    syncedToCloud: Boolean(rawMeta.syncedToCloud),
    lastSyncedAt: typeof rawMeta.lastSyncedAt === 'string' ? rawMeta.lastSyncedAt : null,
    statusMessage:
      typeof rawMeta.statusMessage === 'string' ? rawMeta.statusMessage : null,
  };
}

function persistLocalFcmState(next: FcmSubscriptionState) {
  try {
    const existingRaw = localStorage.getItem(PUSH_PREFS_KEY);
    const existingPrefs = existingRaw ? JSON.parse(existingRaw) : {};
    const mergedPrefs = {
      ...existingPrefs,
      enabled: next.enabled,
      newLaunches: next.newBlendLaunches,
      stockAlerts: next.seasonalStockAlerts,
      seasonalStockAlerts: next.seasonalStockAlerts,
      newBlendLaunches: next.newBlendLaunches,
      monthlyReorder: next.monthlyReorder,
    };
    localStorage.setItem(PUSH_PREFS_KEY, JSON.stringify(mergedPrefs));
    localStorage.setItem(
      FCM_META_KEY,
      JSON.stringify({
        fcmToken: next.fcmToken || '',
        tokenStatus: next.tokenStatus,
        syncedToCloud: next.syncedToCloud,
        lastSyncedAt: next.lastSyncedAt,
        statusMessage: next.statusMessage || null,
      })
    );
  } catch {}

  const notifSvc = getBridge()?.notifications;
  if (notifSvc?.savePreferences) {
    try {
      notifSvc.savePreferences({
        enabled: next.enabled,
        newLaunches: next.newBlendLaunches,
        stockAlerts: next.seasonalStockAlerts,
        monthlyReorder: next.monthlyReorder,
      });
    } catch {}
  }

  try {
    window.dispatchEvent(new CustomEvent('talcha_fcm_updated', { detail: next }));
  } catch {}
}

let cachedVapidKey: string | null = null;
async function resolvePublicVapidKey(): Promise<string> {
  if (cachedVapidKey !== null) return cachedVapidKey;
  const envKey =
    (typeof import.meta !== 'undefined' &&
      (import.meta as any).env?.VITE_FIREBASE_VAPID_KEY) ||
    '';
  if (String(envKey).trim()) {
    cachedVapidKey = String(envKey).trim();
    return cachedVapidKey;
  }
  try {
    const res = await fetch('/api/config/public-fcm');
    if (res.ok) {
      const data = await res.json();
      cachedVapidKey = String(data?.vapidKey || '').trim();
      return cachedVapidKey;
    }
  } catch {}
  cachedVapidKey = '';
  return '';
}

async function getActiveServiceWorkerRegistration(): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return null;
  try {
    const existing = await navigator.serviceWorker.getRegistration('/');
    if (existing) return existing;
    return await navigator.serviceWorker.register('/sw.js', { scope: '/' });
  } catch (err) {
    console.warn('[Talchá FCM] Service Worker registration warning:', err);
    return null;
  }
}

let foregroundUnsubscribe: Unsubscribe | null = null;
let swMessageBound = false;
let cachedMessaging: Messaging | null = null;

async function getFcmMessagingInstance(): Promise<Messaging | null> {
  if (cachedMessaging) return cachedMessaging;
  try {
    const supported = await isFcmBrowserSupported();
    if (!supported) return null;
    cachedMessaging = getMessaging(app);
    return cachedMessaging;
  } catch (err) {
    console.warn('[Talchá FCM] Browser messaging unavailable:', err);
    return null;
  }
}

function dispatchIncomingPush(payload: {
  title: string;
  body: string;
  type: 'launch' | 'stock_critical' | 'restock';
  blendId?: string;
  blendName?: string;
  actionUrl?: string;
  topic?: string;
}) {
  const current = readLocalFcmState();
  if (!current.enabled) return;
  if (payload.topic === 'seasonal_stock_restock' && !current.seasonalStockAlerts) return;
  if (payload.topic === 'new_blend_launches' && !current.newBlendLaunches) return;

  const notifSvc = getBridge()?.notifications;
  if (notifSvc?.addAlertToHistory) {
    try {
      notifSvc.addAlertToHistory({
        type: payload.type,
        title: payload.title,
        body: payload.body,
        blendId: payload.blendId,
        blendName: payload.blendName,
        priority: payload.type === 'stock_critical' ? 'alta' : 'moderada',
        actionUrl: payload.actionUrl || '/?mode=catalogo',
      });
    } catch {}
  }

  if (
    typeof window !== 'undefined' &&
    'Notification' in window &&
    Notification.permission === 'granted'
  ) {
    if (notifSvc?.showNotification) {
      notifSvc
        .showNotification(payload.title, {
          body: payload.body,
          icon: '/icon.svg',
          badge: '/icon.svg',
          tag: `talcha-fcm-${Date.now()}`,
          data: {
            url: payload.actionUrl || '/?mode=catalogo',
            type: payload.type,
            blendId: payload.blendId,
            topic: payload.topic,
          },
        })
        .catch(() => {});
    } else {
      getActiveServiceWorkerRegistration().then((reg) => {
        if (reg?.showNotification) {
          reg
            .showNotification(payload.title, {
              body: payload.body,
              icon: '/icon.svg',
              badge: '/icon.svg',
              tag: `talcha-fcm-${Date.now()}`,
              data: { url: payload.actionUrl || '/?mode=catalogo' },
            })
            .catch(() => {});
        }
      });
    }
  }

  try {
    window.dispatchEvent(new CustomEvent('talcha_fcm_message', { detail: payload }));
  } catch {}
}

export async function dispatchScheduledSeasonalPush(payload: {
  reminderId?: string;
  title: string;
  body: string;
  blendId?: string;
  blendName?: string;
  topic?: 'seasonal_stock_restock' | 'new_blend_launches';
  actionUrl?: string;
  forceDisplay?: boolean;
}): Promise<{ deliveredNotification: boolean; loggedToHistory: boolean }> {
  const current = readLocalFcmState();
  const topic = payload.topic || 'seasonal_stock_restock';
  const type = topic === 'new_blend_launches' ? 'launch' : 'restock';
  const notifSvc = getBridge()?.notifications;

  if (!payload.forceDisplay && !current.enabled) {
    return { deliveredNotification: false, loggedToHistory: false };
  }

  let loggedToHistory = false;
  if (notifSvc?.addAlertToHistory) {
    try {
      notifSvc.addAlertToHistory({
        type,
        title: payload.title,
        body: payload.body,
        blendId: payload.blendId,
        blendName: payload.blendName,
        priority: 'alta',
        actionUrl: payload.actionUrl || '/?mode=catalogo',
      });
      loggedToHistory = true;
    } catch {}
  }

  let deliveredNotification = false;
  if (
    typeof window !== 'undefined' &&
    'Notification' in window &&
    Notification.permission === 'granted'
  ) {
    const targetUrl = payload.actionUrl || '/?mode=catalogo';
    const tag = `talcha-seasonal-${payload.reminderId || Date.now()}`;
    if (notifSvc?.showNotification) {
      try {
        await notifSvc.showNotification(payload.title, {
          body: payload.body,
          icon: '/icon-192.png',
          badge: '/icon-192.png',
          tag,
          data: {
            url: targetUrl,
            type,
            blendId: payload.blendId,
            blendName: payload.blendName,
            topic,
            reminderId: payload.reminderId,
          },
        });
        deliveredNotification = true;
      } catch {}
    }

    if (!deliveredNotification) {
      try {
        const reg = await getActiveServiceWorkerRegistration();
        if (reg?.showNotification) {
          await reg.showNotification(payload.title, {
            body: payload.body,
            icon: '/icon-192.png',
            badge: '/icon-192.png',
            tag,
            data: {
              url: targetUrl,
              type,
              blendId: payload.blendId,
              blendName: payload.blendName,
              topic,
              reminderId: payload.reminderId,
            },
          });
          deliveredNotification = true;
        }
      } catch {}
    }
  }

  try {
    window.dispatchEvent(
      new CustomEvent('talcha_fcm_message', {
        detail: {
          title: payload.title,
          body: payload.body,
          type,
          blendId: payload.blendId,
          blendName: payload.blendName,
          actionUrl: payload.actionUrl || '/?mode=catalogo',
          topic,
          reminderId: payload.reminderId,
        },
      })
    );
  } catch {}

  return { deliveredNotification, loggedToHistory };
}

export async function ensureFcmForegroundListener(): Promise<boolean> {
  if (typeof window === 'undefined') return false;

  if (!swMessageBound && 'serviceWorker' in navigator) {
    swMessageBound = true;
    navigator.serviceWorker.addEventListener('message', (event) => {
      if (event.data?.type === 'TALCHA_FCM_PUSH_RECEIVED' && event.data?.payload) {
        const p = event.data.payload;
        const notifSvc = getBridge()?.notifications;
        if (notifSvc?.addAlertToHistory) {
          const topic = p?.data?.topic || p?.data?.type || 'seasonal_stock_restock';
          notifSvc.addAlertToHistory({
            type: topic === 'new_blend_launches' ? 'launch' : 'restock',
            title: p.title || 'Talchá • Alerta B2B',
            body: p.body || 'Atualização recebida via Firebase Cloud Messaging.',
            blendId: p?.data?.blendId,
            blendName: p?.data?.blendName,
            priority: 'alta',
            actionUrl: p?.data?.url || '/?mode=catalogo',
          });
        }
      }
    });
  }

  if (foregroundUnsubscribe) return true;
  const messaging = await getFcmMessagingInstance();
  if (!messaging) return false;

  foregroundUnsubscribe = onMessage(messaging, (payload) => {
    const title =
      payload.notification?.title ||
      payload.data?.title ||
      'Talchá • Alerta B2B';
    const body =
      payload.notification?.body ||
      payload.data?.body ||
      'Reposição de estoque sazonal ou novo blend disponível.';
    const rawTopic = payload.data?.topic || payload.data?.type || '';
    const isLaunch =
      rawTopic.includes('launch') || rawTopic.includes('blend');

    dispatchIncomingPush({
      title,
      body,
      type: isLaunch ? 'launch' : 'restock',
      blendId: payload.data?.blendId,
      blendName: payload.data?.blendName,
      actionUrl: payload.fcmOptions?.link || payload.data?.url || '/?mode=catalogo',
      topic: isLaunch ? 'new_blend_launches' : 'seasonal_stock_restock',
    });
  });

  return true;
}

function resolveActiveAuthUser(explicitUid?: string | null): {
  uid: string;
  emailVerified: boolean;
} | null {
  const bridge = getBridge();
  const bridgeUser = bridge?.firebase?.auth?.currentUser;
  if (bridgeUser?.uid) {
    return {
      uid: sanitizeUid(bridgeUser.uid),
      emailVerified: Boolean(bridgeUser.emailVerified),
    };
  }
  const cleanExplicit = sanitizeUid(explicitUid);
  if (cleanExplicit) {
    return { uid: cleanExplicit, emailVerified: true };
  }
  return null;
}

async function syncPushSubscriptionToFirestore(
  state: FcmSubscriptionState,
  explicitUid?: string | null
): Promise<boolean> {
  const authUser = resolveActiveAuthUser(explicitUid);
  if (!authUser?.uid) return false;

  // Always record non-secret topic opt-in audit in backend
  try {
    await fetch('/api/notifications/subscriptions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        uid: authUser.uid,
        enabled: state.enabled,
        seasonalStockAlerts: state.seasonalStockAlerts,
        newBlendLaunches: state.newBlendLaunches,
        monthlyReorder: state.monthlyReorder,
        topics: state.topics,
        permissionStatus: state.permissionStatus,
        hasFcmToken: Boolean(state.fcmToken),
      }),
    });
  } catch {}

  if (!authUser.emailVerified) return false;

  const bridge = getBridge();
  const fb = bridge?.firebase;
  const docPath = `push_subscriptions/${authUser.uid}`;

  const docData: Record<string, any> = {
    uid: authUser.uid,
    ownerId: authUser.uid,
    enabled: state.enabled,
    seasonalStockAlerts: state.seasonalStockAlerts,
    newBlendLaunches: state.newBlendLaunches,
    monthlyReorder: state.monthlyReorder,
    permissionStatus: state.permissionStatus,
    topics: state.topics.slice(0, 10),
    platform:
      typeof navigator !== 'undefined'
        ? String(navigator.platform || 'web').slice(0, 64)
        : 'web',
    updatedAt: fb?.serverTimestamp ? fb.serverTimestamp() : fsServerTimestamp(),
  };

  if (state.fcmToken) {
    docData.fcmToken = state.fcmToken.slice(0, 512);
  }

  try {
    if (fb?.db && fb?.doc && fb?.setDoc) {
      const ref = fb.doc(fb.db, 'push_subscriptions', authUser.uid);
      const snap = fb.getDoc ? await fb.getDoc(ref) : null;
      if (snap?.exists?.()) {
        const updatePayload = { ...docData };
        delete updatePayload.uid;
        delete updatePayload.ownerId;
        await fb.updateDoc(ref, updatePayload);
      } else {
        await fb.setDoc(ref, {
          ...docData,
          createdAt: fb.serverTimestamp(),
        });
      }
      return true;
    }

    const db = getStandaloneDb();
    const ref = fsDoc(db, 'push_subscriptions', authUser.uid);
    const snap = await fsGetDoc(ref);
    if (snap.exists()) {
      const updatePayload = { ...docData };
      delete updatePayload.uid;
      delete updatePayload.ownerId;
      await fsUpdateDoc(ref, updatePayload);
    } else {
      await fsSetDoc(ref, {
        ...docData,
        createdAt: fsServerTimestamp(),
      });
    }
    return true;
  } catch (err) {
    if (fb?.handleFirestoreError && fb?.OperationType) {
      try {
        fb.handleFirestoreError(err, fb.OperationType.WRITE, docPath);
      } catch {}
    } else {
      console.warn('[Talchá FCM] Firestore sync warning:', err);
    }
    return false;
  }
}

export async function loadFcmSubscription(
  explicitUid?: string | null
): Promise<FcmSubscriptionState> {
  const local = readLocalFcmState();
  const browserSupported = await isFcmBrowserSupported().catch(() => false);
  local.fcmSupported =
    browserSupported ||
    (typeof window !== 'undefined' &&
      'serviceWorker' in navigator &&
      'Notification' in window);

  if (local.permissionStatus === 'granted' && local.enabled) {
    ensureFcmForegroundListener().catch(() => {});
  }

  const authUser = resolveActiveAuthUser(explicitUid);
  if (!authUser?.uid) return local;

  const bridge = getBridge();
  const fb = bridge?.firebase;

  try {
    let cloudData: Record<string, any> | null = null;
    if (fb?.db && fb?.doc && fb?.getDoc) {
      const snap = await fb.getDoc(
        fb.doc(fb.db, 'push_subscriptions', authUser.uid)
      );
      if (snap?.exists?.()) cloudData = snap.data() || null;
    } else {
      const snap = await fsGetDoc(
        fsDoc(getStandaloneDb(), 'push_subscriptions', authUser.uid)
      );
      if (snap.exists()) cloudData = snap.data() || null;
    }

    if (cloudData) {
      const seasonal =
        typeof cloudData.seasonalStockAlerts === 'boolean'
          ? cloudData.seasonalStockAlerts
          : local.seasonalStockAlerts;
      const launches =
        typeof cloudData.newBlendLaunches === 'boolean'
          ? cloudData.newBlendLaunches
          : local.newBlendLaunches;
      const reorder =
        typeof cloudData.monthlyReorder === 'boolean'
          ? cloudData.monthlyReorder
          : local.monthlyReorder;
      const enabled =
        typeof cloudData.enabled === 'boolean'
          ? cloudData.enabled
          : local.enabled;
      const fcmToken =
        typeof cloudData.fcmToken === 'string' && cloudData.fcmToken
          ? cloudData.fcmToken
          : local.fcmToken;

      const merged: FcmSubscriptionState = {
        ...local,
        enabled,
        seasonalStockAlerts: seasonal,
        newBlendLaunches: launches,
        monthlyReorder: reorder,
        fcmToken,
        topics: buildSubscribedTopics({
          enabled,
          seasonalStockAlerts: seasonal,
          newBlendLaunches: launches,
          monthlyReorder: reorder,
        }),
        tokenStatus:
          local.permissionStatus === 'denied'
            ? 'permission_denied'
            : enabled && fcmToken
            ? 'active'
            : enabled
            ? 'sw_ready_no_vapid'
            : 'disabled',
        syncedToCloud: true,
        lastSyncedAt: new Date().toISOString(),
      };
      persistLocalFcmState(merged);
      return merged;
    }
  } catch (err) {
    console.warn('[Talchá FCM] Failed loading Firestore subscription:', err);
  }

  return local;
}

export async function enableFcmPushAlerts(opts?: {
  uid?: string | null;
  seasonalStockAlerts?: boolean;
  newBlendLaunches?: boolean;
  monthlyReorder?: boolean;
}): Promise<FcmSubscriptionState> {
  const prev = readLocalFcmState();
  const seasonalStockAlerts =
    opts?.seasonalStockAlerts ?? prev.seasonalStockAlerts;
  const newBlendLaunches = opts?.newBlendLaunches ?? prev.newBlendLaunches;
  const monthlyReorder = opts?.monthlyReorder ?? prev.monthlyReorder;

  if (
    typeof window === 'undefined' ||
    !('Notification' in window) ||
    !('serviceWorker' in navigator)
  ) {
    const unsupported: FcmSubscriptionState = {
      ...prev,
      enabled: false,
      seasonalStockAlerts,
      newBlendLaunches,
      monthlyReorder,
      fcmSupported: false,
      permissionStatus: 'unsupported',
      tokenStatus: 'unsupported',
      topics: [],
      statusMessage:
        'Este navegador não oferece suporte a Web Push / Service Worker.',
    };
    persistLocalFcmState(unsupported);
    return unsupported;
  }

  let permission: NotificationPermission = Notification.permission;
  if (permission !== 'granted') {
    try {
      permission = await Notification.requestPermission();
    } catch {
      permission = Notification.permission;
    }
  }

  if (permission !== 'granted') {
    const deniedState: FcmSubscriptionState = {
      ...prev,
      enabled: false,
      seasonalStockAlerts,
      newBlendLaunches,
      monthlyReorder,
      permissionStatus: permission,
      tokenStatus:
        permission === 'denied' ? 'permission_denied' : 'disabled',
      topics: [],
      statusMessage:
        permission === 'denied'
          ? 'Permissão bloqueada no navegador. Libere as notificações no cadeado da URL.'
          : 'Permissão de notificações não confirmada.',
    };
    persistLocalFcmState(deniedState);
    await syncPushSubscriptionToFirestore(deniedState, opts?.uid);
    return deniedState;
  }

  const swReg = await getActiveServiceWorkerRegistration();
  const messaging = await getFcmMessagingInstance();
  await ensureFcmForegroundListener();

  let fcmToken = prev.fcmToken || '';
  let tokenStatus: FcmTokenStatus = fcmToken ? 'active' : 'sw_ready_no_vapid';
  let statusMessage: string | null = null;

  if (messaging && swReg) {
    const vapidKey = await resolvePublicVapidKey();
    try {
      const tokenResult = await getToken(
        messaging,
        vapidKey
          ? { vapidKey, serviceWorkerRegistration: swReg }
          : { serviceWorkerRegistration: swReg }
      );
      if (tokenResult) {
        fcmToken = tokenResult;
        tokenStatus = 'active';
      }
    } catch (err: any) {
      const msg = String(err?.message || err || '');
      tokenStatus = 'sw_ready_no_vapid';
      if (!vapidKey) {
        statusMessage =
          'Canal Service Worker e Firestore ativo. Adicione VITE_FIREBASE_VAPID_KEY para token FCM externo.';
      } else {
        statusMessage = `Service Worker ativo; registro FCM aguardando permissão push (${msg.slice(
          0,
          70
        )}).`;
      }
    }
  }

  const nextState: FcmSubscriptionState = {
    enabled: true,
    seasonalStockAlerts,
    newBlendLaunches,
    monthlyReorder,
    fcmToken,
    permissionStatus: 'granted',
    fcmSupported: Boolean(messaging),
    tokenStatus,
    topics: buildSubscribedTopics({
      enabled: true,
      seasonalStockAlerts,
      newBlendLaunches,
      monthlyReorder,
    }),
    syncedToCloud: false,
    lastSyncedAt: new Date().toISOString(),
    statusMessage,
  };

  const synced = await syncPushSubscriptionToFirestore(nextState, opts?.uid);
  nextState.syncedToCloud = synced;
  persistLocalFcmState(nextState);

  dispatchIncomingPush({
    title: '🌿 Alertas Push Talchá (FCM) Ativados',
    body: 'Você receberá notificações sobre reposição de chás sazonais e novos lançamentos de blends.',
    type: 'launch',
    actionUrl: '/?mode=dashboard',
    topic: newBlendLaunches ? 'new_blend_launches' : 'seasonal_stock_restock',
  });

  return nextState;
}

export async function updateFcmTopicPreferences(
  partial: Partial<
    Pick<
      FcmSubscriptionState,
      'enabled' | 'seasonalStockAlerts' | 'newBlendLaunches' | 'monthlyReorder'
    >
  >,
  explicitUid?: string | null
): Promise<FcmSubscriptionState> {
  const prev = readLocalFcmState();
  const nextEnabled =
    typeof partial.enabled === 'boolean' ? partial.enabled : prev.enabled;
  const nextSeasonal =
    typeof partial.seasonalStockAlerts === 'boolean'
      ? partial.seasonalStockAlerts
      : prev.seasonalStockAlerts;
  const nextLaunches =
    typeof partial.newBlendLaunches === 'boolean'
      ? partial.newBlendLaunches
      : prev.newBlendLaunches;
  const nextReorder =
    typeof partial.monthlyReorder === 'boolean'
      ? partial.monthlyReorder
      : prev.monthlyReorder;

  if (nextEnabled && prev.permissionStatus !== 'granted') {
    return enableFcmPushAlerts({
      uid: explicitUid,
      seasonalStockAlerts: nextSeasonal,
      newBlendLaunches: nextLaunches,
      monthlyReorder: nextReorder,
    });
  }

  let nextToken = prev.fcmToken;
  let nextStatus = prev.tokenStatus;

  if (!nextEnabled && prev.fcmToken) {
    try {
      const messaging = await getFcmMessagingInstance();
      if (messaging) await deleteToken(messaging);
    } catch {}
    nextToken = '';
    nextStatus = 'disabled';
  } else if (nextEnabled && nextToken) {
    nextStatus = 'active';
  } else if (nextEnabled) {
    nextStatus = 'sw_ready_no_vapid';
  } else {
    nextStatus = 'disabled';
  }

  const nextState: FcmSubscriptionState = {
    ...prev,
    enabled: nextEnabled,
    seasonalStockAlerts: nextSeasonal,
    newBlendLaunches: nextLaunches,
    monthlyReorder: nextReorder,
    fcmToken: nextToken,
    tokenStatus: nextStatus,
    topics: buildSubscribedTopics({
      enabled: nextEnabled,
      seasonalStockAlerts: nextSeasonal,
      newBlendLaunches: nextLaunches,
      monthlyReorder: nextReorder,
    }),
    lastSyncedAt: new Date().toISOString(),
  };

  const synced = await syncPushSubscriptionToFirestore(nextState, explicitUid);
  nextState.syncedToCloud = synced;
  persistLocalFcmState(nextState);
  return nextState;
}

export async function triggerFcmPreviewNotification(
  kind: 'seasonal_restock' | 'new_blend'
): Promise<boolean> {
  const current = readLocalFcmState();
  if (current.permissionStatus !== 'granted') {
    const enabledState = await enableFcmPushAlerts();
    if (enabledState.permissionStatus !== 'granted') return false;
  }

  const payload =
    kind === 'seasonal_restock'
      ? {
          title: '📦 Reposição Sazonal: White Tea Silver Needle & Doce Amêndoa',
          body: 'Novo lote sazonal homologado chegou ao CD São Paulo. Reserve cotas B2B antes da virada da safra.',
          type: 'restock' as const,
          blendId: 'doce-amendoa',
          blendName: 'Doce Amêndoa',
          actionUrl: '/?mode=catalogo',
          topic: 'seasonal_stock_restock',
        }
      : {
          title: '🍵 Novo Lançamento de Blend: Matcha Cerimonial Uji',
          body: 'Blend sazonal exclusivo de Kyoto recém-lançado no catálogo B2B com margem superior a 750%.',
          type: 'launch' as const,
          blendId: 'matcha-uji',
          blendName: 'Matcha Cerimonial Uji',
          actionUrl: '/?mode=catalogo',
          topic: 'new_blend_launches',
        };

  dispatchIncomingPush(payload);
  return true;
}

const talchaFcmApi = {
  loadFcmSubscription,
  enableFcmPushAlerts,
  updateFcmTopicPreferences,
  triggerFcmPreviewNotification,
  dispatchScheduledSeasonalPush,
  ensureFcmForegroundListener,
  buildSubscribedTopics,
};

if (typeof globalThis !== 'undefined') {
  (globalThis as any).__TALCHA_FCM__ = talchaFcmApi;
}

export default talchaFcmApi;
