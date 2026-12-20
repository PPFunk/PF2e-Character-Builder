// Lets the web version open with no internet once it has been opened online.
// The app is one page, so the worker keeps a copy of that page and its icons.
// When online it always fetches the newest page first (so updates arrive on their own),
// and falls back to the saved copy when the network is not there.
const CACHE = 'pf2e-builder-v1';
const FILES = ['./', './manifest.webmanifest', './icons/apple-touch-icon.png', './icons/icon-192.png', './icons/icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  const page = req.mode === 'navigate';
  e.respondWith(
    fetch(req, page ? { cache: 'no-store' } : undefined)
      .then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(page ? './' : req, copy)); }
        return res;
      })
      .catch(() => caches.match(page ? './' : req).then((hit) => hit || Response.error())),
  );
});
