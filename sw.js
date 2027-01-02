/* 교실 도구 · classtools v1.4.0 (알림장 분홍 별·흰·노·파·빈칸→번호→입력→삭제·글씨 크기 A± 적용 · 청소·1인1역 심플 제목 · 파이 타이머 디지털 숫자 제거 · 디지털 시계 대형화·12/24시간 아래로·큰 날짜 · 체크리스트 중앙 정렬·항목 추가/삭제·모둠 2×2 카드 · 개인 뽑기 이름 카드 · 모둠 뽑기 통합[룰렛·동물 달리기·레이싱])  (https://yuuunjk.github.io/classtools/)
   앱 껍데기(HTML·CSS·JS·폰트·캐릭터 스프라이트·아이콘)는 캐시하고,
   화면(navigation)은 네트워크를 먼저 본다 → 새 버전을 올리면 다음에 열 때 바로 반영된다. */
const CACHE = 'classtools-v1.4.0';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './css/style-v140.css?v=1.4.0',
  './js/v120/util.js?v=1.4.0',
  './js/v120/audio.js?v=1.4.0',
  './js/v120/prewarn.js?v=1.4.0',
  './js/v120/sprites.js?v=1.4.0',
  './js/v120/timer.js?v=1.4.0',
  './js/v120/checklist.js?v=1.4.0',
  './js/v120/board.js?v=1.4.0',
  './js/v120/notice.js?v=1.4.0',
  './js/v120/drop-engine.js?v=1.4.0',
  './js/v120/drop-game.js?v=1.4.0',
  './js/v120/picker.js?v=1.4.0',
  './js/v120/clean.js?v=1.4.0',
  './js/v120/settings.js?v=1.4.0',
  './js/v120/app.js?v=1.4.0',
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
  // v1.4.0: 쿼리(?v=1.4.0)까지 정확히 맞는 항목만 캐시에서 꺼낸다 — 새 버전 쿼리가 붙은 CSS/JS는
  // 구 캐시(쿼리 없는 옛 항목)를 건너뛰고 바로 네트워크에서 받아 새 파일로 무효화된다.
  e.respondWith(
    caches.match(req).then((hit) => {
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
