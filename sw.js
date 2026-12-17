const CACHE_NAME = 'rk-bike-lab-offline-v3';

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/__rk_')) return;

  const isImmutableAsset =
    url.pathname.includes('/assets/') ||
    url.pathname.includes('/vendor/mediapipe/') ||
    url.pathname.endsWith('.wasm') ||
    url.pathname.endsWith('.task');

  if (isImmutableAsset) {
    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        const cached = await cache.match(req);
        if (cached) return cached;
        const fresh = await fetch(req);
        if (fresh.ok) void cache.put(req, fresh.clone());
        return fresh;
      }),
    );
    return;
  }

  event.respondWith(
    fetch(req, { cache: 'no-cache' })
      .then((fresh) => {
        if (fresh.ok) {
          void caches.open(CACHE_NAME).then((cache) => cache.put(req, fresh.clone()));
        }
        return fresh;
      })
      .catch(async () => {
        const cached = await caches.match(req);
        if (cached) return cached;
        const fallback = await caches.match('./index.html');
        if (fallback) return fallback;
        throw new Error('Offline');
      }),
  );
});
