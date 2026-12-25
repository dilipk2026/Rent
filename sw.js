/**
 * RentPulse PRO — Progressive Web App Service Worker (v2)
 * Caches modular app shell; excludes Google Apps Script & Drive API calls.
 */

const CACHE_NAME = 'rentpulse-pro-shell-v4';
const STATIC_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './robots.txt',
  './sitemap.xml',
  './css/tokens.css',
  './css/layout.css',
  './css/components.css',
  './js/core.js',
  './js/api.js',
  './js/features.js',
  './js/auth.js',
  './js/role-public.js',
  './js/role-admin.js',
  './js/role-owner.js',
  './js/role-tenant.js',
  './js/rbac-modules.js',
  './js/app.js',
  './assets/hero-banner.svg',
  './assets/preview-billing.svg',
  './assets/preview-tenant-portal.svg'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(STATIC_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (
    event.request.method !== 'GET' ||
    url.hostname.includes('script.google.com') ||
    url.hostname.includes('googleusercontent.com') ||
    url.hostname.includes('api.qrserver.com')
  ) {
    return;
  }

  event.respondWith(
    caches.match(event.request).then(cached => {
      const fetchPromise = fetch(event.request).then(res => {
        if (res && res.status === 200 && url.origin === self.location.origin) {
          caches.open(CACHE_NAME).then(cache => cache.put(event.request, res.clone()));
        }
        return res;
      }).catch(() => cached || (event.request.headers.get('accept')?.includes('text/html') ? caches.match('./index.html') : undefined));
      return cached || fetchPromise;
    })
  );
});
