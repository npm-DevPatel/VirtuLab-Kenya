const STATIC_CACHE = 'virtulab-static-v2';
const PAGES_CACHE = 'virtulab-pages-v2';
const VALID_CACHES = [STATIC_CACHE, PAGES_CACHE];

const SHELL_URLS = ['/', '/experiments', '/about', '/manifest.json', '/icon.svg'];

// Never intercept Firebase Auth / Firestore network calls
const BYPASS_HOSTS = [
    'identitytoolkit.googleapis.com',
    'securetoken.googleapis.com',
    'firestore.googleapis.com',
    'firebaseinstallations.googleapis.com',
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(PAGES_CACHE).then((cache) =>
            Promise.allSettled(SHELL_URLS.map((url) => cache.add(url)))
        )
    );
    self.skipWaiting();
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((keys) =>
            Promise.all(
                keys
                    .filter((key) => !VALID_CACHES.includes(key))
                    .map((key) => caches.delete(key))
            )
        )
    );
    self.clients.claim();
});

self.addEventListener('fetch', (event) => {
    const { request } = event;
    if (request.method !== 'GET') return;

    const url = new URL(request.url);

    if (BYPASS_HOSTS.some((host) => url.hostname.includes(host))) return;
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

    // 1. Next.js compiled chunks, CSS, media, and Google Fonts -> Cache-First
    const isStaticAsset =
        (url.origin === self.location.origin &&
            (url.pathname.startsWith('/_next/static/') ||
                url.pathname.endsWith('.svg') ||
                url.pathname.endsWith('.png') ||
                url.pathname.endsWith('.ico') ||
                url.pathname.endsWith('.woff2') ||
                url.pathname === '/manifest.json')) ||
        url.hostname === 'fonts.googleapis.com' ||
        url.hostname === 'fonts.gstatic.com';

    if (isStaticAsset) {
        event.respondWith(
            caches.open(STATIC_CACHE).then(async (cache) => {
                const cached = await cache.match(request);
                if (cached) return cached;

                const response = await fetch(request);
                if (response && response.ok) {
                    cache.put(request, response.clone());
                }
                return response;
            })
        );
        return;
    }

    // Only handle same-origin requests from here down
    if (url.origin !== self.location.origin) return;

    // 2. Next.js client-side RSC fetches: let Next.js fall back to full navigation if offline
    const isRscRequest =
        request.headers.get('RSC') === '1' || url.searchParams.has('_rsc');
    if (isRscRequest) {
        event.respondWith(fetch(request));
        return;
    }

    // 3. HTML Page Navigations -> Network-First, Cache Fallback (ignores ?lab=true)
    if (request.mode === 'navigate') {
        const cleanUrl = `${url.origin}${url.pathname}`;
        event.respondWith(
            caches.open(PAGES_CACHE).then(async (cache) => {
                try {
                    const networkResponse = await fetch(request);
                    if (networkResponse && networkResponse.ok) {
                        cache.put(cleanUrl, networkResponse.clone());
                    }
                    return networkResponse;
                } catch {
                    const cachedPage =
                        (await cache.match(cleanUrl)) ||
                        (await cache.match(`${url.origin}/experiments`)) ||
                        (await cache.match(`${url.origin}/`));

                    if (cachedPage) return cachedPage;

                    return new Response(
                        '<!doctype html><html><body style="font-family:sans-serif;padding:40px;background:#f7f5f0;color:#141413;"><h2>You are offline</h2><p>This page has not been saved for offline use yet. Connect to Wi-Fi once and click Save Offline.</p><a href="/experiments">Back to Saved Experiments</a></body></html>',
                        { status: 503, headers: { 'Content-Type': 'text/html' } }
                    );
                }
            })
        );
    }
});