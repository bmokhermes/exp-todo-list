/* own-todo service worker: same-origin network-first, navigation no-store fallback to cached shell. */
const SHELL = 'todo-shell-v2';
const SHELL_FILES = ['./', './index.html', './app.css?v=2', './app.js?v=2', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(SHELL_FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== SHELL).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});
async function netFirst(req) {
  const cache = await caches.open(SHELL);
  try {
    const res = await fetch(req, { cache: 'no-store' });
    if (res && res.ok) { try { await cache.put(req, res.clone()); } catch {} }
    return res;
  } catch {
    return (await cache.match(req)) || Response.error();
  }
}
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (req.mode === 'navigate') {
    e.respondWith((async () => {
      try { return await fetch(req, { cache: 'no-store' }); }
      catch { return (await caches.match('./index.html')) || Response.error(); }
    })());
    return;
  }
  e.respondWith(netFirst(req));
});
