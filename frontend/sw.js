// Service Worker para PWA
const CACHE_NAME = 'banner-shoutout-v1';
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/display.html',
  '/admin.html',
  '/css/styles.css',
  '/css/admin.css',
  '/js/sender.js',
  '/js/receiver.js',
  '/js/admin.js',
  '/icons/icon-192x192.png',
  '/icons/icon-512x512.png'
];

// Instalación del Service Worker
self.addEventListener('install', (event) => {
  console.log('Service Worker: Instalando...');
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        console.log('Service Worker: Cacheando archivos estáticos');
        return cache.addAll(STATIC_ASSETS);
      })
      .catch((err) => {
        console.error('Service Worker: Error al cachear archivos', err);
      })
  );
  self.skipWaiting();
});

// Activación del Service Worker
self.addEventListener('activate', (event) => {
  console.log('Service Worker: Activando...');
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_NAME) {
            console.log('Service Worker: Eliminando cache antiguo', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
  return self.clients.claim();
});

// Estrategia de cache: Cache First para assets estáticos
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // No cachear WebSocket ni Socket.io
  if (url.pathname.includes('/socket.io/')) {
    return;
  }

  // No cachear API endpoints (necesitan datos frescos)
  if (url.pathname.startsWith('/api/')) {
    return;
  }

  // Cache First para assets estáticos
  event.respondWith(
    caches.match(request)
      .then((cachedResponse) => {
        if (cachedResponse) {
          return cachedResponse;
        }
        return fetch(request)
          .then((response) => {
            // Solo cachear respuestas exitosas
            if (!response || response.status !== 200 || response.type !== 'basic') {
              return response;
            }
            const responseToCache = response.clone();
            caches.open(CACHE_NAME)
              .then((cache) => {
                cache.put(request, responseToCache);
              });
            return response;
          })
          .catch(() => {
            // Si falla la red y no hay cache, devolver página offline básica
            if (request.destination === 'document') {
              return caches.match('/index.html');
            }
          });
      })
  );
});

