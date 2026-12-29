// Talchápidia B2B — Firebase Cloud Messaging Background Service Worker
// Serves background push payloads if FCM resolves /firebase-messaging-sw.js directly.

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
  let title = 'Talchá • Alerta B2B';
  let body = 'Nova atualização de chás sazonais ou lançamento de blends.';
  let icon = '/icon-192.png';
  let badge = '/icon-192.png';
  let tag = 'talcha-fcm-' + Date.now();
  let data = { url: '/?mode=catalogo', topic: 'fcm_push' };

  if (event.data) {
    try {
      const payload = event.data.json();
      const notif = (payload && payload.notification) || {};
      const payloadData = (payload && payload.data) || {};
      title = notif.title || payload.title || payloadData.title || title;
      body = notif.body || payload.body || payloadData.body || body;
      icon = notif.icon || payload.icon || icon;
      badge = notif.badge || payload.badge || badge;
      tag = notif.tag || payload.tag || payloadData.tag || tag;
      data = Object.assign({}, data, payloadData, {
        url:
          (payload && payload.fcmOptions && payload.fcmOptions.link) ||
          payloadData.url ||
          payloadData.actionUrl ||
          data.url,
      });
    } catch {
      body = event.data.text() || body;
    }
  }

  event.waitUntil(
    Promise.all([
      self.registration.showNotification(title, {
        body,
        icon,
        badge,
        tag,
        data,
        vibrate: [150, 80, 150],
        actions: [
          { action: 'open_catalog', title: 'Ver no Catálogo' },
          { action: 'contact_whatsapp', title: 'Falar no WhatsApp' },
        ],
      }),
      self.clients
        .matchAll({ type: 'window', includeUncontrolled: true })
        .then((clientList) => {
          for (const client of clientList) {
            client.postMessage({
              type: 'TALCHA_FCM_PUSH_RECEIVED',
              payload: { title, body, data, timestamp: Date.now() },
            });
          }
        })
        .catch(() => {}),
    ])
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const action = event.action;
  const notifData = event.notification.data || {};
  let targetUrl = notifData.url || '/';

  if (action === 'contact_whatsapp') {
    const textMsg = encodeURIComponent(
      'Olá! Recebi um alerta push Talchá sobre reposição de estoque sazonal ou novo blend e gostaria de atendimento.'
    );
    targetUrl = `https://wa.me/5511925963961?text=${textMsg}`;
  } else if (action === 'open_catalog') {
    targetUrl = '/?mode=catalogo';
  }

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      if (targetUrl.startsWith('https://wa.me')) {
        return self.clients.openWindow ? self.clients.openWindow(targetUrl) : undefined;
      }
      for (const client of clientList) {
        if ('focus' in client) {
          client.postMessage({ type: 'TALCHA_NOTIFICATION_CLICK', payload: notifData });
          return client.focus();
        }
      }
      return self.clients.openWindow ? self.clients.openWindow(targetUrl) : undefined;
    })
  );
});
