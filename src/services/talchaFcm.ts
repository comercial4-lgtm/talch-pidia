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

export type FcmDigestFrequency = 'realtime' | 'daily_9am' | 'weekly_mon';

export interface FcmAutomationConfig {
  thresholdDays: 7 | 14 | 21 | 30;
  seasonalLeadDays: 0 | 7 | 14;
  digestFrequency: FcmDigestFrequency;
  quietHoursEnabled: boolean;
  quietStart: string;
  quietEnd: string;
}

export interface FcmHistoryItem {
  id: string;
  title: string;
  body: string;
  topic: FcmTopicId;
  type: 'launch' | 'stock_critical' | 'restock';
  timestamp: string;
  deliveredViaBrowser: boolean;
}

export interface FcmDiagnostics {
  swActive: boolean;
  swScope: string;
  vapidConfigured: boolean;
  permissionStatus: NotificationPermission | 'unsupported';
  fcmSupported: boolean;
  projectId: string;
  messagingSenderId: string;
  checkedAt: string;
}

export const DEFAULT_FCM_AUTOMATION_CONFIG: FcmAutomationConfig = {
  thresholdDays: 14,
  seasonalLeadDays: 7,
  digestFrequency: 'realtime',
  quietHoursEnabled: true,
  quietStart: '21:00',
  quietEnd: '08:00',
};

const PUSH_PREFS_KEY = 'talchapidia_push_prefs';
const FCM_META_KEY = 'talchapidia_fcm_meta_v1';
const FCM_CONFIG_KEY_PREFIX = 'talchapidia_fcm_config_v1_';
const FCM_HISTORY_KEY_PREFIX = 'talchapidia_fcm_history_v1_';
const THRESHOLD_STORAGE_PREFIX = 'talchapidia_stock_threshold_days_v1_';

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

function getScopedKey(prefix: string, uid?: string | null): string {
  const clean = sanitizeUid(uid) || 'guest';
  return `${prefix}${clean}`;
}

export function loadFcmAutomationConfig(uid?: string | null): FcmAutomationConfig {
  const resolvedUid = sanitizeUid(uid) || sanitizeUid(getBridge()?.firebase?.auth?.currentUser?.uid) || 'guest';
  let stored: Partial<FcmAutomationConfig> = {};
  try {
    const raw = localStorage.getItem(`${FCM_CONFIG_KEY_PREFIX}${resolvedUid}`);
    if (raw) stored = JSON.parse(raw) || {};
  } catch {}

  let syncedThreshold: number | null = null;
  try {
    const tRaw = localStorage.getItem(`${THRESHOLD_STORAGE_PREFIX}${resolvedUid}`);
    const parsed = Number(tRaw);
    if ([7, 14, 21, 30].includes(parsed)) syncedThreshold = parsed;
  } catch {}

  const rawThreshold = syncedThreshold ?? Number(stored.thresholdDays);
  const thresholdDays: 7 | 14 | 21 | 30 = [7, 14, 21, 30].includes(rawThreshold)
    ? (rawThreshold as 7 | 14 | 21 | 30)
    : DEFAULT_FCM_AUTOMATION_CONFIG.thresholdDays;

  const rawLead = Number(stored.seasonalLeadDays);
  const seasonalLeadDays: 0 | 7 | 14 = [0, 7, 14].includes(rawLead)
    ? (rawLead as 0 | 7 | 14)
    : DEFAULT_FCM_AUTOMATION_CONFIG.seasonalLeadDays;

  const digestFrequency: FcmDigestFrequency =
    stored.digestFrequency === 'daily_9am' || stored.digestFrequency === 'weekly_mon'
      ? stored.digestFrequency
      : 'realtime';

  const quietStart =
    typeof stored.quietStart === 'string' && /^\d{2}:\d{2}$/.test(stored.quietStart)
      ? stored.quietStart
      : DEFAULT_FCM_AUTOMATION_CONFIG.quietStart;
  const quietEnd =
    typeof stored.quietEnd === 'string' && /^\d{2}:\d{2}$/.test(stored.quietEnd)
      ? stored.quietEnd
      : DEFAULT_FCM_AUTOMATION_CONFIG.quietEnd;

  return {
    thresholdDays,
    seasonalLeadDays,
    digestFrequency,
    quietHoursEnabled:
      typeof stored.quietHoursEnabled === 'boolean'
        ? stored.quietHoursEnabled
        : DEFAULT_FCM_AUTOMATION_CONFIG.quietHoursEnabled,
    quietStart,
    quietEnd,
  };
}

