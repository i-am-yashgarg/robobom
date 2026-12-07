const CACHE_NAME = 'robobom-pwa-v1';
const APP_SHELL = [
    new URL('./index.html', self.registration.scope).href,
    new URL('./manifest.json', self.registration.scope).href,
    new URL('./icon-192.png', self.registration.scope).href,
    new URL('./icon-512.png', self.registration.scope).href,
    new URL('./apple-touch-icon.png', self.registration.scope).href
];

self.addEventListener('install', event => {
    event.waitUntil((async () => {
        const cache = await caches.open(CACHE_NAME);
        await cache.addAll(APP_SHELL);
        await self.skipWaiting();
    })());
});

self.addEventListener('activate', event => {
    event.waitUntil((async () => {
        const cacheNames = await caches.keys();
        await Promise.all(
            cacheNames
                .filter(name => name.startsWith('robobom-pwa-') && name !== CACHE_NAME)
                .map(name => caches.delete(name))
        );
        await self.clients.claim();
    })());
});

self.addEventListener('fetch', event => {
    const request = event.request;
    if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;

    const isAppShellAsset = APP_SHELL.includes(request.url);
    const isNavigation = request.mode === 'navigate';
    if (!isAppShellAsset && !isNavigation) return;

    event.respondWith((async () => {
        try {
            const response = await fetch(request);
            if (isAppShellAsset && response.ok && response.type === 'basic') {
                const cache = await caches.open(CACHE_NAME);
                await cache.put(request, response.clone());
            }
            return response;
        } catch (error) {
            const cache = await caches.open(CACHE_NAME);
            const cachedResponse = await cache.match(request)
                || (isNavigation ? await cache.match(APP_SHELL[0]) : undefined);
            if (cachedResponse) return cachedResponse;
            throw error;
        }
    })());
});
