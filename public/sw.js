// Talchápidia B2B - Service Worker (sw.js)
// Strategies for Offline Tea Menu & Unstable Connectivity Resilience:
// 1. Precache on Install: App Shell, Basic Catalog Data (/data/catalog.json), & All Blend Images
// 2. Stale-While-Revalidate ({ ignoreSearch: true }): Tea Catalog (/data/catalog.json)
// 3. Cache-First with Network Timeout: Blend Images, Equipment Photos, Web Fonts & Brand Assets
// 4. Network-First with Fast Timeout Fallback (3.5s / 4.5s): Static Bundles & App Shell Navigation

const CACHE_VERSION = 'v130';
const STATIC_CACHE_NAME = `talchapidia-static-${CACHE_VERSION}`;
const IMAGE_CACHE_NAME = `talchapidia-images-${CACHE_VERSION}`;
const FONT_CACHE_NAME = `talchapidia-fonts-${CACHE_VERSION}`;
const CATALOG_CACHE_NAME = `talchapidia-catalog-${CACHE_VERSION}`;

const CURRENT_CACHES = [
  STATIC_CACHE_NAME,
  IMAGE_CACHE_NAME,
  FONT_CACHE_NAME,
  CATALOG_CACHE_NAME,
];

const TALCHA_COMMERCIAL_PHONE = '5511925963961';

// Core App Shell assets precached so Carta de Chás and Catálogo open offline
const APP_SHELL_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/icon.svg',
  '/icon-192.png',
  '/icon-512.png',
  '/apple-touch-icon.png',
  '/assets/index-B-h_qskT.js?v=125',
  '/assets/index-xYMwszd6.css?v=87',
  '/assets/chunks/talcha-core.css?v=125',
  '/assets/chunks/talcha-lazy.css?v=125',
  '/assets/logo_talcha_preto.png',
  '/assets/logo_talcha_branco.png',
];

// Basic catalog dataset precached for instant offline consultation
const CATALOG_DATA_ASSETS = ['/data/catalog.json'];

