const CACHE_NAME = 'chaotic-commissary-os-v1.6.0';

const APP_SHELL_ASSETS = [
  './',
  './dash.html',
  './pos.html',
  './myprofile.html',
  './onlineFulillment.html',
  './admin.html',
  './gnfr.html',
  './planogram.html',
  './claims.html',
  './hiring.html',
  './training.html',
  './training-manager.html',
  './printer.html',
  './catalog.html',
  './index.html',
  './careers.html',
  './manifest.json',
  './logo.png',
  './receiptLogo.png',
  './final.mp3'
];

// Install: Pre-cache all local HTML modules and assets
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return Promise.allSettled(
        APP_SHELL_ASSETS.map((url) => cache.add(url).catch(() => null))
      );
    })
  );
  self.skipWaiting();
});

// Activate: Clean up outdated cache versions
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

// Fetch: Network-first for local app pages, Cache-first for static media, Pass-through for Firebase/APIs
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // Never cache Firebase, Google APIs, or PayPal live network traffic
  if (
    url.hostname.includes('googleapis.com') ||
    url.hostname.includes('gstatic.com') ||
    url.hostname.includes('firebase') ||
    url.hostname.includes('paypal.com') ||
    url.hostname.includes('script.google.com')
  ) {
    return;
  }

  // Same-origin HTML/JS/CSS: Network-first with offline cache fallback
  if (url.origin === self.location.origin) {
    event.respondWith(
      fetch(req)
        .then((networkRes) => {
          if (networkRes && networkRes.status === 200) {
            const clone = networkRes.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
          }
          return networkRes;
        })
        .catch(() => caches.match(req).then((cached) => cached || caches.match('./dash.html')))
    );
  }
});