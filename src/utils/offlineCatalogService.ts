/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';

export const OFFLINE_CACHE_VERSION = 'v66';
export const OFFLINE_CATALOG_CACHE_NAME = `talchapidia-catalog-${OFFLINE_CACHE_VERSION}`;
export const OFFLINE_IMAGES_CACHE_NAME = `talchapidia-images-${OFFLINE_CACHE_VERSION}`;
export const OFFLINE_CATALOG_STORAGE_KEY = 'talchapidia_catalog_offline_v1';

export interface OfflineCatalogSnapshot {
  version: string;
  updatedAt: string;
  cachedAt: number;
  products: any[];
  equipment: any[];
}

export interface OfflineCacheStatus {
  isOnline: boolean;
  swSupported: boolean;
  swRegistered: boolean;
  catalogCached: boolean;
  cachedImagesCount: number;
  totalTrackedImages: number;
  isSyncing: boolean;
  lastSyncedAt: number | null;
}

const KNOWN_BLEND_AND_EQUIPMENT_IMAGES: string[] = [
  '/assets/creamearlgrey-yC8DmIAI.jpg',
  '/assets/creamearlgrey-yC8DmIAI-640w.webp',
  '/assets/cha-verde-cherry-rose-talcha-D4nTpJYj.jpg',
  '/assets/cha-verde-cherry-rose-talcha-D4nTpJYj-640w.webp',
  '/assets/doceamendoa-BlMYaqBT.jpg',
  '/assets/doceamendoa-BlMYaqBT-640w.webp',
  '/assets/infusaofrescor-DEKs3cbB.jpg',
  '/assets/infusaofrescor-DEKs3cbB-640w.webp',
  '/assets/infusao-calmaria-talcha-DcWxjR94.jpg',
  '/assets/infusao-calmaria-talcha-DcWxjR94-640w.webp',
  '/assets/vermelho-intenso-talcha-BCZZNWYz.jpg',
  '/assets/vermelho-intenso-talcha-BCZZNWYz-640w.webp',
  '/assets/lata-infusao_1-CXX8kq2Y.png',
  '/assets/lata-infusao_1-CXX8kq2Y-640w.webp',
  '/assets/lata-talcha-cha-preto-fxDTyD3v.jpg',
  '/assets/lata-talcha-cha-preto-fxDTyD3v-640w.webp',
  '/assets/vapt-vupt-talcha-1-B6WOclqk.jpg',
  '/assets/Copo-de-Vidro-Duplo-350ml-ZZDKSDSz.jpg',
  '/assets/kit-favoritos-talcha-novo-ziaIHLYK.png',
  '/assets/talcha_b2b_servir-Df2AfCVZ.jpg',
];

