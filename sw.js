/* 교실 도구 · classtools v1.5.0 (https://yuuunjk.github.io/classtools/)
   새 세로 메뉴 `화면`(타임별 교실 TV 화면·문구 바로 수정·화면 끄기) · `칠판`→`안내`(메모꾹꾹 메모장·부분 글자색) · 모든 타이머 종료 알림 강화(학교 종소리 3연속 + 큰 시각 오버레이) ·
   정글 드롭(귀여운 원숭이 범퍼·진짜 공룡 뼈 화석·물에 빠진 뒤 후루룩 속도·긴박한 정글 타악 BGM) ·
   이름 카드 맨 아래 줄 확대 잘림 수정 · 청소·1인1역 남은 시간/추가 안내/안내 메모 문구 제거·종료 문구 통일 · 알림장 번호↔내용 글자 크기 통일.
   앱 껍데기(HTML·CSS·JS·폰트·캐릭터 스프라이트·아이콘)는 캐시하고, 화면(navigation)은 네트워크를 먼저 본다.

   버전 안전장치 (v1.4.0-r1 부터 유지):
   - JS·CSS 경로를 js/v150/ · css/style-v150.css 로 옮겼다. 예전 서비스워커는 ignoreSearch 캐시 매칭을 써서
     같은 경로의 옛 JS를 새 HTML에 물려줄 수 있으므로, 경로 자체를 바꿔 구 캐시 혼합을 원천 차단한다.
   - activate 때 새 버전을 모든 창에 알리고(ct-sw-activated), index.html 안전장치가 버전이 다르면 한 번 새로고침한다.
   - 같은 출처 정적 파일은 쿼리까지 정확히 맞는 캐시만 사용(오프라인일 때만 쿼리 무시 재조회). */
const CACHE = 'classtools-v1.5.0';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './css/style-v150.css?v=1.5.0',
  './js/v150/util.js?v=1.5.0',
  './js/v150/audio.js?v=1.5.0',
  './js/v150/prewarn.js?v=1.5.0',
  './js/v150/donealert.js?v=1.5.0',
  './js/v150/sprites.js?v=1.5.0',
  './js/v150/timer.js?v=1.5.0',
  './js/v150/checklist.js?v=1.5.0',
  './js/v150/memo.js?v=1.5.0',
  './js/v150/notice.js?v=1.5.0',
  './js/v150/drop-engine.js?v=1.5.0',
  './js/v150/drop-game.js?v=1.5.0',
  './js/v150/picker.js?v=1.5.0',
  './js/v150/clean.js?v=1.5.0',
  './js/v150/settings.js?v=1.5.0',
  './js/v150/screen.js?v=1.5.0',
  './js/v150/app.js?v=1.5.0',
  './fonts/MapoHanareum.woff2',
  './fonts/MemomentKkukKkuk.woff2',
  './assets/drop/monkey.png',
  './assets/drop/raccoon.png',
  './assets/drop/monkey_cute.png',
  './assets/drop/dino_fossil.png',
  './assets/drop/ammonite_fossil.png',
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
  // v1.4.0-r1~r2: 새 버전 쿼리(?v=1.5.0)와 다른 옛 항목은 절대 쓰지 않는다.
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
