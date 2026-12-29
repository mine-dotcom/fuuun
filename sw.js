// 朝の通知を出すためだけのもの。記事や部品は端末にためない
self.addEventListener('install', () => self.skipWaiting());
// その人の分野の、今日の2本目の見出し
async function headline() {
  const choices = await (await (await caches.open('fuun')).match('choices')).json();
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Tokyo' }).format(new Date());
  const { field } = choices.findLast((c) => c.from <= today) ?? choices[0];
  const day = await (await fetch(`data/${today}.json`, { cache: 'no-cache' })).json();
  return day.articles[day.trios[field].near].title;
}
self.addEventListener('push', (e) => {
  e.waitUntil((async () => {
    await (await caches.open('fuun')).put('notified', new Response(String(Date.now()))).catch(() => {}); // 通知のあとに開いたかを、app.js が見る
    // 見出しを取れなくても、待ちすぎずに通知は必ず出す（出さないと iPhone は登録を取り消す）
    const title = await Promise.race([headline().catch(() => null), new Promise((r) => setTimeout(r, 8000))]);
    await self.registration.showNotification('今日の記事が出ました！', { body: title ? `「${title.replaceAll('「', '『').replaceAll('」', '』')}」` : '', icon: 'icon-192.png', tag: 'daily', lang: 'ja' });
  })());
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil((async () => {
    const [open] = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (!open) return self.clients.openWindow('./?from=push');
    open.postMessage('cover'); // 開いたままなら、表紙へ戻す
    return open.focus();
  })());
});
