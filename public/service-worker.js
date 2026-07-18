const CACHE_NAME = 'alawady-smm-v1';
// الملفات الثابتة فقط التي نريد تخزينها لتسريع واجهة التطبيق
const staticAssets = [
  '/',
  '/manifest.json',
  '/images/icon-192x192.png',
  '/images/icon-512x512.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => {
      console.log('✅ تم تخزين ملفات التطبيق بنجاح');
      return cache.addAll(staticAssets);
    })
  );
});

self.addEventListener('fetch', event => {
  // استراتيجية Network First: 
  // نطلب البيانات من السيرفر دائماً لضمان دقة الرصيد والطلبات
  // وإذا انقطع الإنترنت عند العميل، يتم عرض الواجهة المخزنة في الكاش
  event.respondWith(
    fetch(event.request)
      .then(networkResponse => {
        return networkResponse;
      })
      .catch(() => {
        return caches.match(event.request);
      })
  );
});