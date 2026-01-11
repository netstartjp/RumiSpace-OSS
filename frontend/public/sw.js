const CACHE_NAME = 'zensky-space-v' + Date.now(); // 毎回新しいキャッシュ名を生成

self.addEventListener('install', function(event) {
  // 新しいService Workerをすぐにアクティブにする
  self.skipWaiting();
});

self.addEventListener('activate', function(event) {
  // 古いキャッシュをすべて削除
  event.waitUntil(
    caches.keys().then(function(cacheNames) {
      return Promise.all(
        cacheNames.map(function(cacheName) {
          if (cacheName !== CACHE_NAME) {
            console.log('[ServiceWorker] Deleting old cache:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    }).then(() => {
      // 制御下のページをすぐにリロードさせるための準備
      return self.clients.claim();
    })
  );
});

self.addEventListener('push', function(event) {
  if (event.data) {
    const data = event.data.json();
    const options = {
      body: data.body,
      icon: '/vite.svg',
      badge: '/vite.svg',
      data: {
        url: data.url
      }
    };

    event.waitUntil(
      self.registration.showNotification(data.title, options)
    );
  }
});

self.addEventListener('notificationclick', function(event) {
  event.notification.close();
  
  if (event.notification.data && event.notification.data.url) {
    event.waitUntil(
      clients.openWindow(event.notification.data.url)
    );
  }
});