const CACHE_NAME = 'panni-kutty-shell-v1';
const SHELL_ASSETS = [
  './',
  './index.html',
  './css/style.css',
  './js/songs.js',
  './js/tanglish.js',
  './js/offline.js',
  './js/audio.js',
  './js/app.js',
  './assets/logo.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  // Let music files stream/cache via IndexedDB rather than SW shell cache
  if (url.pathname.includes('/music/')) return;

  if (event.request.method === 'GET' && url.origin === location.origin) {
    event.respondWith(
      caches.match(event.request).then((cached) => cached || fetch(event.request))
    );
  }
});
