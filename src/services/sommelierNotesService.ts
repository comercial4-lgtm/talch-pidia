/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { getApp, getApps, initializeApp } from 'firebase/app';
import { getAuth, onAuthStateChanged } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

export const SOMMELIER_NOTAS_COLLECTION = 'sommelier_notas';
export const SOMMELIER_NOTAS_LS_KEY = 'talcha_sommelier_blend_notes_v1';
export const SOMMELIER_NOTAS_EVENT = 'talcha_sommelier_notes_updated';

export const SOMMELIER_NOTAS_CONSTRAINTS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  MAX_ID_LEN: 128,
  MAX_BLEND_NAME_LEN: 120,
  MAX_NOTE_LEN: 600,
  MAX_PAIRING_LEN: 600,
  MAX_SOMMELIER_NAME_LEN: 100,
  MAX_RESTAURANT_NAME_LEN: 150,
} as const;

export enum SommelierOperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: SommelierOperationType;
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

export interface SommelierBlendNoteRecord {
  id: string;
  uid: string;
  ownerId: string;
  blendId: string;
  blendName: string;
  notasDegustacao: string;
  harmonizacaoRestaurante: string;
  sommelierNome?: string;
  restauranteNome?: string;
  syncedToCloud?: boolean;
  createdAt?: any;
  updatedAt?: any;
}

export type SommelierBlendNotesMap = Record<string, SommelierBlendNoteRecord>;