function expandBlendAssetUrls(rawUrls: string[]): string[] {
  const out = new Set<string>(KNOWN_BLEND_AND_EQUIPMENT_IMAGES);
  for (const raw of rawUrls) {
    if (!raw || typeof raw !== 'string') continue;
    const clean = raw.trim();
    if (!clean) continue;
    out.add(clean);
    const match = clean.match(/^(\/assets\/[^?#]+?)\.(png|jpe?g)$/i);
    if (match) {
      out.add(`${match[1]}.webp`);
      out.add(`${match[1]}-360w.webp`);
      out.add(`${match[1]}-640w.webp`);
    }
  }
  return Array.from(out);
}

export function saveOfflineCatalogData(payload: {
  version?: string;
  updatedAt?: string;
  products?: any[];
  equipment?: any[];
}): void {
  if (typeof localStorage === 'undefined') return;
  try {
    const products = Array.isArray(payload.products) ? payload.products : [];
    if (products.length === 0) return;
    const snapshot: OfflineCatalogSnapshot = {
      version: String(payload.version || '2.0.0'),
      updatedAt: String(payload.updatedAt || new Date().toISOString()),
      cachedAt: Date.now(),
      products,
      equipment: Array.isArray(payload.equipment) ? payload.equipment : [],
    };
    localStorage.setItem(OFFLINE_CATALOG_STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    // Ignore storage quota issues
  }
}

export function loadOfflineCatalogData(): OfflineCatalogSnapshot | null {
  if (typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(OFFLINE_CATALOG_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.products) || parsed.products.length === 0) {
      return null;
    }
    return parsed as OfflineCatalogSnapshot;
  } catch {
    return null;
  }
}

export async function inspectOfflineCacheStatus(): Promise<OfflineCacheStatus> {
  const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
  const swSupported = typeof navigator !== 'undefined' && 'serviceWorker' in navigator;
  let swRegistered = false;
  let catalogCached = Boolean(loadOfflineCatalogData());
  let cachedImagesCount = 0;

  if (swSupported) {
    try {
      const reg = await navigator.serviceWorker.getRegistration('/');
      swRegistered = Boolean(reg && (reg.active || reg.waiting || reg.installing));
    } catch {
      swRegistered = false;
    }
  }

  if (typeof caches !== 'undefined') {
    try {
      const catCache = await caches.open(OFFLINE_CATALOG_CACHE_NAME);
      const catMatch = await catCache.match('/data/catalog.json', { ignoreSearch: true });
      if (catMatch) catalogCached = true;

      const imgCache = await caches.open(OFFLINE_IMAGES_CACHE_NAME);
      const keys = await imgCache.keys();
      cachedImagesCount = keys.length;
    } catch {
      // Ignore CacheStorage errors
    }
  }

  const localSnap = loadOfflineCatalogData();
  return {
    isOnline,
    swSupported,
    swRegistered,
    catalogCached,
    cachedImagesCount,
    totalTrackedImages: KNOWN_BLEND_AND_EQUIPMENT_IMAGES.length,
    isSyncing: false,
    lastSyncedAt: localSnap?.cachedAt ?? null,
  };
}

export async function syncCatalogAndImagesToServiceWorker(
  products: any[] = [],
  equipment: any[] = []
): Promise<OfflineCacheStatus> {
  const imageCandidates: string[] = [];
  for (const item of [...products, ...equipment]) {
    if (item && typeof item.imageUrl === 'string' && item.imageUrl.trim()) {
      imageCandidates.push(item.imageUrl.trim());
    }
    if (item && typeof item.image === 'string' && item.image.trim()) {
      imageCandidates.push(item.image.trim());
    }
  }
  const urlsToCache = expandBlendAssetUrls(imageCandidates);

  // Fetch and persist catalog.json into both CacheStorage and localStorage
  try {
    const res = await fetch('/data/catalog.json', {
      headers: { Accept: 'application/json' },
    });
    if (res.ok) {
      const cloned = res.clone();
      const json = await res.json();
      if (json && Array.isArray(json.products) && json.products.length > 0) {
        saveOfflineCatalogData(json);
      }
      if (typeof caches !== 'undefined') {
        try {
          const catCache = await caches.open(OFFLINE_CATALOG_CACHE_NAME);
          await catCache.put('/data/catalog.json', cloned);
        } catch {
          // Ignore cache write error
        }
      }
    }
  } catch {
    if (products.length > 0) {
      saveOfflineCatalogData({ products, equipment });
    }
  }

  // Warm images directly into CacheStorage
  if (typeof caches !== 'undefined') {
    try {
      const imgCache = await caches.open(OFFLINE_IMAGES_CACHE_NAME);
      await Promise.allSettled(
        urlsToCache.map(async (u) => {
          try {
            const exists = await imgCache.match(u, { ignoreSearch: true });
            if (exists) return;
            const fetchMode = u.startsWith('http') ? 'no-cors' : 'cors';
            const resp = await fetch(u, { mode: fetchMode });
            if (resp && (resp.ok || resp.type === 'opaque')) {
              await imgCache.put(u, resp.clone());
            }
          } catch {
            // Ignore per-image offline miss
          }
        })
      );
    } catch {
      // Ignore CacheStorage error
    }
  }

  // Ask active Service Worker to verify/warm cache in background as well
  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    try {
      const reg = await navigator.serviceWorker.ready;
      const target = navigator.serviceWorker.controller || reg.active;
      target?.postMessage({
        type: 'CACHE_CATALOG_OFFLINE',
        urls: urlsToCache,
      });
    } catch {
      // Ignore SW message error
    }
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('talcha_offline_cache_updated'));
  }

  return inspectOfflineCacheStatus();
}

export function useOnlineStatus(): boolean {
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  return isOnline;
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(isStandalone);

    const ua = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(ua));

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const install = async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
      return true;
    }
    return false;
  };

  return {
    isInstallable: Boolean(deferredPrompt),
    isInstalled,
    isIOS,
    install,
  };
}

if (typeof globalThis !== 'undefined') {
  (globalThis as any).__TALCHA_OFFLINE_CATALOG__ = {
    OFFLINE_CACHE_VERSION,
    OFFLINE_CATALOG_CACHE_NAME,
    OFFLINE_IMAGES_CACHE_NAME,
    saveOfflineCatalogData,
    loadOfflineCatalogData,
    inspectOfflineCacheStatus,
    syncCatalogAndImagesToServiceWorker,
  };
}
