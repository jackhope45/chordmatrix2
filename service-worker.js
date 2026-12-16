/* CHORDMATRIX PRO — Service Worker (Offline-Cache)
 * network-first for app shell/JS so local dev updates are not stuck behind cache.
 * Cache is used as offline fallback.
 */
const CACHE_NAME = 'chordmatrix-pro-v41';
const CORE_ASSETS = [
  './',
  './index.html',
  './design.css',
  './manifest.json',
  './icon.svg',
  './js/scripts.js',
  './js/presets.js',
  './js/state.js',
  './js/pads.js',
  './js/arp.js',
  './js/audio.js',
  './js/midi.js',
  './js/ui.js',
  './js/pads-ui.js',
  './js/sequenzer.js',
  './js/performance.js',
  './js/app.js',
  './js/mixer.js',
  './js/midi-player.js',
  './js/boot.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((c) => c.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || !req.url.startsWith(self.location.origin)) return;

  // Network-first for HTML/JS/CSS so code updates apply without manual cache clear.
  // Cache used only when offline / network fails.
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() =>
        caches.match(req).then((hit) => hit || caches.match('./index.html'))
      )
  );
});
