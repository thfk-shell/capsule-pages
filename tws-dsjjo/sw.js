/* 오프라인에서도 열리도록 앱 파일을 캐시해요. 파일을 바꾸면 VERSION 숫자를 올려 주세요. */
const VERSION = 'dl-tws-fcf44d11';
const FILES = [
  './', './index.html', './css/style.css', './manifest.webmanifest',
  './data/group.js', './js/core.js', './js/art.js', './js/card.js', './js/home.js', './js/player.js',
  './js/calendar.js', './js/dex.js', './js/quiz.js', './js/settings.js', './js/bubbles.js', './js/main.js',
  './fonts/Galmuri11.woff2', './fonts/Galmuri11-Bold.woff2', './icons/icon-192.png',
];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  // 먼저 네트워크(최신 데이터), 안 되면 캐시
  e.respondWith(
    fetch(req).then((res) => {
      const copy = res.clone();
      caches.open(VERSION).then((c) => c.put(req, copy));
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then((r) => r || caches.match('./index.html')))
  );
});