export function saveFcmAutomationConfig(
  uid: string | null | undefined,
  next: Partial<FcmAutomationConfig>
): FcmAutomationConfig {
  const resolvedUid = sanitizeUid(uid) || sanitizeUid(getBridge()?.firebase?.auth?.currentUser?.uid) || 'guest';
  const prev = loadFcmAutomationConfig(resolvedUid);
  const merged: FcmAutomationConfig = {
    thresholdDays: [7, 14, 21, 30].includes(Number(next.thresholdDays))
      ? (Number(next.thresholdDays) as 7 | 14 | 21 | 30)
      : prev.thresholdDays,
    seasonalLeadDays: [0, 7, 14].includes(Number(next.seasonalLeadDays))
      ? (Number(next.seasonalLeadDays) as 0 | 7 | 14)
      : prev.seasonalLeadDays,
    digestFrequency:
      next.digestFrequency === 'realtime' ||
      next.digestFrequency === 'daily_9am' ||
      next.digestFrequency === 'weekly_mon'
        ? next.digestFrequency
        : prev.digestFrequency,
    quietHoursEnabled:
      typeof next.quietHoursEnabled === 'boolean'
        ? next.quietHoursEnabled
        : prev.quietHoursEnabled,
    quietStart:
      typeof next.quietStart === 'string' && /^\d{2}:\d{2}$/.test(next.quietStart)
        ? next.quietStart
        : prev.quietStart,
    quietEnd:
      typeof next.quietEnd === 'string' && /^\d{2}:\d{2}$/.test(next.quietEnd)
        ? next.quietEnd
        : prev.quietEnd,
  };

  try {
    localStorage.setItem(`${FCM_CONFIG_KEY_PREFIX}${resolvedUid}`, JSON.stringify(merged));
    if (merged.thresholdDays !== prev.thresholdDays || typeof next.thresholdDays === 'number') {
      localStorage.setItem(`${THRESHOLD_STORAGE_PREFIX}${resolvedUid}`, String(merged.thresholdDays));
      window.dispatchEvent(
        new CustomEvent('talcha_threshold_changed', {
          detail: { days: merged.thresholdDays },
        })
      );
    }
    window.dispatchEvent(
      new CustomEvent('talcha_fcm_config_updated', { detail: merged })
    );
  } catch {}

  return merged;
}

export function loadFcmHistory(uid?: string | null): FcmHistoryItem[] {
  const key = getScopedKey(
    FCM_HISTORY_KEY_PREFIX,
    uid || getBridge()?.firebase?.auth?.currentUser?.uid
  );
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 15) : [];
  } catch {
    return [];
  }
}

