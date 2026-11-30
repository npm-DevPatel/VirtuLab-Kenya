'use client';

const STORAGE_KEY = 'virtulab_offline_saved_v1';
const PAGES_CACHE = 'virtulab-pages-v1';
const STATIC_CACHE = 'virtulab-static-v1';

export function isOfflineSupported() {
    return (
        typeof window !== 'undefined' &&
        'serviceWorker' in navigator &&
        'caches' in window
    );
}

export async function registerServiceWorker() {
    if (!isOfflineSupported()) return null;
    try {
        const registration = await navigator.serviceWorker.register('/sw.js', {
            scope: '/',
        });
        return registration;
    } catch (err) {
        console.error('Service Worker registration failed:', err);
        return null;
    }
}

export function getSavedExperimentIds() {
    if (typeof window === 'undefined') return [];
    try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        const parsed = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

function persistSavedIds(ids) {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
}

/**
 * Fetches an HTML route, stores it in PAGES_CACHE, and caches every
 * /_next/static/ JS and CSS asset referenced in that page's HTML.
 */
async function cacheRouteAndLinkedAssets(pathname) {
    const origin = window.location.origin;
    const cleanUrl = `${origin}${pathname}`;

    const response = await fetch(cleanUrl, { credentials: 'same-origin' });
    if (!response.ok) {
        throw new Error(`Failed to fetch ${pathname} (${response.status})`);
    }

    const pagesCache = await caches.open(PAGES_CACHE);
    await pagesCache.put(cleanUrl, response.clone());

    const html = await response.text();
    const assetMatches = html.match(/\/_next\/static\/[^"'\\)\s>]+/g) || [];
    const uniqueAssets = [...new Set(assetMatches)];

    const staticCache = await caches.open(STATIC_CACHE);
    await Promise.allSettled(
        uniqueAssets.map(async (assetPath) => {
            const assetUrl = `${origin}${assetPath}`;
            const existing = await staticCache.match(assetUrl);
            if (existing) return;
            const assetRes = await fetch(assetUrl);
            if (assetRes.ok) {
                await staticCache.put(assetUrl, assetRes);
            }
        })
    );
}

/**
 * Saves one experiment for full offline use:
 * 1. Caches /experiments and /experiments/<expId> HTML + Next.js assets
 * 2. Triggers the dynamic imports for LabShell + the experiment's 3 Three.js modules
 *    so the Service Worker permanently caches the compiled JS chunks.
 */
export async function saveExperimentOffline(expId) {
    if (!isOfflineSupported()) {
        throw new Error('Offline storage is not supported in this browser.');
    }
    if (!navigator.onLine) {
        throw new Error('Connect to the internet first to download this lab.');
    }

    // Wait until the Service Worker is active so chunk fetches get intercepted
    await navigator.serviceWorker.ready;

    // 1. Cache catalogue + detail page HTML and linked static files
    await Promise.all([
        cacheRouteAndLinkedAssets('/experiments'),
        cacheRouteAndLinkedAssets(`/experiments/${expId}`),
    ]);

    // 2. Force-load the exact lazy chunks LabShell needs when launched offline
    await Promise.all([
        import('@/components/experiments/LabShell'),
        import(`@/Experiments/${expId}/sceneBuilder.js`),
        import(`@/Experiments/${expId}/state.js`),
        import(`@/Experiments/${expId}/fx.js`),
    ]);

    // 3. Persist saved status
    const current = new Set(getSavedExperimentIds());
    current.add(expId);
    const updated = [...current];
    persistSavedIds(updated);
    return updated;
}

export async function removeExperimentOffline(expId) {
    if (isOfflineSupported()) {
        const pagesCache = await caches.open(PAGES_CACHE);
        await pagesCache.delete(`${window.location.origin}/experiments/${expId}`);
    }
    const updated = getSavedExperimentIds().filter((id) => id !== expId);
    persistSavedIds(updated);
    return updated;
}

export async function saveAllExperimentsOffline(expIds, onProgress) {
    let latest = getSavedExperimentIds();
    for (let i = 0; i < expIds.length; i += 1) {
        const id = expIds[i];
        if (onProgress) onProgress({ completed: i, total: expIds.length, currentId: id });
        latest = await saveExperimentOffline(id);
    }
    if (onProgress) {
        onProgress({ completed: expIds.length, total: expIds.length, currentId: null });
    }
    return latest;
}