// All Talchá blend & equipment images (+ optimized WebP variants) precached for offline Carta de Chás
const BLEND_IMAGE_ASSETS = [
  '/assets/creamearlgrey-yC8DmIAI.jpg',
  '/assets/creamearlgrey-yC8DmIAI.webp',
  '/assets/creamearlgrey-yC8DmIAI-360w.webp',
  '/assets/creamearlgrey-yC8DmIAI-640w.webp',
  '/assets/cha-verde-cherry-rose-talcha-D4nTpJYj.jpg',
  '/assets/cha-verde-cherry-rose-talcha-D4nTpJYj.webp',
  '/assets/cha-verde-cherry-rose-talcha-D4nTpJYj-360w.webp',
  '/assets/cha-verde-cherry-rose-talcha-D4nTpJYj-640w.webp',
  '/assets/doceamendoa-BlMYaqBT.jpg',
  '/assets/doceamendoa-BlMYaqBT.webp',
  '/assets/doceamendoa-BlMYaqBT-360w.webp',
  '/assets/doceamendoa-BlMYaqBT-640w.webp',
  '/assets/infusaofrescor-DEKs3cbB.jpg',
  '/assets/infusaofrescor-DEKs3cbB.webp',
  '/assets/infusaofrescor-DEKs3cbB-360w.webp',
  '/assets/infusaofrescor-DEKs3cbB-640w.webp',
  '/assets/infusao-calmaria-talcha-DcWxjR94.jpg',
  '/assets/infusao-calmaria-talcha-DcWxjR94.webp',
  '/assets/infusao-calmaria-talcha-DcWxjR94-360w.webp',
  '/assets/infusao-calmaria-talcha-DcWxjR94-640w.webp',
  '/assets/vermelho-intenso-talcha-BCZZNWYz.jpg',
  '/assets/vermelho-intenso-talcha-BCZZNWYz.webp',
  '/assets/vermelho-intenso-talcha-BCZZNWYz-360w.webp',
  '/assets/vermelho-intenso-talcha-BCZZNWYz-640w.webp',
  '/assets/lata-infusao_1-CXX8kq2Y.png',
  '/assets/lata-infusao_1-CXX8kq2Y.webp',
  '/assets/lata-infusao_1-CXX8kq2Y-360w.webp',
  '/assets/lata-infusao_1-CXX8kq2Y-640w.webp',
  '/assets/lata-talcha-cha-preto-fxDTyD3v.jpg',
  '/assets/lata-talcha-cha-preto-fxDTyD3v.webp',
  '/assets/lata-talcha-cha-preto-fxDTyD3v-360w.webp',
  '/assets/lata-talcha-cha-preto-fxDTyD3v-640w.webp',
  '/assets/vapt-vupt-talcha-1-B6WOclqk.jpg',
  '/assets/vapt-vupt-talcha-1-B6WOclqk.webp',
  '/assets/vapt-vupt-talcha-1-B6WOclqk-360w.webp',
  '/assets/vapt-vupt-talcha-1-B6WOclqk-640w.webp',
  '/assets/Copo-de-Vidro-Duplo-350ml-ZZDKSDSz.jpg',
  '/assets/Copo-de-Vidro-Duplo-350ml-ZZDKSDSz.webp',
  '/assets/Copo-de-Vidro-Duplo-350ml-ZZDKSDSz-360w.webp',
  '/assets/Copo-de-Vidro-Duplo-350ml-ZZDKSDSz-640w.webp',
  '/assets/kit-favoritos-talcha-novo-ziaIHLYK.png',
  '/assets/kit-favoritos-talcha-novo-ziaIHLYK.webp',
  '/assets/kit-favoritos-talcha-novo-ziaIHLYK-360w.webp',
  '/assets/kit-favoritos-talcha-novo-ziaIHLYK-640w.webp',
  '/assets/talcha_b2b_servir-Df2AfCVZ.jpg',
  '/assets/talcha_b2b_servir-Df2AfCVZ.webp',
  '/assets/talcha_b2b_servir-Df2AfCVZ-360w.webp',
  '/assets/talcha_b2b_servir-Df2AfCVZ-640w.webp',
  '/assets/hero_tea_pour_desktop_1790696437398-b0NvJpnD.jpg',
  '/assets/hero_tea_pour_desktop_1790696437398-b0NvJpnD.webp',
  '/assets/hero_tea_pour_desktop_1790696437398-b0NvJpnD-640w.webp',
  '/assets/hero_tea_cinematic_1790696331284-CUI9AcbG.jpg',
  '/assets/hero_tea_cinematic_1790696331284-CUI9AcbG.webp',
  '/assets/hero_tea_cinematic_1790696331284-CUI9AcbG-640w.webp',
  '/assets/hero_mobile_tea_pour_1792702588359-CsmT7ujG.jpg',
  '/assets/hero_mobile_tea_pour_1792702588359-CsmT7ujG-360w.webp',
  '/assets/hero_mobile_tea_pour_1792702588359-CsmT7ujG-640w.webp',
  '/assets/hero_tea_pour_mobile_1790696446881-BM90A7lM.jpg',
  '/assets/hero_tea_pour_mobile_1790696446881-BM90A7lM-640w.webp',
];

const OFFLINE_IMAGE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300" viewBox="0 0 400 300" fill="#FAF8F5">
  <rect width="400" height="300" fill="#FAF8F5"/>
  <circle cx="200" cy="130" r="42" fill="#8B2635" opacity="0.12"/>
  <path d="M 180 130 L 220 130 C 218 152, 208 162, 200 162 C 192 162, 182 152, 180 130 Z" stroke="#8B2635" stroke-width="2.5" stroke-linecap="round" fill="none"/>
  <path d="M 194 116 Q 197 106 195 98" stroke="#8B2635" stroke-width="2" stroke-linecap="round" fill="none" opacity="0.6"/>
  <path d="M 205 116 Q 208 106 206 98" stroke="#8B2635" stroke-width="2" stroke-linecap="round" fill="none" opacity="0.6"/>
  <text x="200" y="200" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="14" font-weight="600" fill="#8B2635" text-anchor="middle">Talchá • Blend em Cache Offline</text>
  <text x="200" y="222" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="11" fill="#7D7571" text-anchor="middle">Carta de Chás disponível sem conexão</text>
