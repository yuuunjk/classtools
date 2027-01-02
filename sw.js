/* 교실 도구 · classtools v1.6.0 (https://yuuunjk.github.io/classtools/)
   · 화면: 안내 문구 삭제 · ⏻ 화면 끄기 → 왼쪽 독 맨 아래(폰은 하단 탭바 맨 오른쪽)
   · 하교 화면 개편(인사 문구·하교 방법별 카드·준비물 체크) + 설정 → 🎒 하교 (요일별 하교 방법·학생 명단·태그)
   · 점심 화면 개편(시계 + 제목 표시 타이머 · NEIS 급식 메뉴 · 공지사항) + 설정 → 🍱 급식 (NEIS 학교 검색·키)
   · 🏃 우당탕탕 달리기 — 사용자가 새로 짠 게임(race/index.html + art/)을 앱 안에 내장, 현재 필터 명단 자동 주입
     · r1(내부 캐시만 classtools-v1.6.0-r1): 우당탕탕 달리기 최종 zip 교체 — 트랙 라벨은 번호만, 실시간 순위 명단은 번호+이름. 화면 버전은 v1.6.0 그대로
     · r2(내부 캐시만 classtools-v1.6.0-r2): 모둠 룰렛 막판 감속·뽑힌 모둠 제외·🎉 5모둠! 결과 · 동물 달리기/자동차 레이싱 mp3 BGM(assets/audio/*.mp3, 런타임 캐시)·레이싱 엔진음 · 정글 드롭 좌우 밸런스·등수 팝업 빵빠레 1회 · 청소/종료 오버레이 문구 정리 · ⏸️/▶️ 화면 끄기 버튼 · 우당탕탕 달리기 zip 재교체(진행 바 제거·자연스러운 결승 마무리)
     · r3(내부 캐시만 classtools-v1.6.0-r3): 결과 발표 빵빠레를 사용자가 준 mp3(assets/audio/race-fanfare.mp3, 런타임 캐시) 하나로 통일(이름 카드·모둠 룰렛·정글 드롭·동물 달리기·자동차 레이싱·우당탕탕 달리기 · 실패 시에만 합성음 폴백) · 우당탕탕 달리기 뒤처짐 완화(응원·슬립스트림 점진 보정, 50m 1등→꼴찌 간격 8.5초→4.8초) · 피니시 라인 근처 랜덤 아이템 1~2개(0.86~0.96, reusable) · 결과 팝업 재구성(1~3위 단상 번호+이름 + 4위~ 전체 순위 + 📷 이미지 저장 → 우당탕탕달리기_결과_YYYY-MM-DD.png)
     · r4(내부 캐시만 classtools-v1.6.0-r4): 탭·메뉴·분류 이동(필터·개인↔모둠·하위 게임 포함) 시 진행 중 경기·뽑기·오디오 즉시 중지+리셋 · 레이싱 엔진음 mp3(assets/audio/race-engine-start.mp3, 3·2·1→출발! 에 맞춘 4초 카운트) · 정글 드롭 zip 교체(좌·중·우 세 갈래 코스 + 디자인 리뉴얼 css/drop-design.css · BGM mp3 assets/audio/jungle-bgm.mp3) · 결과 발표 빵빠레 새 mp3로 교체
     · r5(내부 캐시만 classtools-v1.6.0-r5): 정글 드롭 정글 핀볼 구간에 빨간 버섯 범퍼 1개 추가(버섯 범퍼 2줄 사이 정중앙 430·4857, 좌우 대칭 유지) · 우당탕탕 달리기 결과 팝업 하단 버튼 3개(다시 달리기·이미지 저장·닫기)를 위 3열 순위표와 같은 너비·간격·좌우 모서리로 3등분 정렬
     · r6(내부 캐시만 classtools-v1.6.0-r6): 화면 끄기 블랙아웃을 순수 검은 화면 + 좌하단 `화면 켜기` 버튼(파워 아이콘·어두운 반투명·얇은 회색 테두리) 하나만 남김(검은 영역 탭으로는 안 켜지고 버튼 클릭·Esc·Space·Enter 로 복귀, z-index 500) · 점심 타이머 입력 `분 : 초` 글자 라벨 제거 · 점심 칩 버튼 이모지(🍽️·🧹)만 + 타이머 제목은 한글만(밥 먹는 시간·정리 시간) · 설정 → 🎒 하교 에 하교 인사 문구 입력칸(기본 `오늘도 수고했어요!` · 비우면 화면에서 숨김 · 바로 저장·반영)
   · ↻ 끌어내려 새로고침 (모바일·태블릿 PWA)
   앱 껍데기(HTML·CSS·JS·폰트·캐릭터 스프라이트·아이콘·race/index.html)는 캐시하고, 화면(navigation)은 네트워크를 먼저 본다.
   race/art/* (PNG 7장 + mp3, 약 16MB)와 assets/audio/*.mp3 (동물 달리기·자동차 레이싱 BGM · 레이싱 엔진음 · 정글 드롭 BGM · 결과 발표 빵빠레 race-fanfare.mp3, 약 2.2MB)는 install 때 미리 받지 않고 —
  처음 열 때 받아 런타임 캐시(cache-first)에 둔다. (mp3 는 <audio> 가 Range 요청을 보내므로 통째로 받아 캐시에 저장한다)

   버전 안전장치 (v1.4.0-r1 부터 유지):
   - JS·CSS 경로를 js/v160/ · css/style-v160.css 로 옮겼다. 예전 서비스워커는 ignoreSearch 캐시 매칭을 써서
     같은 경로의 옛 JS를 새 HTML에 물려줄 수 있으므로, 경로 자체를 바꿔 구 캐시 혼합을 원천 차단한다.
   - activate 때 새 버전을 모든 창에 알리고(ct-sw-activated), index.html 안전장치가 버전이 다르면 한 번 새로고침한다.
   - 같은 출처 정적 파일은 쿼리까지 정확히 맞는 캐시만 사용(오프라인일 때만 쿼리 무시 재조회). */
