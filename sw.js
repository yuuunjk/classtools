/* 교실 도구 · classtools v1.4.0-r2 (r1: 알림장 분홍 별·흰·노·파·빈칸→번호→입력→삭제·글씨 크기 A± 적용 · 청소·1인1역 심플 제목 · 파이 타이머 디지털 숫자 제거 · 디지털 시계 대형화·큰 날짜 · 체크리스트 중앙 정렬·항목 추가/삭제·모둠 2×2 카드 · 개인 뽑기 이름 카드 · 모둠 뽑기 통합[룰렛·동물 달리기·레이싱])  (https://yuuunjk.github.io/classtools/)
   r2: 강아지 스프라이트 다리 5→4개 수정 · 스톱워치 원 제거·숫자 확대·랩기록 전부 보이는 다열 그리드 · 디지털 시계 24시간 토글 제거(항상 오전/오후 12시간) · 카드 뽑기 뒷면 화투 이모지 제거→귀여운 커스텀 카드 뒷면 · 알림장 빈 별(☆) 제거·별↔번호 간격 축소
   앱 껍데기(HTML·CSS·JS·폰트·캐릭터 스프라이트·아이콘)는 캐시하고,
   화면(navigation)은 네트워크를 먼저 본다 → 새 버전을 올리면 다음에 열 때 바로 반영된다.

   v1.4.0-r1 버전 안전장치 (r2에서도 그대로):
   - JS 경로를 js/v140/ 으로 옮겼다. 예전 서비스워커(v1.3.0-r2)는 캐시를 찾을 때 쿼리(?v=...)를
     무시하는 ignoreSearch 매칭을 썼기 때문에, 같은 경로(js/v120/picker.js?v=1.4.0)를 요청하면
     구 캐시의 옛 JS를 새 HTML에 물려줘 앱 초기화가 TypeError로 멈추고 화면이 비었다.
     경로 자체가 다르면 옛 캐시가 절대 매칭되지 않아 새 HTML + 새 JS가 한 번에 올라온다.
   - activate 때 새 버전을 모든 창에 알리고(ct-sw-activated), index.html 의 안전장치가
     버전이 다른 창이면 한 번 새로고침한다.
   - 같은 출처 정적 파일은 쿼리까지 정확히 맞는 캐시만 사용(오프라인일 때만 쿼리 무시 재조회). */
const CACHE = 'classtools-v1.4.0-r2';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './css/style-v140.css?v=1.4.0-r2',
  './js/v140/util.js?v=1.4.0-r2',
  './js/v140/audio.js?v=1.4.0-r2',
  './js/v140/prewarn.js?v=1.4.0-r2',
  './js/v140/sprites.js?v=1.4.0-r2',
  './js/v140/timer.js?v=1.4.0-r2',
  './js/v140/checklist.js?v=1.4.0-r2',
  './js/v140/board.js?v=1.4.0-r2',
  './js/v140/notice.js?v=1.4.0-r2',
  './js/v140/drop-engine.js?v=1.4.0-r2',
  './js/v140/drop-game.js?v=1.4.0-r2',
  './js/v140/picker.js?v=1.4.0-r2',
  './js/v140/clean.js?v=1.4.0-r2',
  './js/v140/settings.js?v=1.4.0-r2',
  './js/v140/app.js?v=1.4.0-r2',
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
      .then(() => self.clients.matchAll({ type: 'window', includeUncontrolled: true }))
      .then((clients) => clients.forEach((c) => {
        try { c.postMessage({ type: 'ct-sw-activated', cache: CACHE }); } catch (err) {}
      }))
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

  // 같은 출처 정적 파일: 쿼리까지 정확히 맞는 캐시 먼저, 없으면 네트워크 → 받으면 캐시에 저장
  // v1.4.0-r1~r2: 새 버전 쿼리(?v=1.4.0-r2)와 다른 옛 항목은 절대 쓰지 않는다.
  //            네트워크도 실패한 오프라인일 때만 같은 캐시 안에서 쿼리를 무시하고 찾아 본다.
  e.respondWith(
    caches.match(req).then((hit) => {
      if (hit) return hit;
      return fetch(req).then((res) => {
        if (res && res.status === 200 && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
        }
        return res;
      }).catch(() => caches.match(req, { ignoreSearch: true }));
    })
  );
});
