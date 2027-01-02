/* 교실 도구 · classtools v1.3.0 r1 (정글 드롭 1~5등 선두 그룹 카메라·동적 줌 · 우당탕탕 달리기 iframe 연동 · 좌측 독 간격 · 알림장 글자 크기·⭐ 강조 · 아날로그 시계 확대 · 스톱워치 활동 제목 · 설정 모둠 수 제거 · 체크리스트 개인/모둠)  (https://yuuunjk.github.io/classtools/)
   앱 껍데기(HTML·CSS·JS·폰트·캐릭터 스프라이트·아이콘)는 캐시하고,
   화면(navigation)은 네트워크를 먼저 본다 → 새 버전을 올리면 다음에 열 때 바로 반영된다. */
const CACHE = 'classtools-v1.3.0-r1';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './css/style-v130.css',
  './js/v120/util.js',
  './js/v120/audio.js',
  './js/v120/prewarn.js',
  './js/v120/sprites.js',
  './js/v120/timer.js',
  './js/v120/checklist.js',
  './js/v120/board.js',
  './js/v120/notice.js',
  './js/v120/drop-engine.js',
  './js/v120/drop-game.js',
  './js/v120/picker.js',
  './js/v120/clean.js',
  './js/v120/settings.js',
  './js/v120/app.js',
  './fonts/MapoHanareum.woff2',
  './assets/drop/monkey.png',
  './assets/drop/raccoon.png',
  './assets/drop/angry_monkey.png',
  './assets/racers_front/turtle.png',
  './assets/racers_front/rabbit.png',
  './assets/racers_front/fox.png',
  './assets/racers_front/dog.png',
  './assets/racers_front/cat.png',
  './assets/racers_front/penguin.png',
  './assets/racers_front/lion.png',
  './assets/racers_front/panda.png',
  './assets/racers_front/sports.png',
  './assets/racers_front/f1.png',
  './assets/racers_front/taxi.png',
  './assets/racers_front/jeep.png',
  './assets/racers_front/rocket.png',
  './assets/racers_front/mini.png',
  './assets/racers_front/police.png',
  './assets/racers_front/fire.png',
  './assets/track/track_clay_tile.jpg',
  './assets/track/track_asphalt_tile.jpg',
  './assets/track/side_grass_tile.jpg',
  './assets/track/side_racing_tile.jpg',
  './assets/track/deco_tree.png',
  './assets/track/deco_bush.png',
  './assets/track/deco_flowers.png',
  './assets/track/deco_bunting.png',
  './assets/track/deco_banner.png',
  './assets/track/deco_tire.png',
  './assets/track/deco_cone.png',
  './assets/track/deco_finish.png',
  './icons/icon-192.png?v=120',
  './icons/icon-512.png?v=120',
  './icons/icon-512-maskable.png?v=120',
  './icons/apple-touch-icon.png?v=120'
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