const CACHE = 'classtools-v1.6.0-r6';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './css/style-v160.css?v=1.6.0',
  './css/drop-design.css?v=1.6.0',
  './js/v160/util.js?v=1.6.0',
  './js/v160/audio.js?v=1.6.0',
  './js/v160/prewarn.js?v=1.6.0',
  './js/v160/donealert.js?v=1.6.0',
  './js/v160/sprites.js?v=1.6.0',
  './js/v160/timer.js?v=1.6.0',
  './js/v160/checklist.js?v=1.6.0',
  './js/v160/memo.js?v=1.6.0',
  './js/v160/notice.js?v=1.6.0',
  './js/v160/drop-engine.js?v=1.6.0',
  './js/v160/drop-game.js?v=1.6.0',
  './js/v160/picker.js?v=1.6.0',
  './js/v160/clean.js?v=1.6.0',
  './js/v160/meals.js?v=1.6.0',
  './js/v160/dismiss.js?v=1.6.0',
  './js/v160/lunch.js?v=1.6.0',
  './js/v160/settings.js?v=1.6.0',
  './js/v160/screen.js?v=1.6.0',
  './js/v160/pullrefresh.js?v=1.6.0',
  './js/v160/app.js?v=1.6.0',
  './race/index.html',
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
  // v1.4.0-r1~ 유지: 새 버전 쿼리(?v=1.6.0)와 다른 옛 항목은 절대 쓰지 않는다.
  //            네트워크도 실패한 오프라인일 때만 같은 캐시 안에서 쿼리를 무시하고 찾아 본다.
  // race/art/* 처럼 무거운 자산도 이 경로로 처음 한 번만 받아 캐시에 남는다(그 뒤엔 cache-first).
  const isAudio = /\.mp3$/i.test(url.pathname);
  e.respondWith(
    caches.match(req).then((hit) => {
      if (hit) return hit;
      /* mp3 는 <audio> 가 Range(bytes=…) 요청을 보내 206 으로 오므로, 처음 한 번은 통째(200)로 받아 캐시에 남긴다 */
      const net = (isAudio && req.headers.has('range')) ? fetch(req.url) : fetch(req);
      return net.then((res) => {
        if (res && res.status === 200 && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
        }
        return res;
      }).catch(() => caches.match(req, { ignoreSearch: true }));
    })
  );
});
