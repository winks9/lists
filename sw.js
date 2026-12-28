// Opens instantly from the saved copy, then refreshes it for next time.
const CACHE = 'lists-app-v23';
const FILES = ['./', 'style.css', 'app.js', 'manifest.webmanifest', 'mascot.svg', 'icon-180.png', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith('lists-app-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  // The homepage is a separate page and always comes from the network.
  const path = new URL(e.request.url).pathname, root = new URL(self.registration.scope).pathname;
  if (e.request.mode === 'navigate' && path !== root && path !== root + 'index.html') return;
  const key = e.request.mode === 'navigate' ? './' : e.request;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const saved = await cache.match(key);
    const fresh = fetch(e.request.url, { cache: 'no-cache' }).then(async r => {
      if (r.ok) await cache.put(key, r.clone());
      return r;
    });
    if (!saved) return fresh;
    e.waitUntil(fresh.catch(() => {}));
    return saved;
  })());
});
