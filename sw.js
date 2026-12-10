/* Yenga Area service worker (used ONLY by the installed PWA).
   Pages/JS/CSS: network-first (always fresh). Images: stale-while-revalidate.
   Videos/audio are left to the browser (range requests). */
const PAGES = 'yau-pages';
const IMAGES = 'yau-images';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  const keep = [PAGES, IMAGES];
  const ks = await caches.keys();
  await Promise.all(ks.filter(k => !keep.includes(k)).map(k => caches.delete(k)));
  await self.clients.claim();
})()));
self.addEventListener('message', e => { if (e.data === 'SKIP_WAITING') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || r.headers.has('range')) return;
  const u = new URL(r.url);
  if (u.origin !== location.origin) return;
  if (/\.(webm|mp4|mp3|apk)$/i.test(u.pathname)) return;
  if (/\.(png|jpe?g|webp|gif|svg|ico)$/i.test(u.pathname)) {
    e.respondWith(caches.open(IMAGES).then(async c => {
      const hit = await c.match(r);
      const net = fetch(r).then(res => { if (res.ok) c.put(r, res.clone()); return res; }).catch(() => hit);
      return hit || net;
    }));
    return;
  }
  e.respondWith(fetch(r, { cache: 'no-store' }).then(res => {
    if (res.ok && !res.redirected) { const cp = res.clone(); caches.open(PAGES).then(c => c.put(r, cp)); }
    return res;
  }).catch(() => caches.match(r)));
});