export interface SaveSommelierBlendNoteInput {
  blendId: string;
  blendName: string;
  notasDegustacao: string;
  harmonizacaoRestaurante: string;
  sommelierNome?: string;
  restauranteNome?: string;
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

export function sanitizeSommelierDocId(raw: unknown, fallback = 'item'): string {
  const clean = String(raw ?? '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, SOMMELIER_NOTAS_CONSTRAINTS.MAX_ID_LEN);
  return clean || fallback;
}

export function sanitizeSommelierBlendKey(raw: unknown): string {
  const clean = String(raw ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  return clean || 'blend';
}

export function sanitizeSommelierText(raw: unknown, maxLen: number): string {
  return String(raw ?? '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLen);
}

export function buildSommelierNotaDocId(uid: string, blendId: string): string {
  const cleanUid = sanitizeSommelierDocId(uid, 'user').slice(0, 60);
  const cleanBlend = sanitizeSommelierDocId(blendId, 'blend').slice(0, 60);
  return sanitizeSommelierDocId(`${cleanUid}_${cleanBlend}`, `sn_${cleanBlend}`);
}

export function handleSommelierFirestoreError(
  error: unknown,
  operationType: SommelierOperationType,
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

export async function testSommelierConnection(): Promise<void> {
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

export function loadLocalSommelierNotesMap(): SommelierBlendNotesMap {
  if (typeof localStorage === 'undefined') return {};
  try {
    const raw = localStorage.getItem(SOMMELIER_NOTAS_LS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const clean: SommelierBlendNotesMap = {};
    for (const [key, val] of Object.entries(parsed)) {
      if (!val || typeof val !== 'object') continue;
      const v = val as Record<string, any>;
      const blendId = sanitizeSommelierBlendKey(v.blendId || key);
      const notasDegustacao = sanitizeSommelierText(
        v.notasDegustacao,
        SOMMELIER_NOTAS_CONSTRAINTS.MAX_NOTE_LEN
      );
      const harmonizacaoRestaurante = sanitizeSommelierText(
        v.harmonizacaoRestaurante,
        SOMMELIER_NOTAS_CONSTRAINTS.MAX_PAIRING_LEN
      );
      if (!notasDegustacao && !harmonizacaoRestaurante) continue;
      clean[blendId] = {
        id: sanitizeSommelierDocId(v.id || `local_${blendId}`, `local_${blendId}`),
        uid: sanitizeSommelierDocId(v.uid || 'local', 'local'),
        ownerId: sanitizeSommelierDocId(v.ownerId || 'local', 'local'),
        blendId,
        blendName: sanitizeSommelierText(
          v.blendName || blendId,
          SOMMELIER_NOTAS_CONSTRAINTS.MAX_BLEND_NAME_LEN
        ),
        notasDegustacao,
        harmonizacaoRestaurante,
        sommelierNome: sanitizeSommelierText(
          v.sommelierNome,
          SOMMELIER_NOTAS_CONSTRAINTS.MAX_SOMMELIER_NAME_LEN
        ) || undefined,
        restauranteNome: sanitizeSommelierText(
          v.restauranteNome,
          SOMMELIER_NOTAS_CONSTRAINTS.MAX_RESTAURANT_NAME_LEN
        ) || undefined,
        syncedToCloud: Boolean(v.syncedToCloud),
        createdAt: v.createdAt || new Date().toISOString(),
        updatedAt: v.updatedAt || new Date().toISOString(),
      };
    }
    return clean;
  } catch {
    return {};
  }
}

export function persistLocalSommelierNotesMap(map: SommelierBlendNotesMap): void {
  try {
    (globalThis as any).__TALCHA_SOMMELIER_NOTES__ = map;
  } catch {
    // ignore global assignment issues
  }
  if (typeof localStorage !== 'undefined') {
    try {
      if (!map || Object.keys(map).length === 0) {
        localStorage.removeItem(SOMMELIER_NOTAS_LS_KEY);
      } else {
        localStorage.setItem(SOMMELIER_NOTAS_LS_KEY, JSON.stringify(map));
      }
    } catch {
      // ignore storage quota errors
    }
  }
  try {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(SOMMELIER_NOTAS_EVENT, { detail: map }));
    }
  } catch {
    // ignore event errors
  }
}

export function resolveSommelierNoteForBlend(
  map: SommelierBlendNotesMap | null | undefined,
  blendIdOrName: string
): SommelierBlendNoteRecord | null {
  if (!map || !blendIdOrName) return null;
  const direct = map[blendIdOrName];
  if (direct) return direct;
  const key = sanitizeSommelierBlendKey(blendIdOrName);
  return map[key] || null;
}

export async function saveSommelierBlendNote(
  input: SaveSommelierBlendNoteInput
): Promise<{ record: SommelierBlendNoteRecord | null; syncedToCloud: boolean }> {
  const cleanBlendId = sanitizeSommelierBlendKey(input.blendId || input.blendName);
  const cleanBlendName =
    sanitizeSommelierText(
      input.blendName || cleanBlendId,
      SOMMELIER_NOTAS_CONSTRAINTS.MAX_BLEND_NAME_LEN
    ) || cleanBlendId;
  const notasDegustacao = sanitizeSommelierText(
    input.notasDegustacao,
    SOMMELIER_NOTAS_CONSTRAINTS.MAX_NOTE_LEN
  );
  const harmonizacaoRestaurante = sanitizeSommelierText(
    input.harmonizacaoRestaurante,
    SOMMELIER_NOTAS_CONSTRAINTS.MAX_PAIRING_LEN
  );
  const sommelierNome = sanitizeSommelierText(
    input.sommelierNome,
    SOMMELIER_NOTAS_CONSTRAINTS.MAX_SOMMELIER_NAME_LEN
  );
  const restauranteNome = sanitizeSommelierText(
    input.restauranteNome,
    SOMMELIER_NOTAS_CONSTRAINTS.MAX_RESTAURANT_NAME_LEN
  );

  if (!notasDegustacao && !harmonizacaoRestaurante) {
    const res = await deleteSommelierBlendNote(cleanBlendId);
    return { record: null, syncedToCloud: res.syncedToCloud };
  }

  const auth = getAuthInstance();
  const currentUser = auth?.currentUser;
  const uid = sanitizeSommelierDocId(currentUser?.uid || '', '');
  const isVerified = Boolean(currentUser?.emailVerified);

  const nowIso = new Date().toISOString();
  let syncedToCloud = false;
  let docId = `local_${cleanBlendId}`;

  if (currentUser && uid && isVerified) {
    await testSommelierConnection();
    const db = getDb();
    docId = buildSommelierNotaDocId(uid, cleanBlendId);
    const docPath = `${SOMMELIER_NOTAS_COLLECTION}/${docId}`;
    const ref = doc(db, SOMMELIER_NOTAS_COLLECTION, docId);

    try {
      const existingSnap = await getDoc(ref);
      if (existingSnap.exists()) {
        await updateDoc(ref, {
          blendName: cleanBlendName,
          notasDegustacao,
          harmonizacaoRestaurante,
          sommelierNome,
          restauranteNome,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(ref, {
          id: docId,
          uid,
          ownerId: uid,
          blendId: cleanBlendId,
          blendName: cleanBlendName,
          notasDegustacao,
          harmonizacaoRestaurante,
          ...(sommelierNome ? { sommelierNome } : {}),
          ...(restauranteNome ? { restauranteNome } : {}),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      syncedToCloud = true;
    } catch (err) {
      handleSommelierFirestoreError(err, SommelierOperationType.UPDATE, docPath);
    }
  }

  const currentMap = loadLocalSommelierNotesMap();
  const prevRecord = currentMap[cleanBlendId];
  const record: SommelierBlendNoteRecord = {
    id: docId,
    uid: uid || 'local',
    ownerId: uid || 'local',
    blendId: cleanBlendId,
    blendName: cleanBlendName,
    notasDegustacao,
    harmonizacaoRestaurante,
    ...(sommelierNome ? { sommelierNome } : {}),
    ...(restauranteNome ? { restauranteNome } : {}),
    syncedToCloud,
    createdAt: prevRecord?.createdAt || nowIso,
    updatedAt: nowIso,
  };

  const nextMap: SommelierBlendNotesMap = {
    ...currentMap,
    [cleanBlendId]: record,
  };
  persistLocalSommelierNotesMap(nextMap);

  return { record, syncedToCloud };
}

export async function deleteSommelierBlendNote(
  blendIdOrName: string
): Promise<{ syncedToCloud: boolean }> {
  const cleanBlendId = sanitizeSommelierBlendKey(blendIdOrName);
  const auth = getAuthInstance();
  const currentUser = auth?.currentUser;
  const uid = sanitizeSommelierDocId(currentUser?.uid || '', '');
  const isVerified = Boolean(currentUser?.emailVerified);

  let syncedToCloud = false;

  if (currentUser && uid && isVerified) {
    const db = getDb();
    const docId = buildSommelierNotaDocId(uid, cleanBlendId);
    const docPath = `${SOMMELIER_NOTAS_COLLECTION}/${docId}`;
    const ref = doc(db, SOMMELIER_NOTAS_COLLECTION, docId);
    try {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        await deleteDoc(ref);
      }
      syncedToCloud = true;
    } catch (err) {
      handleSommelierFirestoreError(err, SommelierOperationType.DELETE, docPath);
    }
  }

  const currentMap = loadLocalSommelierNotesMap();
  if (currentMap[cleanBlendId]) {
    const nextMap = { ...currentMap };
    delete nextMap[cleanBlendId];
    persistLocalSommelierNotesMap(nextMap);
  } else {
    persistLocalSommelierNotesMap(currentMap);
  }

  return { syncedToCloud };
}

export function subscribeSommelierBlendNotes(opts: {
  uid?: string | null;
  onUpdate: (map: SommelierBlendNotesMap) => void;
  onError?: (err: unknown) => void;
}): Unsubscribe {
  const localInitial = loadLocalSommelierNotesMap();
  opts.onUpdate(localInitial);

  const auth = getAuthInstance();
  const activeAuthUid = auth?.currentUser?.uid || '';
  const cleanUid = sanitizeSommelierDocId(activeAuthUid || opts.uid || '', '');

  const onLocalEvt = (ev: Event) => {
    const detail = (ev as CustomEvent)?.detail;
    if (detail && typeof detail === 'object') {
      opts.onUpdate(detail as SommelierBlendNotesMap);
    } else {
      opts.onUpdate(loadLocalSommelierNotesMap());
    }
  };
  if (typeof window !== 'undefined') {
    window.addEventListener(SOMMELIER_NOTAS_EVENT, onLocalEvt);
  }

  if (!cleanUid || !auth?.currentUser) {
    return () => {
      if (typeof window !== 'undefined') {
        window.removeEventListener(SOMMELIER_NOTAS_EVENT, onLocalEvt);
      }
    };
  }

  testSommelierConnection().catch(() => {});

  const db = getDb();
  const q = query(
    collection(db, SOMMELIER_NOTAS_COLLECTION),
    where('ownerId', '==', cleanUid),
    limit(50)
  );

  const unsubSnapshot = onSnapshot(
    q,
    (snapshot) => {
      const merged: SommelierBlendNotesMap = { ...loadLocalSommelierNotesMap() };
      snapshot.forEach((docSnap) => {
        const d = docSnap.data() || {};
        const blendId = sanitizeSommelierBlendKey(d.blendId || docSnap.id);
        const notasDegustacao = sanitizeSommelierText(
          d.notasDegustacao,
          SOMMELIER_NOTAS_CONSTRAINTS.MAX_NOTE_LEN
        );
        const harmonizacaoRestaurante = sanitizeSommelierText(
          d.harmonizacaoRestaurante,
          SOMMELIER_NOTAS_CONSTRAINTS.MAX_PAIRING_LEN
        );
        if (!notasDegustacao && !harmonizacaoRestaurante) return;
        merged[blendId] = {
          id: String(d.id || docSnap.id),
          uid: String(d.uid || cleanUid),
          ownerId: String(d.ownerId || cleanUid),
          blendId,
          blendName: sanitizeSommelierText(
            d.blendName || blendId,
            SOMMELIER_NOTAS_CONSTRAINTS.MAX_BLEND_NAME_LEN
          ),
          notasDegustacao,
          harmonizacaoRestaurante,
          sommelierNome:
            typeof d.sommelierNome === 'string' && d.sommelierNome.trim()
              ? d.sommelierNome.trim()
              : undefined,
          restauranteNome:
            typeof d.restauranteNome === 'string' && d.restauranteNome.trim()
              ? d.restauranteNome.trim()
              : undefined,
          syncedToCloud: true,
          createdAt: d.createdAt,
          updatedAt: d.updatedAt,
        };
      });
      persistLocalSommelierNotesMap(merged);
      opts.onUpdate(merged);
    },
    (err) => {
      opts.onError?.(err);
      try {
        handleSommelierFirestoreError(
          err,
          SommelierOperationType.LIST,
          SOMMELIER_NOTAS_COLLECTION
        );
      } catch (handledErr) {
        console.warn('[sommelier_notas] Listener error logged:', handledErr);
      }
    }
  );

  return () => {
    if (typeof window !== 'undefined') {
      window.removeEventListener(SOMMELIER_NOTAS_EVENT, onLocalEvt);
    }
    unsubSnapshot();
  };
}

let sharedRegistryStarted = false;
let sharedRegistryMap: SommelierBlendNotesMap = {};
let sharedRegistryListeners = new Set<(map: SommelierBlendNotesMap) => void>();
let sharedCloudUnsub: Unsubscribe | null = null;
let sharedAuthUnsub: Unsubscribe | null = null;

function notifySharedRegistry(nextMap: SommelierBlendNotesMap) {
  sharedRegistryMap = nextMap;
  try {
    (globalThis as any).__TALCHA_SOMMELIER_NOTES__ = nextMap;
  } catch {
    // ignore
  }
  sharedRegistryListeners.forEach((cb) => {
    try {
      cb(nextMap);
    } catch {
      // ignore listener errors
    }
  });
}

function attachSharedCloudListener(uid: string | null) {
  if (sharedCloudUnsub) {
    sharedCloudUnsub();
    sharedCloudUnsub = null;
  }
  if (!uid) return;
  sharedCloudUnsub = subscribeSommelierBlendNotes({
    uid,
    onUpdate: (merged) => notifySharedRegistry(merged),
  });
}

export function ensureSharedSommelierRegistry(): SommelierBlendNotesMap {
  if (!sharedRegistryStarted) {
    sharedRegistryStarted = true;
    sharedRegistryMap = loadLocalSommelierNotesMap();
    try {
      (globalThis as any).__TALCHA_SOMMELIER_NOTES__ = sharedRegistryMap;
    } catch {
      // ignore
    }

    if (typeof window !== 'undefined') {
      window.addEventListener(SOMMELIER_NOTAS_EVENT, (ev: Event) => {
        const detail = (ev as CustomEvent)?.detail;
        const next =
          detail && typeof detail === 'object'
            ? (detail as SommelierBlendNotesMap)
            : loadLocalSommelierNotesMap();
        notifySharedRegistry(next);
      });
    }

    try {
      const auth = getAuthInstance();
      if (auth?.currentUser?.uid) {
        attachSharedCloudListener(auth.currentUser.uid);
      }
      if (auth) {
        sharedAuthUnsub = onAuthStateChanged(auth, (user) => {
          attachSharedCloudListener(user?.uid || null);
        });
      }
    } catch {
      // ignore auth initialization edge cases
    }
  }
  return sharedRegistryMap;
}

export function subscribeSharedSommelierRegistry(
  listener: (map: SommelierBlendNotesMap) => void
): () => void {
  const initial = ensureSharedSommelierRegistry();
  sharedRegistryListeners.add(listener);
  listener(initial);
  return () => {
    sharedRegistryListeners.delete(listener);
    if (sharedRegistryListeners.size === 0 && sharedAuthUnsub) {
      // Keep snapshot lightweight while UI active; tear down only on full idle if desired
    }
  };
}