</svg>`;

async function precacheGroup(cacheName, urls) {
  const cache = await caches.open(cacheName);
  const results = await Promise.allSettled(
    urls.map(async (url) => {
      try {
        const existing = await cache.match(url);
        if (existing) return true;
        const response = await fetch(url, { cache: 'reload' });
        if (response && (response.ok || response.type === 'opaque')) {
          await cache.put(url, response.clone());
          return true;
        }
      } catch {
        // Non-blocking per-asset resilience
      }
      return false;
    })
  );
  return results.filter((r) => r.status === 'fulfilled' && r.value === true).length;
}

function fetchWithTimeout(request, init, timeoutMs) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Network timeout')), timeoutMs);
    fetch(request, init)
      .then((res) => {
        clearTimeout(timer);
        resolve(res);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

// ============================================================================
// 1. INSTALL EVENT - Precache App Shell, Basic Catalog Data & Blend Images
// ============================================================================
self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    (async () => {
      try {
        const [shellCount, catalogCount, imageCount] = await Promise.all([
          precacheGroup(STATIC_CACHE_NAME, APP_SHELL_ASSETS),
          precacheGroup(CATALOG_CACHE_NAME, CATALOG_DATA_ASSETS),
          precacheGroup(IMAGE_CACHE_NAME, BLEND_IMAGE_ASSETS),
        ]);
        console.log(
          `[SW ${CACHE_VERSION}] Offline precache complete: shell=${shellCount}/${APP_SHELL_ASSETS.length}, catalog=${catalogCount}, images=${imageCount}/${BLEND_IMAGE_ASSETS.length}`
        );
      } catch (err) {
        console.warn('[SW] Non-blocking precache warning:', err);
      }
    })()
  );
});

// ============================================================================
// 2. ACTIVATE EVENT - Purge Outdated Caches & Claim Existing Clients
// ============================================================================
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      await self.clients.claim();
      const cacheNames = await caches.keys();
      await Promise.all(
        cacheNames.map((name) => {
          if (!CURRENT_CACHES.includes(name)) {
            console.log('[SW] Purging outdated cache:', name);
            return caches.delete(name);
          }
        })
      );
      await broadcastToClients({
        type: 'TALCHA_OFFLINE_READY',
        payload: {
          version: CACHE_VERSION,
          blendImagesCount: BLEND_IMAGE_ASSETS.length,
          timestamp: Date.now(),
        },
      });
    })()
  );
});

async function broadcastToClients(message) {
  try {
    const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of clients) {
      client.postMessage(message);
    }
  } catch (err) {
    console.warn('[SW] Broadcast error:', err);
  }
}

// ============================================================================
// 3. FETCH EVENT - Offline-Resilient Cache Strategies
// ============================================================================
self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (!url.protocol.startsWith('http')) return;

  // Never intercept Firebase, Firestore, Google Auth, Google APIs, Maps, or backend /api/ calls
  if (
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/__/') ||
    url.hostname.includes('firestore.googleapis.com') ||
    url.hostname.includes('identitytoolkit.googleapis.com') ||
    url.hostname.includes('securetoken.googleapis.com') ||
    url.hostname.includes('firebase') ||
    url.hostname.includes('accounts.google.com') ||
    url.hostname.includes('apis.google.com') ||
    url.hostname.includes('maps.googleapis.com') ||
    (url.hostname.includes('googleapis.com') && url.origin !== 'https://fonts.googleapis.com') ||
    (url.hostname.includes('gstatic.com') && url.origin !== 'https://fonts.gstatic.com')
  ) {
    return;
  }

  // --------------------------------------------------------------------------
  // Strategy 1: TEA CATALOG DATA - "STALE-WHILE-REVALIDATE" (ignores ?_t= cache-buster)
  // --------------------------------------------------------------------------
  const isCatalogRequest =
    url.pathname.endsWith('/catalog.json') ||
    url.pathname.endsWith('/products.json') ||
    url.pathname.includes('/data/catalog') ||
    url.searchParams.has('catalog');

  if (isCatalogRequest) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CATALOG_CACHE_NAME);
        const cachedResponse =
          (await cache.match(request, { ignoreSearch: true })) ||
          (await cache.match('/data/catalog.json'));

        const fetchPromise = fetchWithTimeout(request, undefined, 5000)
          .then(async (networkResponse) => {
            if (networkResponse && networkResponse.status === 200) {
              await cache.put('/data/catalog.json', networkResponse.clone());
              broadcastToClients({
                type: 'TALCHA_CATALOG_SYNC',
                payload: {
                  url: request.url,
                  timestamp: Date.now(),
                  revalidated: true,
                },
              });
            }
            return networkResponse;
          })
          .catch(() => null);

        if (cachedResponse) {
          event.waitUntil(fetchPromise);
          return cachedResponse;
        }

        const networkResponse = await fetchPromise;
        if (networkResponse) return networkResponse;

        const staticFallback = await caches.match('/data/catalog.json');
        if (staticFallback) return staticFallback;

        return new Response(
          JSON.stringify({
            version: CACHE_VERSION,
            offline: true,
            products: [],
            message: 'Catálogo offline indisponível no momento.',
          }),
          {
            headers: { 'Content-Type': 'application/json' },
            status: 200,
          }
        );
      })()
    );
    return;
  }

  // --------------------------------------------------------------------------
  // Strategy 2A: Fonts (Cache-First with fast timeout)
  // --------------------------------------------------------------------------
  const isFont =
    request.destination === 'font' ||
    url.origin === 'https://fonts.googleapis.com' ||
    url.origin === 'https://fonts.gstatic.com' ||
    url.pathname.match(/\.(woff|woff2|ttf|otf|eot)$/i);

  if (isFont) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(FONT_CACHE_NAME);
        const cachedResponse = await cache.match(request);
        if (cachedResponse) return cachedResponse;

        try {
          const networkResponse = await fetchWithTimeout(request, undefined, 4000);
          if (networkResponse && (networkResponse.status === 200 || networkResponse.status === 0)) {
            cache.put(request, networkResponse.clone());
          }
          return networkResponse;
        } catch {
          return cachedResponse || new Response('', { status: 408 });
        }
      })()
    );
    return;
  }

  // --------------------------------------------------------------------------
  // Strategy 2B: Blend & Equipment Images + Icons (Cache-First + Timeout Fallback)
  // --------------------------------------------------------------------------
  const isImage =
    request.destination === 'image' ||
    url.pathname.match(/\.(png|jpg|jpeg|webp|avif|svg|gif|ico)$/i) ||
    url.origin === 'https://talcha.com.br' ||
    url.hostname.includes('talcha.com.br') ||
    url.origin === 'https://images.unsplash.com' ||
    url.pathname.includes('/cdn/shop/files/') ||
    url.pathname.includes('/assets/images/');

  if (isImage) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(IMAGE_CACHE_NAME);
        const cachedResponse =
          (await cache.match(request, { ignoreSearch: true })) ||
          (await caches.match(request, { ignoreSearch: true }));

        if (cachedResponse) {
          // Background refresh only for brand logos when online
          if (url.pathname.includes('logo_talcha_') && navigator.onLine) {
            event.waitUntil(
              fetchWithTimeout(request, { cache: 'no-store' }, 4000)
                .then((res) => {
                  if (res && res.status === 200) return cache.put(request, res.clone());
                })
                .catch(() => {})
            );
          }
          return cachedResponse;
        }

        try {
          const networkResponse = await fetchWithTimeout(request, undefined, 6000);
          if (networkResponse && (networkResponse.status === 200 || networkResponse.status === 0)) {
            cache.put(request, networkResponse.clone());
          }
          return networkResponse;
        } catch {
          return new Response(OFFLINE_IMAGE_SVG, {
            status: 200,
            headers: {
              'Content-Type': 'image/svg+xml',
              'Cache-Control': 'no-store',
            },
          });
        }
      })()
    );
    return;
  }

  // --------------------------------------------------------------------------
  // Strategy 2C: Same-Origin Static Bundles & Manifest (Network-First w/ 3.5s Timeout Fallback)
  // --------------------------------------------------------------------------
  const isStaticBundle =
    url.origin === self.location.origin &&
    (request.destination === 'script' ||
      request.destination === 'style' ||
      url.pathname.startsWith('/src/') ||
      url.pathname.startsWith('/assets/') ||
      url.pathname.endsWith('.js') ||
      url.pathname.endsWith('.ts') ||
      url.pathname.endsWith('.tsx') ||
      url.pathname.endsWith('.css') ||
      url.pathname === '/manifest.json' ||
      url.pathname === '/icon.svg');

  if (isStaticBundle) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(STATIC_CACHE_NAME);
        const cachedFallback =
          (await cache.match(request)) || (await cache.match(request, { ignoreSearch: true }));
        const timeoutMs = cachedFallback ? 3500 : 8000;

        try {
          const networkResponse = await fetchWithTimeout(request, { cache: 'no-store' }, timeoutMs);
          if (networkResponse && networkResponse.status === 200) {
            cache.put(request, networkResponse.clone());
            return networkResponse;
          }
          if (cachedFallback) return cachedFallback;
          return networkResponse;
        } catch {
          return cachedFallback || new Response('', { status: 408 });
        }
      })()
    );
    return;
  }

  // --------------------------------------------------------------------------
  // Strategy 3: NAVIGATION & APP SHELL (Network-First with 4.5s Timeout Fallback)
  // --------------------------------------------------------------------------
  if (
    request.mode === 'navigate' ||
    (request.headers.get('accept') && request.headers.get('accept').includes('text/html'))
  ) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(STATIC_CACHE_NAME);
        const cachedHtml =
          (await cache.match(request)) ||
          (await cache.match('/index.html')) ||
          (await cache.match('/'));
        const timeoutMs = cachedHtml ? 4500 : 8000;

        try {
          const response = await fetchWithTimeout(request, { cache: 'no-store' }, timeoutMs);
          if (response && response.status === 200) {
            cache.put(request, response.clone());
            cache.put('/index.html', response.clone());
            return response;
          }
          if (cachedHtml) return cachedHtml;
          return response;
        } catch {
          if (cachedHtml) return cachedHtml;
          return new Response('Talchápidia Offline', {
            headers: { 'Content-Type': 'text/plain' },
            status: 503,
          });
        }
      })()
    );
    return;
  }

  // --------------------------------------------------------------------------
  // Default Strategy: Same-Origin GET with Cache Fallback
  // --------------------------------------------------------------------------
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    (async () => {
      try {
        return await fetchWithTimeout(request, undefined, 5000);
      } catch {
        const cachedResponse = await caches.match(request, { ignoreSearch: true });
        if (cachedResponse) return cachedResponse;
        return new Response('', { status: 503 });
      }
    })()
  );
});

// ============================================================================
// 4. PUSH NOTIFICATIONS EVENT
// ============================================================================
self.addEventListener('push', (event) => {
  let resolved = {
    title: 'Talchá • Atualização B2B',
    body: 'Reposição de estoque sazonal ou novo lançamento de blend disponível.',
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    image: undefined,
    tag: 'talcha-push-' + Date.now(),
    data: {
      url: '/?mode=catalogo',
      type: 'seasonal_restock',
    },
  };

  if (event.data) {
    try {
      const payload = event.data.json();
      const fcmNotif = payload && typeof payload.notification === 'object' ? payload.notification : null;
      const fcmData = payload && typeof payload.data === 'object' ? payload.data : {};
      const fcmLink =
        (payload && payload.fcmOptions && payload.fcmOptions.link) ||
        fcmData.url ||
        fcmData.actionUrl ||
        resolved.data.url;

      resolved = {
        title: (fcmNotif && fcmNotif.title) || payload.title || fcmData.title || resolved.title,
        body: (fcmNotif && fcmNotif.body) || payload.body || fcmData.body || resolved.body,
        icon: (fcmNotif && fcmNotif.icon) || payload.icon || resolved.icon,
        badge: (fcmNotif && fcmNotif.badge) || payload.badge || resolved.badge,
        image: (fcmNotif && fcmNotif.image) || payload.image || fcmData.image || undefined,
        tag: (fcmNotif && fcmNotif.tag) || payload.tag || fcmData.tag || resolved.tag,
        data: Object.assign({}, resolved.data, fcmData, {
          url: fcmLink,
          topic: fcmData.topic || fcmData.type || 'fcm_push',
        }),
      };
    } catch {
      resolved.body = event.data.text() || resolved.body;
    }
  }

  const notificationOptions = {
    body: resolved.body,
    icon: resolved.icon || '/icon-192.png',
    badge: resolved.badge || '/icon-192.png',
    ...(resolved.image ? { image: resolved.image } : {}),
    tag: resolved.tag || 'talcha-notification',
    data: resolved.data || { url: '/' },
    vibrate: [150, 80, 150],
    renotify: true,
    requireInteraction: false,
    actions: [
      { action: 'open_catalog', title: 'Ver no Catálogo' },
      { action: 'contact_whatsapp', title: 'Falar no WhatsApp' },
    ],
  };

  event.waitUntil(
    Promise.all([
      self.registration.showNotification(resolved.title, notificationOptions),
      broadcastToClients({
        type: 'TALCHA_FCM_PUSH_RECEIVED',
        payload: {
          title: resolved.title,
          body: resolved.body,
          data: resolved.data,
          timestamp: Date.now(),
        },
      }),
    ])
  );
});

// ============================================================================
// 5. NOTIFICATION CLICK - Navigate or open WhatsApp
// ============================================================================
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const action = event.action;
  const notifData = event.notification.data || {};
  let targetUrl = notifData.url || '/';

  if (action === 'contact_whatsapp') {
    const textMsg = encodeURIComponent(
      'Olá! Recebi uma notificação sobre atualização de estoque/lançamento na Talchápidia e gostaria de verificar.'
    );
    targetUrl = `https://wa.me/${TALCHA_COMMERCIAL_PHONE}?text=${textMsg}`;
  } else if (action === 'open_catalog') {
    targetUrl = '/?mode=catalogo';
  }

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      if (targetUrl.startsWith('https://wa.me')) {
        if (self.clients.openWindow) return self.clients.openWindow(targetUrl);
        return;
      }
      for (const client of clientList) {
        if ('focus' in client) {
          client.postMessage({
            type: 'TALCHA_NOTIFICATION_CLICK',
            payload: notifData,
          });
          return client.focus();
        }
      }
      if (self.clients.openWindow) return self.clients.openWindow(targetUrl);
    })
  );
});

