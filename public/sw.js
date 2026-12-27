// Renamed with the Aire rebrand so the old cache (and its "S" icons) is deleted.
const CACHE_NAME = 'aire-v4';
const OFFLINE_ASSETS = [
    '/',
    '/manifest.webmanifest?v=aire2',
    '/images/logo.svg',
    '/favicon.svg?v=aire2',
    '/icon-192.png?v=aire2',
    '/icon-512.png?v=aire2',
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

    // Always ask the server whether the app's name and icons changed, so a
    // browser's saved copy of an old manifest or icon is never reused.
    const fresh =
        url.pathname === '/manifest.webmanifest' ||
        /^\/(icon-|favicon|apple-touch-icon)/.test(url.pathname);

    event.respondWith(
        fetch(request, fresh ? { cache: 'no-cache' } : undefined)
            .then((response) => {
                if (
                    response.ok &&
                    (url.pathname.startsWith('/build/') ||
                        url.pathname.startsWith('/images/') ||
                        url.pathname === '/manifest.webmanifest' ||
                        url.pathname === '/favicon.svg' ||
                        /^\/icon-/.test(url.pathname))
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

// Background notices. The server sends a small JSON message (title, body, url, tag); nothing
// private is cached here. A notice with the same tag replaces the earlier one instead of stacking.
self.addEventListener('push', (event) => {
    let data = {};

    try {
        data = event.data ? event.data.json() : {};
    } catch {
        data = { body: event.data ? event.data.text() : '' };
    }

    const title = String(data.title || 'Aire');
    const options = {
        body: String(data.body || 'You have a new update.'),
        icon: '/icon-192.png?v=aire2',
        badge: '/icon-192.png?v=aire2',
        tag: data.tag ? String(data.tag) : undefined,
        data: { url: typeof data.url === 'string' ? data.url : '/' },
    };

    event.waitUntil(self.registration.showNotification(title, options));
});

// Only a path on this site is ever opened. The page itself decides what the person may see.
self.addEventListener('notificationclick', (event) => {
    event.notification.close();

    let target = '/';

    try {
        const url = new URL(
            (event.notification.data && event.notification.data.url) || '/',
            self.location.origin,
        );

        if (url.origin === self.location.origin) {
            target = url.pathname + url.search + url.hash;
        }
    } catch {
        target = '/';
    }

    event.waitUntil(
        self.clients
            .matchAll({ type: 'window', includeUncontrolled: true })
            .then((windows) => {
                for (const client of windows) {
                    if (
                        new URL(client.url).origin === self.location.origin &&
                        'focus' in client
                    ) {
                        return client
                            .focus()
                            .then((focused) =>
                                'navigate' in focused
                                    ? focused.navigate(target)
                                    : self.clients.openWindow(target),
                            );
                    }
                }

                return self.clients.openWindow(target);
            }),
    );
});

// The browser rotated the subscription: tell the open app to register the new one.
self.addEventListener('pushsubscriptionchange', (event) => {
    event.waitUntil(
        self.clients
            .matchAll({ type: 'window', includeUncontrolled: true })
            .then((windows) =>
                windows.forEach((client) =>
                    client.postMessage({ type: 'push-subscription-changed' }),
                ),
            ),
    );
});
