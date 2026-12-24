/* Offline support. Bump VERSION whenever any app file changes: the phone
   then downloads the new files the next time it is online and offers a reload.
   Trip data lives in the phone's storage, never in this cache, so updates
   cannot erase it. */
const VERSION = 'bj-guide-2.1.0';
const FILES = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './data.js',
  './guide.js',
  './manifest.webmanifest',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './vendor/leaflet.js',
  './vendor/leaflet.css',
];
/* Map tiles you have looked at are kept here across app updates, so those
   areas still show offline. Only tiles you viewed: nothing is bulk-downloaded. */
const TILES = 'bj-tiles';
const TILE_HOST = 'tile.openstreetmap.org';
const TILE_MAX = 3000;
let tilePuts = 0;

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION && k !== TILES).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'skip-waiting') self.skipWaiting();
});

/* Cache first: the app opens instantly and works with no connection. */
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  if (new URL(req.url).hostname === TILE_HOST) { event.respondWith(tile(req)); return; }
  if (new URL(req.url).origin !== location.origin) return;
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => {
      if (hit) return hit;
      return fetch(req).catch(() => (req.mode === 'navigate' ? caches.match('./index.html') : Response.error()));
    })
  );
});

async function tile(req) {
  const cache = await caches.open(TILES);
  const hit = await cache.match(req);
  if (hit) return hit;
  try {
    const res = await fetch(req);
    if (res.ok) {
      await cache.put(req, res.clone());
      if (++tilePuts % 100 === 0) {
        const keys = await cache.keys();
        for (const k of keys.slice(0, Math.max(0, keys.length - TILE_MAX))) await cache.delete(k);
      }
    }
    return res;
  } catch (e) {
    return Response.error();
  }
}
