import axios from 'axios';

// Get version from Vite define
const APP_VERSION = __APP_VERSION__;

// Set global header
axios.defaults.headers.common['X-App-Version'] = APP_VERSION;

// Request interceptor to attach JWT token
axios.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor
axios.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 409 && error.response.data?.message === 'Client version mismatch') {
      if (!window.isReloading) {
        window.isReloading = true;

        const performUpdate = async () => {
          try {
            // 1. Clear CacheStorage
            if ('caches' in window) {
              const cacheKeys = await caches.keys();
              await Promise.all(cacheKeys.map(key => caches.delete(key)));
            }

            // 2. Unregister and immediately re-register Service Worker to ensure push safety
            if ('serviceWorker' in navigator) {
              const registrations = await navigator.serviceWorker.getRegistrations();
              for (const registration of registrations) {
                await registration.unregister();
              }
              // Immediately re-register to ensure the new version is fetched and push is preserved
              await navigator.serviceWorker.register('/sw.js');
            }
          } catch (e) {
            console.error('Update cleanup failed:', e);
          }

          // Hard reload the page
          window.location.reload();
        };

        performUpdate();
      }
    }
    return Promise.reject(error);
  }
);

export default axios;
