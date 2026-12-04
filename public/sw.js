// Renamed with the Aire rebrand so the old cache (and its "S" icons) is deleted.
const CACHE_NAME = 'aire-v2';
const OFFLINE_ASSETS = [
    '/',
    '/manifest.webmanifest',
    '/images/logo.svg',
    '/favicon.svg',
    '/icon-192.png',
    '/icon-512.png',
];

const BYPASS_PREFIXES = [
    '/checkout',
    '/payments',
    '/webhooks',
    '/api',
    '/login',
    '/register',
    '/logout',
    '/cart',
    '/orders',
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches
            .open(CACHE_NAME)
            .then((cache) => cache.addAll(OFFLINE_ASSETS))
            .then(() => self.skipWaiting()),
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches
            .keys()
            .then((keys) =>
                Promise.all(
                    keys
                        .filter((key) => key !== CACHE_NAME)
                        .map((key) => caches.delete(key)),
                ),
            )
            .then(() => self.clients.claim()),
    );
});

self.addEventListener('fetch', (event) => {
    const { request } = event;
    if (request.method !== 'GET') return;

    const url = new URL(request.url);
    if (url.origin !== self.location.origin) return;
    if (BYPASS_PREFIXES.some((prefix) => url.pathname.startsWith(prefix))) {
        return;
    }

    event.respondWith(
        fetch(request)
            .then((response) => {
                if (
                    response.ok &&
                    (url.pathname.startsWith('/build/') ||
                        url.pathname.startsWith('/images/') ||
                        url.pathname === '/manifest.webmanifest' ||
                        url.pathname === '/favicon.svg')
                ) {
                    const copy = response.clone();
                    caches
                        .open(CACHE_NAME)
                        .then((cache) => cache.put(request, copy));
                }
                return response;
            })
            .catch(() => caches.match(request)),
    );
});
