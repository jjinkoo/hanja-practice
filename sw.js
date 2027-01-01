// 인터넷이 되면 새 파일을 받고, 안 되면 저장해 둔 파일로 연다
const NAME = 'hanja-app-3', FILES = ['./', 'data.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'voice-f2.json',
  'games/index.html', 'games/engine.js', 'games/board.js', 'games/view3d.js', 'games/learn.js', 'games/app.js'], VOICE = 'voice-f2.mp3', VBOX = 'hanja-voice-f2';
self.addEventListener('install', e => e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('hanja-app-') && k !== NAME).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return;
  if (u.pathname.endsWith('/' + VOICE)) { e.respondWith(voice(r)); return; }
  // 화면은 주소 뒤에 붙은 것과 상관없이 한자 첫 화면과 게임, 둘로 나누어 저장한다
  const at = u.pathname.slice(new URL('./', location).pathname.length);
  const key = r.mode !== 'navigate' ? r : /^games\/(index\.html)?$/.test(at) ? 'games/index.html' : /^(index\.html)?$/.test(at) ? './' : r;
  e.respondWith((async () => {
    const c = await caches.open(NAME);
    try {
      const a = await fetch(r.mode === 'navigate' ? r.url : r, { cache: 'no-cache', signal: AbortSignal.timeout(6000) });
      if (a.ok) e.waitUntil(c.put(key, a.clone()));
      return a;
    } catch (x) { return (await c.match(key)) || Response.error(); }
  })());
});
// 목소리 파일: 받아 둔 것이 있으면 필요한 만큼 잘라 준다
async function voice(r) {
  const full = await caches.match(VOICE, { cacheName: VBOX }), m = /bytes=(\d+)-(\d+)/.exec(r.headers.get('range') || '');
  if (!full) return fetch(r);
  if (!m) return full;
  const b = await full.blob(), s = b.slice(+m[1], +m[2] + 1);
  return new Response(s, { status: 206, headers: { 'Content-Type': 'audio/mpeg', 'Content-Range': `bytes ${m[1]}-${+m[1] + s.size - 1}/${b.size}` } });
}
self.addEventListener('message', e => { if (e.data === 'voice') e.waitUntil(caches.open(VBOX).then(async c => { if (!(await c.match(VOICE))) await c.add(VOICE); })); });