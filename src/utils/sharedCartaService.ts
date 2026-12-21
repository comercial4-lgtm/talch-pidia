/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import firebaseConfig from '../../firebase-applet-config.json';

export const SHARED_CARTA_CONSTRAINTS = {
  MAX_NOME_LEN: 140,
  MAX_ESTABELECIMENTO_LEN: 150,
  MAX_SEGMENTO_LEN: 80,
  MAX_FORMATO_LEN: 160,
  MAX_AUDIENCE_LEN: 200,
  MAX_HOURS_LEN: 120,
  MAX_HIGHLIGHTS_LEN: 500,
  MAX_BLENDS: 20,
  MAX_BLEND_NAME_LEN: 80,
  MAX_DICA_LEN: 180,
} as const;

export interface SharedCartaSnapshot {
  id: string;
  uid?: string;
  ownerId?: string;
  sourceCartaId?: string;
  nome: string;
  estabelecimento?: string;
  segmento: string;
  formatoServico?: string;
  audienceProfile?: string;
  operatingHours?: string;
  menuHighlights?: string;
  itensCount: number;
  blends: string[];
  dicasHarmonizacao?: Record<string, string>;
  createdAt?: string;
  updatedAt?: string;
  syncedToCloud?: boolean;
}

export interface PublishSharedCartaInput {
  sourceCartaId?: string;
  nome: string;
  estabelecimento?: string;
  segmento?: string;
  formatoServico?: string;
  audienceProfile?: string;
  operatingHours?: string;
  menuHighlights?: string;
  blends: string[];
  dicasHarmonizacao?: Record<string, string>;
  forceNewShareId?: boolean;
}

export interface PublishSharedCartaResult {
  shareId: string;
  shareUrl: string;
  copied: boolean;
  syncedToCloud: boolean;
  snapshot: SharedCartaSnapshot;
}

const LOCAL_SHARE_PREFIX = 'talcha_shared_carta_';
const LOCAL_SOURCE_MAP_PREFIX = 'talcha_share_id_for_';
const SHARE_ID_REGEX = /^[a-zA-Z0-9_-]{8,128}$/;

function getFirebaseOps(): any {
  const g = globalThis as any;
  return g.__TALCHA_DASHBOARD_BRIDGE__?.firebase || g.__TALCHA_VITE_FIREBASE__ || null;
}

export function isValidShareId(id: string | null | undefined): boolean {
  return typeof id === 'string' && SHARE_ID_REGEX.test(id.trim());
}

export function sanitizeDicasHarmonizacao(
  raw?: Record<string, string> | null
): Record<string, string> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: Record<string, string> = {};
  for (const [rawKey, rawVal] of Object.entries(raw)) {
    if (Object.keys(out).length >= 20) break;
    const k = String(rawKey || '').trim().slice(0, 80);
    const v = String(rawVal ?? '').trim().slice(0, SHARED_CARTA_CONSTRAINTS.MAX_DICA_LEN);
    if (k && v) {
      out[k] = v;
    }
  }
  return out;
}

export function generateShareId(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return `carta_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
    }
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      const bytes = new Uint8Array(10);
      crypto.getRandomValues(bytes);
      const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
      return `carta_${hex}`;
    }
  } catch {
    // Fallback below
  }
  const rand = Math.random().toString(36).slice(2, 10);
  const ts = Date.now().toString(36);
  return `carta_${ts}${rand}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24);
}

export function getShareIdFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const params = new URLSearchParams(window.location.search);
    const candidate = params.get('carta')?.trim() || '';
    if (!candidate) return null;
    return candidate.slice(0, 128);
  } catch {
    return null;
  }
}

export function clearShareIdFromUrl(): void {
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    url.searchParams.delete('carta');
    window.history.replaceState({}, '', url.pathname + url.search + url.hash);
  } catch {
    // Ignore history error
  }
}

export function buildShareUrl(shareId: string): string {
  const cleanId = encodeURIComponent(shareId.trim());
  if (typeof window === 'undefined') {
    return `/?carta=${cleanId}`;
  }
  try {
    const url = new URL(window.location.href);
    url.search = `?carta=${cleanId}`;
    url.hash = '';
    return url.toString();
  } catch {
    return `${window.location.origin}/?carta=${cleanId}`;
  }
}

