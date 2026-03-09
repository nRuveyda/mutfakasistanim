const CACHE_NAME = 'akilli-mutfak-v2';
const STATIC_ASSETS = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './manifest.json',
  './icon-192.png',
  './icon-512.png'
];

const EXTERNAL_ASSETS = [
  'https://cdn.tailwindcss.com',
  'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.0.0/css/all.min.css',
  'https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap'
];

// Kurulum (Install) Aşamasında Dosyaları Önbelleğe Alma
self.addEventListener('install', event => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => {
      // Yerel garanti dosyaları tek seferde önbelleğe al
      cache.addAll(STATIC_ASSETS);
      
      // Dış kaynakları ayrı ayrı al ki, biri CORS veya ağ hatası verirse diğerleri bozulmasın. (Android'de bağlantı sıfırlanmasını çözer)
      EXTERNAL_ASSETS.forEach(url => {
        fetch(url, { mode: 'no-cors' })
          .then(response => cache.put(url, response))
          .catch(err => console.log('Dış kaynak önbelleğe alınamadı:', err));
      });
    })
  );
});

// Eski Önbellekleri Temizleme
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => {
      return Promise.all(
        keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key))
      );
    })
  );
  return self.clients.claim();
});

// Fetch (Ağ İstekleri) Aşamasında Çevrimdışı Yönetim
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  
  event.respondWith(
    caches.match(event.request).then(cachedResponse => {
      // 1. Önbellekte varsa doğrudan döndür
      if (cachedResponse) {
        return cachedResponse;
      }
      
      // 2. Yoksa internetten çek
      return fetch(event.request).then(networkResponse => {
        // Geçerli bir yanıt değilse direkt döndür
        if (!networkResponse || networkResponse.status !== 200 || networkResponse.type !== 'basic') {
          return networkResponse;
        }
        
        // Yeni alınan cevabı önbelleğe ekle (Dinamik Önbellekleme)
        const responseToCache = networkResponse.clone();
        caches.open(CACHE_NAME).then(cache => {
          cache.put(event.request, responseToCache);
        });
        
        return networkResponse;
      }).catch(() => {
        // 3. Ağ yoksa ve sayfa isteğiyse ana sayfayı döndür (Çevrimdışı mod ekranı)
        if (event.request.headers.get('accept').includes('text/html')) {
          return caches.match('./index.html');
        }
      });
    })
  );
});
