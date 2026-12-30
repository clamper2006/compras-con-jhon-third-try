// ─── Service Worker · Compras con Jhon ───────────────────────────────────────
// v3: red primero para todo lo del mismo origen (evita mezclar archivos viejos
// de caché con HTML nuevo), caché como respaldo para uso sin internet.

const CACHE_VERSION = 'v4.0.0';
const CACHE_NAME = 'compras-con-jhon-' + CACHE_VERSION;

// Base path dinámica: funciona tanto en localhost como en GitHub Pages
const BASE_PATH = self.location.pathname.replace('/service-worker.js', '');

// Archivos para precachear (rutas relativas a la base, con la misma versión
// que usa index.html para que las URLs coincidan)
const V = '?v=4';
const STATIC_FILES = [
    BASE_PATH + '/',
    BASE_PATH + '/index.html',
    BASE_PATH + '/css/tokens.css' + V,
    BASE_PATH + '/css/styles.css' + V,
    BASE_PATH + '/css/motion.css' + V,
    BASE_PATH + '/js/config.js' + V,
    BASE_PATH + '/js/rates.js' + V,
    BASE_PATH + '/js/pricing.js' + V,
    BASE_PATH + '/js/products.js' + V,
    BASE_PATH + '/js/cart.js' + V,
    BASE_PATH + '/js/app.js' + V,
    BASE_PATH + '/manifest.json',
    BASE_PATH + '/assets/icon-192.png',
    BASE_PATH + '/assets/icon-512.png'
];

// Instalación: precachear saltando la caché HTTP y activar de inmediato
self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then((cache) => cache.addAll(
                STATIC_FILES.map((url) => new Request(url, { cache: 'reload' }))
            ))
            .then(() => self.skipWaiting())
    );
});

// Activación: borrar cachés viejos y tomar control
self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys()
            .then((names) => Promise.all(
                names.map((name) => {
                    if (name !== CACHE_NAME) {
                        return caches.delete(name);
                    }
                })
            ))
            .then(() => self.clients.claim())
    );
});

// Fetch: solo mismo origen; la API del BCV y fuentes van directo a la red
self.addEventListener('fetch', (event) => {
    const { request } = event;
    if (request.method !== 'GET') return;

    const url = new URL(request.url);
    if (url.origin !== self.location.origin) return;

    event.respondWith(networkFirst(request));
});

async function networkFirst(request) {
    try {
        // no-cache: revalida con el servidor para no servir archivos viejos
        const response = await fetch(request, { cache: 'no-cache' });
        if (response && response.status === 200) {
            const cache = await caches.open(CACHE_NAME);
            cache.put(request, response.clone());
        }
        return response;
    } catch (error) {
        const cached = await caches.match(request);
        if (cached) return cached;
        if (request.mode === 'navigate') {
            const cache = await caches.open(CACHE_NAME);
            const fallback = (await cache.match(BASE_PATH + '/index.html'))
                || (await cache.match(BASE_PATH + '/'));
            if (fallback) return fallback;
        }
        return Response.error();
    }
}

// Mensajes desde la app
self.addEventListener('message', (event) => {
    if (event.data && event.data.type === 'SKIP_WAITING') {
        self.skipWaiting();
    }
});