export async function copyShareUrlToClipboard(url: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(url);
      return true;
    } catch {
      // Fallback below
    }
  }
  if (typeof document !== 'undefined') {
    try {
      const ta = document.createElement('textarea');
      ta.value = url;
      ta.setAttribute('readonly', 'true');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return Boolean(ok);
    } catch {
      return false;
    }
  }
  return false;
}

function saveLocalSharedSnapshot(snapshot: SharedCartaSnapshot, sourceCartaId?: string): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(`${LOCAL_SHARE_PREFIX}${snapshot.id}`, JSON.stringify(snapshot));
    if (sourceCartaId && sourceCartaId.trim()) {
      localStorage.setItem(`${LOCAL_SOURCE_MAP_PREFIX}${sourceCartaId.trim()}`, snapshot.id);
    }
  } catch {
    // Ignore storage quota issues
  }
}

function loadLocalSharedSnapshot(shareId: string): SharedCartaSnapshot | null {
  if (typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(`${LOCAL_SHARE_PREFIX}${shareId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed as SharedCartaSnapshot;
  } catch {
    return null;
  }
}

function decodeRestValue(v: any): any {
  if (!v || typeof v !== 'object') return undefined;
  if ('nullValue' in v) return null;
  if ('stringValue' in v) return String(v.stringValue);
  if ('booleanValue' in v) return Boolean(v.booleanValue);
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('timestampValue' in v) return String(v.timestampValue);
  if ('arrayValue' in v) {
    const vals = v.arrayValue?.values;
    return Array.isArray(vals) ? vals.map(decodeRestValue) : [];
  }
  if ('mapValue' in v) {
    const fields = v.mapValue?.fields || {};
    const out: Record<string, any> = {};
    for (const [k, fv] of Object.entries(fields)) {
      out[k] = decodeRestValue(fv);
    }
    return out;
  }
  return undefined;
}

function normalizeSharedDoc(raw: Record<string, any>, fallbackId: string): SharedCartaSnapshot {
  const blends = Array.isArray(raw.blends)
    ? raw.blends.map((b) => String(b || '').trim()).filter(Boolean)
    : [];
  const toIso = (val: any): string | undefined => {
    if (!val) return undefined;
    if (typeof val === 'string') return val;
    if (typeof val?.toDate === 'function') {
      try {
        return val.toDate().toISOString();
      } catch {
        return undefined;
      }
    }
    if (val instanceof Date) return val.toISOString();
    return undefined;
  };
  return {
    id: String(raw.id || fallbackId),
    uid: raw.uid ? String(raw.uid) : undefined,
    ownerId: raw.ownerId ? String(raw.ownerId) : undefined,
    sourceCartaId: raw.sourceCartaId ? String(raw.sourceCartaId) : undefined,
    nome: String(raw.nome || 'Carta de Chás Especiais'),
    estabelecimento: raw.estabelecimento ? String(raw.estabelecimento) : undefined,
    segmento: String(raw.segmento || 'Restaurante'),
    formatoServico: raw.formatoServico ? String(raw.formatoServico) : undefined,
    audienceProfile: raw.audienceProfile ? String(raw.audienceProfile) : undefined,
    operatingHours: raw.operatingHours ? String(raw.operatingHours) : undefined,
    menuHighlights: raw.menuHighlights ? String(raw.menuHighlights) : undefined,
    itensCount: Number(raw.itensCount) || Math.max(1, blends.length),
    blends,
    dicasHarmonizacao: sanitizeDicasHarmonizacao(raw.dicasHarmonizacao),
    createdAt: toIso(raw.createdAt),
    updatedAt: toIso(raw.updatedAt),
    syncedToCloud: raw.syncedToCloud !== false,
  };
}

export async function publishSharedCarta(
  input: PublishSharedCartaInput
): Promise<PublishSharedCartaResult> {
  const sourceCartaId = input.sourceCartaId
    ? String(input.sourceCartaId).trim().slice(0, 128)
    : undefined;

  let shareId = '';
  if (!input.forceNewShareId && sourceCartaId && typeof localStorage !== 'undefined') {
    try {
      const mapped = localStorage.getItem(`${LOCAL_SOURCE_MAP_PREFIX}${sourceCartaId}`);
      if (mapped && isValidShareId(mapped)) {
        shareId = mapped;
      }
    } catch {
      // Ignore
    }
  }
  if (!shareId || !isValidShareId(shareId)) {
    shareId = generateShareId();
  }

  const sanitizedBlends = (Array.isArray(input.blends) ? input.blends : [])
    .map((b) => String(b || '').trim().slice(0, SHARED_CARTA_CONSTRAINTS.MAX_BLEND_NAME_LEN))
    .filter(Boolean)
    .slice(0, SHARED_CARTA_CONSTRAINTS.MAX_BLENDS);

  const safeBlends = sanitizedBlends.length > 0 ? sanitizedBlends : ['Earl Grey Especial'];
  const nome =
    String(input.nome || '').trim().slice(0, SHARED_CARTA_CONSTRAINTS.MAX_NOME_LEN) ||
    'Carta de Chás Especiais';
  const segmento =
    String(input.segmento || 'Restaurante').trim().slice(0, SHARED_CARTA_CONSTRAINTS.MAX_SEGMENTO_LEN) ||
    'Restaurante';
  const estabelecimento = String(input.estabelecimento || '')
    .trim()
    .slice(0, SHARED_CARTA_CONSTRAINTS.MAX_ESTABELECIMENTO_LEN);
  const formatoServico = String(input.formatoServico || '')
    .trim()
    .slice(0, SHARED_CARTA_CONSTRAINTS.MAX_FORMATO_LEN);
  const audienceProfile = String(input.audienceProfile || '')
    .trim()
    .slice(0, SHARED_CARTA_CONSTRAINTS.MAX_AUDIENCE_LEN);
  const operatingHours = String(input.operatingHours || '')
    .trim()
    .slice(0, SHARED_CARTA_CONSTRAINTS.MAX_HOURS_LEN);
  const menuHighlights = String(input.menuHighlights || '')
    .trim()
    .slice(0, SHARED_CARTA_CONSTRAINTS.MAX_HIGHLIGHTS_LEN);
  const dicasHarmonizacao = sanitizeDicasHarmonizacao(input.dicasHarmonizacao);
  const itensCount = Math.max(1, Math.min(SHARED_CARTA_CONSTRAINTS.MAX_BLENDS, safeBlends.length));

  const nowIso = new Date().toISOString();
  let syncedToCloud = false;

  const fb = getFirebaseOps();
  const currentUser = fb?.auth?.currentUser;
  const uid = currentUser?.uid ? String(currentUser.uid).trim() : '';

  if (fb && currentUser && currentUser.emailVerified && uid) {
    const baseMutableFields: Record<string, any> = {
      nome,
      segmento,
      itensCount,
      blends: safeBlends,
    };
    if (sourceCartaId) baseMutableFields.sourceCartaId = sourceCartaId;
    if (estabelecimento) baseMutableFields.estabelecimento = estabelecimento;
    if (formatoServico) baseMutableFields.formatoServico = formatoServico;
    if (audienceProfile) baseMutableFields.audienceProfile = audienceProfile;
    if (operatingHours) baseMutableFields.operatingHours = operatingHours;
    if (menuHighlights) baseMutableFields.menuHighlights = menuHighlights;
    if (Object.keys(dicasHarmonizacao).length > 0) {
      baseMutableFields.dicasHarmonizacao = dicasHarmonizacao;
    }

    let docPath = `shared_cartas/${shareId}`;
    try {
      const ref = fb.doc(fb.db, 'shared_cartas', shareId);
      let snap: any = null;
      if (typeof fb.getDoc === 'function') {
        try {
          snap = await fb.getDoc(ref);
        } catch {
          snap = null;
        }
      }

      if (snap && typeof snap.exists === 'function' && snap.exists()) {
        const existingData = snap.data() || {};
        if (existingData.ownerId === uid) {
          await fb.updateDoc(ref, {
            ...baseMutableFields,
            updatedAt: fb.serverTimestamp(),
          });
          syncedToCloud = true;
        } else {
          // Different owner owns that mapped ID; allocate a fresh unique shareId
          shareId = generateShareId();
          docPath = `shared_cartas/${shareId}`;
          const newRef = fb.doc(fb.db, 'shared_cartas', shareId);
          await fb.setDoc(newRef, {
            id: shareId,
            uid,
            ownerId: uid,
            ...baseMutableFields,
            createdAt: fb.serverTimestamp(),
            updatedAt: fb.serverTimestamp(),
          });
          syncedToCloud = true;
        }
      } else {
        await fb.setDoc(ref, {
          id: shareId,
          uid,
          ownerId: uid,
          ...baseMutableFields,
          createdAt: fb.serverTimestamp(),
          updatedAt: fb.serverTimestamp(),
        });
        syncedToCloud = true;
      }
    } catch (err) {
      try {
        fb.handleFirestoreError?.(err, fb.OperationType?.WRITE || 'write', docPath);
      } catch {
        // Logged via handleFirestoreError; fallback stays local so user still gets working link
      }
    }
  }

  const snapshot: SharedCartaSnapshot = {
    id: shareId,
    uid: uid || undefined,
    ownerId: uid || undefined,
    sourceCartaId,
    nome,
    estabelecimento: estabelecimento || undefined,
    segmento,
    formatoServico: formatoServico || undefined,
    audienceProfile: audienceProfile || undefined,
    operatingHours: operatingHours || undefined,
    menuHighlights: menuHighlights || undefined,
    itensCount,
    blends: safeBlends,
    dicasHarmonizacao,
    createdAt: nowIso,
    updatedAt: nowIso,
    syncedToCloud,
  };

  saveLocalSharedSnapshot(snapshot, sourceCartaId);
  const shareUrl = buildShareUrl(shareId);
  const copied = await copyShareUrlToClipboard(shareUrl);

  return {
    shareId,
    shareUrl,
    copied,
    syncedToCloud,
    snapshot,
  };
}

export async function fetchSharedCarta(shareIdRaw: string): Promise<SharedCartaSnapshot | null> {
  const shareId = String(shareIdRaw || '').trim();
  if (!isValidShareId(shareId)) {
    return loadLocalSharedSnapshot(shareId);
  }

  const fb = getFirebaseOps();

  // 1. Try Firestore SDK getDoc if initialized
  if (fb?.db && fb?.doc && typeof fb.getDoc === 'function') {
    try {
      const snap = await fb.getDoc(fb.doc(fb.db, 'shared_cartas', shareId));
      if (snap && typeof snap.exists === 'function' && snap.exists()) {
        const data = snap.data();
        if (data) {
          const normalized = normalizeSharedDoc(data, shareId);
          saveLocalSharedSnapshot(normalized, normalized.sourceCartaId);
          return normalized;
        }
      }
    } catch (err) {
      // Allow REST & localStorage fallbacks for public/unauthenticated readers
      console.warn('Firestore SDK getDoc shared_cartas fallback:', err);
    }
  }

  // 2. Try Firestore REST API directly (supports unauthenticated capability-URL GET cleanly)
  try {
    const projectId = fb?.config?.projectId || firebaseConfig.projectId;
    const dbId = fb?.config?.firestoreDatabaseId || firebaseConfig.firestoreDatabaseId || '(default)';
    if (projectId) {
      const restUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
        projectId
      )}/databases/${encodeURIComponent(dbId)}/documents/shared_cartas/${encodeURIComponent(
        shareId
      )}`;
      const headers: Record<string, string> = {};
      try {
        const tok = await fb?.auth?.currentUser?.getIdToken?.();
        if (tok) headers.Authorization = `Bearer ${tok}`;
      } catch {
        // Unauthenticated read
      }
      const res = await fetch(restUrl, { method: 'GET', headers });
      if (res.ok) {
        const docObj = await res.json();
        if (docObj && docObj.fields && typeof docObj.fields === 'object') {
          const parsed: Record<string, any> = {};
          for (const [k, fv] of Object.entries(docObj.fields)) {
            parsed[k] = decodeRestValue(fv);
          }
          const normalized = normalizeSharedDoc(parsed, shareId);
          saveLocalSharedSnapshot(normalized, normalized.sourceCartaId);
          return normalized;
        }
      }
    }
  } catch (err) {
    console.warn('Firestore REST GET shared_cartas fallback:', err);
  }

  // 3. LocalStorage fallback (same-browser preview when created offline or unauthenticated)
  return loadLocalSharedSnapshot(shareId);
}
