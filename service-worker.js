// Service Worker para Compras con Jhon PWA — v2
const CACHE_VERSION = 'v2.0.0';
const CACHE_NAME = 'compras-con-jhon-' + CACHE_VERSION;
const CACHE_DYNAMIC_NAME = 'compras-con-jhon-dynamic-' + CACHE_VERSION;

// Base path dinámica: funciona tanto en localhost como en GitHub Pages
const BASE_PATH = self.location.pathname.replace('/service-worker.js', '');

// Archivos para precachear (rutas relativas a la base)
const STATIC_FILES = [
    BASE_PATH + '/',
    BASE_PATH + '/index.html',
    BASE_PATH + '/css/tokens.css',
    BASE_PATH + '/css/styles.css',
    BASE_PATH + '/css/motion.css',
    BASE_PATH + '/js/config.js',
    BASE_PATH + '/js/rates.js',
    BASE_PATH + '/js/pricing.js',
    BASE_PATH + '/js/products.js',
    BASE_PATH + '/js/cart.js',
    BASE_PATH + '/js/app.js',
    BASE_PATH + '/manifest.json',
    BASE_PATH + '/assets/icon-192.png',
    BASE_PATH + '/assets/icon-512.png'
];

// Instalación: precachear y activar de inmediato
self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then((cache) => cache.addAll(STATIC_FILES))
            .then(() => self.skipWaiting())
    );
});

// Activación: borrar cachés viejos y tomar control
self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys()
            .then((names) => Promise.all(
                names.map((name) => {
                    if (name !== CACHE_NAME && name !== CACHE_DYNAMIC_NAME) {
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

    // Navegación (HTML): red primero, caché como respaldo
    if (request.mode === 'navigate') {
        event.respondWith(networkFirst(request));
        return;
    }

    // Estáticos: caché primero, red como respaldo
    event.respondWith(cacheFirst(request));
});

async function cacheFirst(request) {
    const cached = await caches.match(request);
    if (cached) return cached;

    try {
        const response = await fetch(request);
        if (response && response.status === 200) {
            const cache = await caches.open(CACHE_DYNAMIC_NAME);
            cache.put(request, response.clone());
        }
        return response;
    } catch (error) {
        if (request.destination === 'document') {
            const cache = await caches.open(CACHE_NAME);
            return (await cache.match(BASE_PATH + '/index.html')) || Response.error();
        }
        return Response.error();
    }
}

async function networkFirst(request) {
    try {
        const response = await fetch(request);
        if (response && response.status === 200) {
            const cache = await caches.open(CACHE_NAME);
            cache.put(request, response.clone());
        }
        return response;
    } catch (error) {
        const cached = await caches.match(request);
        if (cached) return cached;
        const cache = await caches.open(CACHE_NAME);
        return (await cache.match(BASE_PATH + '/index.html')) || Response.error();
    }
}

// Mensajes desde la app
self.addEventListener('message', (event) => {
    if (event.data && event.data.type === 'SKIP_WAITING') {
        self.skipWaiting();
    }
});
