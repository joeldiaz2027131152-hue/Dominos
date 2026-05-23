// ── VERSIÓN DEL CACHE ────────────────────────────────────────────────────────
// Este timestamp cambia en cada deploy → el navegador siempre recarga el SW
// y elimina el cache anterior automáticamente.
const CACHE_VERSION = '20260522-007';
const CACHE_NAME = `domino-premium-${CACHE_VERSION}`;

const ASSETS = [
    '/',
    '/index.html',
    '/css/styles.css',
    '/js/game.js',
    '/js/sounds.js',
    '/icon-512.png',
    '/manifest.json'
];

// Install — pre-cache todos los assets con la nueva versión
self.addEventListener('install', e => {
    e.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => cache.addAll(ASSETS))
            .then(() => self.skipWaiting()) // Activa el nuevo SW inmediatamente
    );
});

// Activate — elimina TODOS los caches antiguos (versiones previas)
self.addEventListener('activate', e => {
    e.waitUntil(
        caches.keys()
            .then(keys => Promise.all(
                keys
                    .filter(k => k !== CACHE_NAME) // elimina todo lo que no sea la versión actual
                    .map(k => {
                        console.log('[SW] Eliminando cache antiguo:', k);
                        return caches.delete(k);
                    })
            ))
            .then(() => self.clients.claim()) // Toma control de todas las pestañas abiertas
    );
});

// Fetch — Network first, luego cache como fallback
// Así siempre se intenta obtener la versión más reciente de la red
self.addEventListener('fetch', e => {
    // Solo interceptar requests al mismo origen
    if (!e.request.url.startsWith(self.location.origin)) return;

    e.respondWith(
        fetch(e.request)
            .then(networkResponse => {
                // Si la red responde, actualizar el cache con la respuesta fresca
                const clone = networkResponse.clone();
                caches.open(CACHE_NAME).then(cache => cache.put(e.request, clone));
                return networkResponse;
            })
            .catch(() => {
                // Si no hay red, usar el cache como fallback (modo offline)
                return caches.match(e.request);
            })
    );
});
