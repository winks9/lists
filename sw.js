// Keeps one complete, matching copy of the app on the phone, so it opens instantly and without a signal.
const VERSION = '0.16.0'; // tests/bump.py changes this here and in the three files checked below
const CACHE = 'lists-app-' + VERSION;
const FILES = ['./', 'style.css', 'app.js', 'items.js', 'demo.js', 'manifest.webmanifest', 'mascot.svg', 'icon-180.png', 'icon-192.png'];
const STAMPED = ['./', 'style.css', 'app.js'];

// GitHub can publish files a few moments apart. If they don't all belong to this version, the
// install fails, the current version keeps running, and the browser tries again later.
async function install() {
  const got = await Promise.all(FILES.map(async f => {
    const r = await fetch(f, { cache: 'reload' });
    if (!r.ok || (STAMPED.includes(f) && !(await r.clone().text()).includes(VERSION))) throw new Error('Not ready: ' + f);
    return [f, r];
  }));
  const cache = await caches.open(CACHE);
  await Promise.all(got.map(([f, r]) => cache.put(f, r)));
  await self.skipWaiting();
}
self.addEventListener('install', e => e.waitUntil(install()));
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith('lists-app-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
// The app's own files come from the saved copy. Everything else, such as the homepage, uses the network.
const root = new URL(self.registration.scope), saved = new Set(FILES.map(f => new URL(f, root).href));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url), opening = e.request.mode === 'navigate';
  if (e.request.method !== 'GET') return;
  if (opening ? url.origin !== root.origin || (url.pathname !== root.pathname && url.pathname !== root.pathname + 'index.html') : !saved.has(url.href)) return;
  e.respondWith(caches.open(CACHE).then(c => c.match(opening ? './' : e.request)).then(r => r || fetch(e.request)));
});
