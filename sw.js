/* 가계부 서비스워커
   - 앱 페이지(index.html): 저장본을 즉시 보여주고, 뒤에서 새 버전을 받아 둠 (다음 실행에 반영)
   - Supabase 라이브러리: 버전이 고정돼 있어서 한 번 받으면 계속 저장본 사용
   - Supabase API 요청(데이터)은 건드리지 않음 */
const CACHE = 'gb-v1';
const LIB = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.js';
const PAGE = new URL('./', self.registration.scope).href;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all([PAGE, LIB].map(u => c.add(u).catch(() => {})))));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

const keep = res => res && (res.ok || res.type === 'opaque');

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);

  if (u.href === LIB) {
    e.respondWith(caches.match(LIB).then(hit => hit || fetch(r).then(res => {
      if (keep(res)) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(LIB, copy)); }
      return res;
    })));
    return;
  }

  if (r.mode === 'navigate' && u.origin === location.origin && u.href.split(/[?#]/)[0].replace(/index\.html$/, '') === PAGE) {
    const net = fetch(r.url, { cache:'no-cache', credentials:'same-origin' }).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(PAGE, copy)); }
      return res;
    });
    e.waitUntil(net.catch(() => {}));
    e.respondWith(caches.match(PAGE).then(hit => hit || net));
  }
});
