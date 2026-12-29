// 朝の通知を出すためだけのもの。記事や部品は端末にためない
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('push', (e) => {
  e.waitUntil(self.registration.showNotification('今日の記事が出ました', { body: '3つの短い話を読めます。', icon: 'icon-192.png', tag: 'daily', lang: 'ja' }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil((async () => {
    const [open] = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (!open) return self.clients.openWindow('./');
    open.postMessage('cover'); // 開いたままなら、表紙へ戻す
    return open.focus();
  })());
});
