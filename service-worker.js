// Service Worker para Compras con Jhon PWA
const CACHE_NAME = 'compras-con-jhon-v1.0.0';
const CACHE_DYNAMIC_NAME = 'compras-con-jhon-dynamic-v1.0.0';

// Base path dinámica: funciona tanto en localhost como en GitHub Pages
// En GitHub Pages self.location.pathname será algo como /nombre-repo/service-worker.js
const BASE_PATH = self.location.pathname.replace('/service-worker.js', '');

// Archivos para cachear (caché estático) — rutas relativas a la base
const STATIC_FILES = [
    BASE_PATH + '/',
    BASE_PATH + '/index.html',
    BASE_PATH + '/css/styles.css',
    BASE_PATH + '/js/app.js',
    BASE_PATH + '/js/cart.js',
    BASE_PATH + '/js/products.js',
    BASE_PATH + '/js/pricing.js',
    BASE_PATH + '/manifest.json',
    BASE_PATH + '/assets/icon-192.png',
    BASE_PATH + '/assets/icon-512.png'
];

// Instalación del Service Worker
self.addEventListener('install', (event) => {
    console.log('[SW] Instalando Service Worker...', event);
    
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then((cache) => {
                console.log('[SW] Pre-cacheando archivos estáticos');
                return cache.addAll(STATIC_FILES);
            })
            .then(() => {
                console.log('[SW] Archivos cacheados correctamente');
                return self.skipWaiting();
            })
            .catch((error) => {
                console.error('[SW] Error al cachear archivos:', error);
            })
    );
});

// Activación del Service Worker
self.addEventListener('activate', (event) => {
    console.log('[SW] Activando Service Worker...', event);
    
    event.waitUntil(
        caches.keys()
            .then((cacheNames) => {
                return Promise.all(
                    cacheNames.map((cacheName) => {
                        if (cacheName !== CACHE_NAME && cacheName !== CACHE_DYNAMIC_NAME) {
                            console.log('[SW] Eliminando caché antiguo:', cacheName);
                            return caches.delete(cacheName);
                        }
                    })
                );
            })
            .then(() => {
                console.log('[SW] Service Worker activado');
                return self.clients.claim();
            })
    );
});

// Interceptar peticiones (Fetch)
self.addEventListener('fetch', (event) => {
    const { request } = event;
    const url = new URL(request.url);

    // Solo cachear peticiones del mismo origen
    if (url.origin !== location.origin) {
        return;
    }

    event.respondWith(
        cacheFirst(request)
    );
});

// Estrategia Cache First (Offline First)
async function cacheFirst(request) {
    try {
        // Intentar obtener del caché primero
        const cachedResponse = await caches.match(request);
        
        if (cachedResponse) {
            console.log('[SW] Sirviendo desde caché:', request.url);
            return cachedResponse;
        }

        // Si no está en caché, hacer petición de red
        console.log('[SW] Petición de red:', request.url);
        const networkResponse = await fetch(request);

        // Guardar en caché dinámico
        if (networkResponse && networkResponse.status === 200) {
            const cache = await caches.open(CACHE_DYNAMIC_NAME);
            cache.put(request, networkResponse.clone());
            console.log('[SW] Guardado en caché dinámico:', request.url);
        }

        return networkResponse;
    } catch (error) {
        console.error('[SW] Error en fetch:', error);
        
        // Si falla todo, devolver página offline (opcional)
        if (request.destination === 'document') {
            const cache = await caches.open(CACHE_NAME);
            return cache.match(BASE_PATH + '/index.html');
        }
    }
}

// Estrategia Network First (para datos dinámicos)
async function networkFirst(request) {
    try {
        const networkResponse = await fetch(request);
        
        if (networkResponse && networkResponse.status === 200) {
            const cache = await caches.open(CACHE_DYNAMIC_NAME);
            cache.put(request, networkResponse.clone());
        }
        
        return networkResponse;
    } catch (error) {
        const cachedResponse = await caches.match(request);
        return cachedResponse || new Response('Sin conexión', {
            status: 503,
            statusText: 'Service Unavailable'
        });
    }
}

// Limpiar caché antiguo
async function cleanupOldCaches() {
    const cacheNames = await caches.keys();
    const cachesToDelete = cacheNames.filter(cacheName => 
        cacheName !== CACHE_NAME && cacheName !== CACHE_DYNAMIC_NAME
    );
    
    await Promise.all(
        cachesToDelete.map(cacheName => caches.delete(cacheName))
    );
}

// Mensajes desde la app
self.addEventListener('message', (event) => {
    if (event.data && event.data.type === 'SKIP_WAITING') {
        self.skipWaiting();
    }
    
    if (event.data && event.data.type === 'CLEAN_CACHE') {
        cleanupOldCaches();
    }
});

// Sincronización en segundo plano (opcional)
self.addEventListener('sync', (event) => {
    console.log('[SW] Sincronizando en segundo plano...', event);
    
    if (event.tag === 'sync-orders') {
        event.waitUntil(syncOrders());
    }
});

async function syncOrders() {
    // Aquí se pueden sincronizar pedidos pendientes
    console.log('[SW] Sincronizando pedidos pendientes...');
}

// Notificaciones Push (opcional)
self.addEventListener('push', (event) => {
    console.log('[SW] Notificación push recibida:', event);
    
    const options = {
        body: event.data ? event.data.text() : 'Nueva notificación',
        icon: BASE_PATH + '/assets/icon-192.png',
        badge: BASE_PATH + '/assets/icon-192.png',
        vibrate: [200, 100, 200],
        tag: 'compras-notification',
        requireInteraction: false
    };

    event.waitUntil(
        self.registration.showNotification('Compras con Jhon', options)
    );
});

// Click en notificación
self.addEventListener('notificationclick', (event) => {
    console.log('[SW] Click en notificación:', event);
    
    event.notification.close();
    
    event.waitUntil(
        clients.openWindow(BASE_PATH + '/')
    );
});

console.log('[SW] Service Worker cargado correctamente');
