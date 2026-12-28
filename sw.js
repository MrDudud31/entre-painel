// Entre — recebe as notificações do celular (17/12/2026) e abre o app sem internet (23/12/2026).
// Com internet, o app vem SEMPRE da rede, na versão publicada. A cópia guardada (quem guarda é o app.js, guardaApp) só entra
// quando a rede falha ou não responde em 6 segundos. Só vale para o app: o resto do site passa direto.
let lenta = 0; // até quando a rede está lenta: depois da primeira espera, os outros arquivos não esperam de novo
const DO_APP = /^\/(app\/(index\.html)?|app\.js|config\.js|style\.css|pecas\/(supabase-[\d.]+\.js|letras-app\.css|inter-latin\.woff2))$/;
self.addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url), abrir = r.mode === 'navigate';
  const meu = u.origin === self.location.origin ? DO_APP.test(u.pathname) && abrir === u.pathname.startsWith('/app/') : /\/@supabase\/supabase-js@/.test(u.pathname);
  if (r.method !== 'GET' || !meu) return;
  e.respondWith((async () => {
    const copia = caches.match(abrir ? '/app/' : r.url), rede = fetch(r);
    let veio = false; const fim = () => { veio = true; };
    rede.then(fim, fim);
    const demorou = new Promise((ok) => { setTimeout(ok, Date.now() < lenta ? 1000 : 6000); }).then(async () => { const c = await copia; if (c && !veio) lenta = Date.now() + 30000; return c || rede; });
    try { return await Promise.race([rede, demorou]); } catch (err) { const c = await copia; if (c) return c; throw err; }
  })());
});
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
