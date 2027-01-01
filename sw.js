// 인터넷이 되면 새 파일을 받고, 안 되면 저장해 둔 파일로 연다
const NAME = 'hanja-app-1', FILES = ['./', 'data.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('hanja-app-') && k !== NAME).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return;
  const key = r.mode === 'navigate' ? './' : r;
  e.respondWith((async () => {
    const c = await caches.open(NAME);
    try {
      const a = await fetch(r.mode === 'navigate' ? r.url : r, { cache: 'no-cache', signal: AbortSignal.timeout(6000) });
      if (a.ok) e.waitUntil(c.put(key, a.clone()));
      return a;
    } catch (x) { return (await c.match(key)) || Response.error(); }
  })());
});