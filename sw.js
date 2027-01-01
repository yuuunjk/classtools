/* 교실 도구 · classtools v1.0.1  (https://yuuunjk.github.io/classtools/)
   앱 껍데기(HTML·CSS·JS·폰트·트랙 배경·캐릭터 스프라이트·아이콘)는 캐시하고,
   화면(navigation)은 네트워크를 먼저 본다 → 새 버전을 올리면 다음에 열 때 바로 반영된다. */
const CACHE = 'classtools-v1.0.1';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './css/style-v101.css',
  './js/v101/util.js',
  './js/v101/audio.js',
  './js/v101/sprites.js',
  './js/v101/timer.js',
  './js/v101/checklist.js',
  './js/v101/board.js',
  './js/v101/notice.js',
  './js/v101/picker.js',
  './js/v101/clean.js',
  './js/v101/settings.js',
  './js/v101/app.js',
  './fonts/MapoHanareum.woff2',
  './assets/track-stadium.jpg',
  './assets/track-circuit.jpg',
  './assets/racers/turtle.png',
  './assets/racers/rabbit.png',
  './assets/racers/fox.png',
  './assets/racers/dog.png',
  './assets/racers/cat.png',
  './assets/racers/penguin.png',
  './assets/racers/sports.png',
  './assets/racers/f1.png',
  './assets/racers/taxi.png',
  './assets/racers/jeep.png',
  './assets/racers/rocket.png',
  './assets/racers/mini.png',
  './icons/icon-192.png?v=101',
  './icons/icon-512.png?v=101',
  './icons/icon-512-maskable.png?v=101',
  './icons/apple-touch-icon.png?v=101'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => Promise.all(ASSETS.map((u) => c.add(new Request(u, { cache: 'reload' })).catch(() => null))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req, { cache: 'no-store' })
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put('./index.html', copy)).catch(() => {});
          return res;
        })
        .catch(() => caches.match('./index.html').then((r) => r || caches.match('./')))
    );
    return;
  }

  // 같은 출처 정적 파일: 캐시 먼저, 없으면 네트워크 → 받으면 캐시에 저장
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => {
      if (hit) return hit;
      return fetch(req).then((res) => {
        if (res && res.status === 200 && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
        }
        return res;
      });
    })
  );
});