function appendFcmHistory(item: Omit<FcmHistoryItem, 'id' | 'timestamp'>, uid?: string | null) {
  const resolvedUid = sanitizeUid(uid) || sanitizeUid(getBridge()?.firebase?.auth?.currentUser?.uid) || 'guest';
  const key = `${FCM_HISTORY_KEY_PREFIX}${resolvedUid}`;
  const entry: FcmHistoryItem = {
    ...item,
    id: `fcm_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toISOString(),
  };
  try {
    const existing = loadFcmHistory(resolvedUid);
    const updated = [entry, ...existing].slice(0, 15);
    localStorage.setItem(key, JSON.stringify(updated));
    window.dispatchEvent(
      new CustomEvent('talcha_fcm_history_updated', { detail: updated })
    );
  } catch {}
}

export function clearFcmHistory(uid?: string | null) {
  const resolvedUid = sanitizeUid(uid) || sanitizeUid(getBridge()?.firebase?.auth?.currentUser?.uid) || 'guest';
  try {
    localStorage.removeItem(`${FCM_HISTORY_KEY_PREFIX}${resolvedUid}`);
    window.dispatchEvent(
      new CustomEvent('talcha_fcm_history_updated', { detail: [] })
    );
  } catch {}
}

export async function getFcmDiagnostics(): Promise<FcmDiagnostics> {
  const permissionStatus: NotificationPermission | 'unsupported' =
    typeof window !== 'undefined' && 'Notification' in window
      ? Notification.permission
      : 'unsupported';

  let swActive = false;
  let swScope = '';
  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    try {
      const reg = await navigator.serviceWorker.getRegistration('/');
      if (reg && (reg.active || reg.waiting || reg.installing)) {
        swActive = Boolean(reg.active);
        swScope = reg.scope || '/';
      }
    } catch {}
  }

  let vapidConfigured = Boolean(
    typeof import.meta !== 'undefined' &&
      String((import.meta as any).env?.VITE_FIREBASE_VAPID_KEY || '').trim()
  );
  let projectId = firebaseConfig.projectId || 'gen-lang-client-0463531550';
  let messagingSenderId = firebaseConfig.messagingSenderId || '319883251550';
  try {
    const res = await fetch('/api/config/public-fcm');
    if (res.ok) {
      const data = await res.json();
      if (typeof data?.hasVapidKey === 'boolean') {
        vapidConfigured = vapidConfigured || data.hasVapidKey;
      }
      if (typeof data?.projectId === 'string' && data.projectId) projectId = data.projectId;
      if (typeof data?.messagingSenderId === 'string' && data.messagingSenderId) {
        messagingSenderId = data.messagingSenderId;
      }
    }
  } catch {}

  const fcmSupported = await isFcmBrowserSupported().catch(() => false);

  return {
    swActive,
    swScope,
    vapidConfigured,
    permissionStatus,
    fcmSupported,
    projectId,
    messagingSenderId,
    checkedAt: new Date().toISOString(),
  };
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

function dispatchIncomingPush(
  payload: {
    title: string;
    body: string;
    type: 'launch' | 'stock_critical' | 'restock';
    blendId?: string;
    blendName?: string;
    actionUrl?: string;
    topic?: string;
  },
  options?: { forceLog?: boolean; uid?: string | null }
) {
  const current = readLocalFcmState();
  const resolvedTopic: FcmTopicId =
    payload.topic === 'new_blend_launches' || payload.topic === 'monthly_reorder'
      ? payload.topic
      : 'seasonal_stock_restock';

  if (!options?.forceLog) {
    if (!current.enabled) return;
    if (resolvedTopic === 'seasonal_stock_restock' && !current.seasonalStockAlerts) return;
    if (resolvedTopic === 'new_blend_launches' && !current.newBlendLaunches) return;
    if (resolvedTopic === 'monthly_reorder' && !current.monthlyReorder) return;
  }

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

  const canShowBrowser =
    typeof window !== 'undefined' &&
    'Notification' in window &&
    Notification.permission === 'granted' &&
    (options?.forceLog || current.enabled);

  if (canShowBrowser) {
    if (notifSvc?.showNotification) {
      notifSvc
        .showNotification(payload.title, {
          body: payload.body,
          icon: '/icon-192.png',
          badge: '/icon-192.png',
          tag: `talcha-fcm-${Date.now()}`,
          data: {
            url: payload.actionUrl || '/?mode=catalogo',
            type: payload.type,
            blendId: payload.blendId,
            topic: resolvedTopic,
          },
        })
        .catch(() => {});
    } else {
      getActiveServiceWorkerRegistration().then((reg) => {
        if (reg?.showNotification) {
          reg
            .showNotification(payload.title, {
              body: payload.body,
              icon: '/icon-192.png',
              badge: '/icon-192.png',
              tag: `talcha-fcm-${Date.now()}`,
              data: { url: payload.actionUrl || '/?mode=catalogo', topic: resolvedTopic },
            })
            .catch(() => {});
        }
      });
    }
  }

  appendFcmHistory(
    {
      title: payload.title,
      body: payload.body,
      topic: resolvedTopic,
      type: payload.type,
      deliveredViaBrowser: canShowBrowser,
    },
    options?.uid
  );

  try {
    window.dispatchEvent(new CustomEvent('talcha_fcm_message', { detail: { ...payload, topic: resolvedTopic } }));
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
  explicitUid?: string | null,
  options?: { clearToken?: boolean }
): Promise<boolean> {
  const authUser = resolveActiveAuthUser(explicitUid);
  if (!authUser?.uid) return false;

  // Always record non-secret topic opt-in audit in backend (authenticated)
  try {
    const liveUser = getBridge()?.firebase?.auth?.currentUser;
    const idToken =
      liveUser && typeof liveUser.getIdToken === 'function'
        ? await liveUser.getIdToken().catch(() => null)
        : null;
    if (idToken) {
      await fetch('/api/notifications/subscriptions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          enabled: state.enabled,
          seasonalStockAlerts: state.seasonalStockAlerts,
          newBlendLaunches: state.newBlendLaunches,
          monthlyReorder: state.monthlyReorder,
          topics: state.topics,
          permissionStatus: state.permissionStatus,
          hasFcmToken: Boolean(state.fcmToken),
        }),
      });
    }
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

  if (options?.clearToken) {
    docData.fcmToken = '';
  } else if (state.fcmToken) {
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

export async function refreshFcmToken(
  explicitUid?: string | null
): Promise<FcmSubscriptionState> {
  const prev = readLocalFcmState();
  const swReg = await getActiveServiceWorkerRegistration();
  const messaging = await getFcmMessagingInstance();
  let fcmToken = prev.fcmToken;
  let tokenStatus: FcmTokenStatus = prev.tokenStatus;
  let statusMessage: string | null = null;

  if (prev.permissionStatus !== 'granted') {
    statusMessage = 'Permissão de notificação pendente no navegador.';
  } else if (!messaging || !swReg) {
    tokenStatus = 'sw_ready_no_vapid';
    statusMessage = 'Service Worker registrado; aguardando suporte FCM do navegador.';
  } else {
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
        statusMessage = 'Token FCM renovado com sucesso.';
      }
    } catch {
      tokenStatus = fcmToken ? 'active' : 'sw_ready_no_vapid';
      statusMessage = !vapidKey
        ? 'Canal Service Worker ativo. Configure VITE_FIREBASE_VAPID_KEY para emitir token Web Push externo.'
        : 'Não foi possível renovar o token neste ambiente.';
    }
  }

  const nextState: FcmSubscriptionState = {
    ...prev,
    fcmToken,
    tokenStatus,
    statusMessage,
    lastSyncedAt: new Date().toISOString(),
  };
  const synced = await syncPushSubscriptionToFirestore(nextState, explicitUid);
  nextState.syncedToCloud = synced;
  persistLocalFcmState(nextState);
  return nextState;
}

export async function revokeFcmToken(
  explicitUid?: string | null
): Promise<FcmSubscriptionState> {
  const prev = readLocalFcmState();
  try {
    const messaging = await getFcmMessagingInstance();
    if (messaging) await deleteToken(messaging);
  } catch {}
  const nextState: FcmSubscriptionState = {
    ...prev,
    enabled: false,
    fcmToken: '',
    tokenStatus: prev.permissionStatus === 'denied' ? 'permission_denied' : 'disabled',
    topics: [],
    statusMessage: 'Token FCM revogado neste dispositivo.',
    lastSyncedAt: new Date().toISOString(),
  };
  const synced = await syncPushSubscriptionToFirestore(nextState, explicitUid, {
    clearToken: true,
  });
  nextState.syncedToCloud = synced;
  persistLocalFcmState(nextState);
  return nextState;
}

export async function triggerFcmPreviewNotification(
  kind: 'seasonal_restock' | 'new_blend' | 'monthly_reorder',
  uid?: string | null
): Promise<boolean> {
  const current = readLocalFcmState();
  let permissionOk = current.permissionStatus === 'granted';
  if (!permissionOk && current.permissionStatus === 'default') {
    const enabledState = await enableFcmPushAlerts({ uid });
    permissionOk = enabledState.permissionStatus === 'granted';
  }

  const cfg = loadFcmAutomationConfig(uid);
  const payload =
    kind === 'seasonal_restock'
      ? {
          title: 'Reposição Crítica: Doce Amêndoa & Earl Grey',
          body: `Estoque projetado abaixo de ${cfg.thresholdDays} dias. Novo lote homologado disponível no CD São Paulo.`,
          type: 'stock_critical' as const,
          blendId: 'doce-amendoa',
          blendName: 'Doce Amêndoa',
          actionUrl: '/?mode=dashboard',
          topic: 'seasonal_stock_restock',
        }
      : kind === 'monthly_reorder'
      ? {
          title: 'Lembrete de Reposição Mensal Agendada',
          body: `Seu ciclo mensal de reposição automática vence em breve. Revise as latas sugeridas conforme o consumo do salão.`,
          type: 'restock' as const,
          blendId: 'earl-grey',
          blendName: 'Cream Earl Grey',
          actionUrl: '/?mode=dashboard',
          topic: 'monthly_reorder',
        }
      : {
          title: 'Novo Lançamento Sazonal: Cherry Rose',
          body: `Safra sazonal liberada para cartas B2B (${cfg.seasonalLeadDays === 0 ? 'disponível hoje' : `aviso de ${cfg.seasonalLeadDays} dias antes`}).`,
          type: 'launch' as const,
          blendId: 'cherry-rose',
          blendName: 'Cherry Rose',
          actionUrl: '/?mode=catalogo',
          topic: 'new_blend_launches',
        };

  dispatchIncomingPush(payload, { forceLog: true, uid });
  return permissionOk;
}

const talchaFcmApi = {
  loadFcmSubscription,
  enableFcmPushAlerts,
  updateFcmTopicPreferences,
  triggerFcmPreviewNotification,
  dispatchScheduledSeasonalPush,
  ensureFcmForegroundListener,
  buildSubscribedTopics,
  loadFcmAutomationConfig,
  saveFcmAutomationConfig,
  loadFcmHistory,
  clearFcmHistory,
  getFcmDiagnostics,
  refreshFcmToken,
  revokeFcmToken,
};

if (typeof globalThis !== 'undefined') {
  (globalThis as any).__TALCHA_FCM__ = talchaFcmApi;
}

export default talchaFcmApi;
