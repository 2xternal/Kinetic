// Kinetic service worker (v1.2.0).
// - Page navigations: network first, so a new deploy is picked up; cached shell when offline.
// - Build assets (hashed file names, precached at install): cache first.
// - Other same-origin files (icons, splash): cached on first use.
// - Cross-origin requests (Open Food Facts) are never cached here; the app handles their failure.
const VERSION = 'kinetic-v1.2.0';
const CACHE = VERSION + '-' + '__BUILD_ID__';
const PRECACHE = ['./', './index.html', './manifest.webmanifest', './icon.svg', './icons/icon-192.png', ...__ASSETS__];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('kinetic-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  if (req.mode === 'navigate' || url.pathname.endsWith('/index.html')) {
    e.respondWith(
      fetch(req)
        .then((res) => { if (res.ok) caches.open(CACHE).then((c) => c.put('./index.html', res.clone())); return res; })
        .catch(async () => (await caches.match('./index.html')) || (await caches.match('./'))),
    );
    return;
  }
  e.respondWith(
    caches.match(req, { ignoreSearch: true, ignoreVary: true }).then((hit) =>
      hit || fetch(req).then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
        return res;
      }),
    ),
  );
});
