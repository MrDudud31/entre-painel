// Entre — recebe as notificações do celular (17/12/2026).
// Só cuida de notificação: não guarda páginas em cache, então o app continua sempre na versão publicada.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Entre', {
    body: d.body || '',
    icon: 'icon-192.png',
    badge: 'icon-192.png',
    data: { url: d.url || './' },
  }));
});

// Tocar na notificação abre o app (ou traz para frente a aba do app que já está aberta).
// 22/12: só vale aba do app. O site todo está no mesmo endereço: com o link de agendamento ou os termos abertos, vinha a página errada.
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || './', self.registration.scope).href;
  e.waitUntil((async () => {
    const tabs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const same = tabs.find((t) => t.url.startsWith(new URL('app/', self.registration.scope).href));
    if (same) { await same.focus(); return; }
    await self.clients.openWindow(url);
  })());
});