// ============================================================================
// 6. MESSAGE EVENT - On-demand Offline Catalog & Image Caching + Diagnostics
// ============================================================================
self.addEventListener('message', (event) => {
  if (!event.data) return;

  if (event.data.type === 'SHOW_NOTIFICATION') {
    const { title, options } = event.data;
    const finalOptions = Object.assign(
      {
        icon: '/icon-192.png',
        badge: '/icon-192.png',
        vibrate: [150, 80, 150],
        tag: 'talcha-alert-' + Date.now(),
        actions: [
          { action: 'open_catalog', title: 'Ver Detalhes' },
          { action: 'contact_whatsapp', title: 'WhatsApp B2B' },
        ],
      },
      options
    );
    event.waitUntil(self.registration.showNotification(title, finalOptions));
  }

  if (event.data.type === 'CACHE_CATALOG_OFFLINE' || event.data.type === 'CACHE_URLS') {
    const extraUrls = Array.isArray(event.data.urls) ? event.data.urls : [];
    const targetImages = Array.from(new Set([...BLEND_IMAGE_ASSETS, ...extraUrls])).filter(Boolean);
    event.waitUntil(
      (async () => {
        const [catalogCount, imageCount] = await Promise.all([
          precacheGroup(CATALOG_CACHE_NAME, CATALOG_DATA_ASSETS),
          precacheGroup(IMAGE_CACHE_NAME, targetImages),
        ]);
        const payload = {
          version: CACHE_VERSION,
          catalogCached: catalogCount > 0,
          cachedImages: imageCount,
          totalImages: targetImages.length,
          timestamp: Date.now(),
        };
        if (event.source && typeof event.source.postMessage === 'function') {
          event.source.postMessage({ type: 'TALCHA_OFFLINE_READY', payload });
        }
        await broadcastToClients({ type: 'TALCHA_OFFLINE_READY', payload });
      })()
    );
  }

  if (event.data.type === 'SCHEDULE_SIMULATED_ALERT') {
    const { delayMs, title, options } = event.data;
    setTimeout(() => {
      self.registration.showNotification(
        title,
        Object.assign(
          {
            icon: '/icon-192.png',
            badge: '/icon-192.png',
            vibrate: [200, 100, 200],
            tag: 'talcha-scheduled-' + Date.now(),
            actions: [
              { action: 'open_catalog', title: 'Ver no Catálogo' },
              { action: 'contact_whatsapp', title: 'WhatsApp B2B' },
            ],
          },
          options
        )
      );
    }, delayMs || 5000);
  }

  if (event.data.type === 'SYNC_SEASONAL_REMINDERS') {
    const incoming = Array.isArray(event.data.reminders) ? event.data.reminders : [];
    if (!self.__talchaScheduledTimers) {
      self.__talchaScheduledTimers = new Map();
    }
    self.__talchaScheduledTimers.forEach((timerId) => clearTimeout(timerId));
    self.__talchaScheduledTimers.clear();

    const nowMs = Date.now();
    // Queue near-term reminders (within next 2 hours) inside active Service Worker
    incoming.slice(0, 20).forEach((rem) => {
      if (!rem || !rem.id || !rem.scheduledForIso) return;
      const targetMs = Date.parse(rem.scheduledForIso);
      if (Number.isNaN(targetMs)) return;
      const delayMs = targetMs - nowMs;
      if (delayMs > 0 && delayMs <= 2 * 60 * 60 * 1000) {
        const timerId = setTimeout(() => {
          self.registration.showNotification(
            rem.title || 'Talchá • Lembrete Sazonal B2B',
            {
              body:
                rem.message ||
                `Período sazonal ativo para ${rem.blendName || 'seu catálogo B2B'}.`,
              icon: '/icon-192.png',
              badge: '/icon-192.png',
              tag: `talcha-seasonal-sw-${rem.id}`,
              vibrate: [180, 90, 180],
              data: {
                url: '/?mode=catalogo',
                type: rem.topic === 'new_blend_launches' ? 'launch' : 'restock',
                blendId: rem.blendId,
                blendName: rem.blendName,
                topic: rem.topic || 'seasonal_stock_restock',
                reminderId: rem.id,
              },
              actions: [
                { action: 'open_catalog', title: 'Ver no Catálogo' },
                { action: 'contact_whatsapp', title: 'WhatsApp B2B' },
              ],
            }
          );
          broadcastToClients({
            type: 'TALCHA_FCM_PUSH_RECEIVED',
            payload: {
              title: rem.title,
              body: rem.message,
              data: {
                blendId: rem.blendId,
                blendName: rem.blendName,
                topic: rem.topic || 'seasonal_stock_restock',
                reminderId: rem.id,
                url: '/?mode=catalogo',
              },
              timestamp: Date.now(),
            },
          });
        }, Math.max(250, delayMs));
        self.__talchaScheduledTimers.set(rem.id, timerId);
      }
    });
  }

  if (event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }

  if (event.data.type === 'PING') {
    if (event.source) {
      event.source.postMessage({
        type: 'PONG',
        timestamp: Date.now(),
        version: CACHE_VERSION,
      });
    }
  }
});
