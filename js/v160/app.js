/* ═══ 교실 도구 · 앱 시작 · 탭 전환 ═══ */
(function () {
  const CT = window.CT;
  const $ = CT.$;
  const $$ = CT.$$;
  const TABS = ['timer', 'clock', 'check', 'memo', 'notice', 'pick', 'clean', 'screen'];
  const app = { tab: 'timer' };
  let lastTab = null;

  function show(tab) {
    if (!TABS.includes(tab)) tab = 'timer';
    if (lastTab === 'pick' && tab !== 'pick' && CT.picker && CT.picker.onHide) CT.picker.onHide();
    lastTab = tab;
    app.tab = tab;
    $$('.tab-panel').forEach((p) => p.classList.toggle('on', p.dataset.panel === tab));
    $$('.rail-item, .bn-item').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
    // 각 모듈에 화면 표시 알림
    if (tab === 'timer' && CT.timer) CT.timer.onShow();
    if (tab === 'clock' && CT.timer) CT.timer.onShowClock();
    if (tab !== 'clock' && CT.timer) CT.timer.onHideClock();
    if (tab === 'check' && CT.checklist) CT.checklist.onShow();
    if (tab === 'memo' && CT.memo) CT.memo.onShow();
    if (tab === 'notice' && CT.notice) CT.notice.onShow();
    if (tab === 'pick' && CT.picker) CT.picker.onShow();
    if (tab === 'clean' && CT.clean) CT.clean.onShow();
    if (tab === 'screen' && CT.screen) CT.screen.onShow();
    if (tab !== 'screen' && CT.screen) CT.screen.onHide();
    try { history.replaceState(null, '', '#' + tab); } catch (e) {}
  }
  app.show = show;
  app.relayout = function () {
    if (app.tab === 'pick' && CT.picker) CT.picker.onShow();
    if (app.tab === 'memo' && CT.memo) CT.memo.onShow();
    if (app.tab === 'screen' && CT.screen) CT.screen.onShow();
  };
  app.setClass = function () { /* 앱 안에는 학급 이름·제목을 보여 주지 않는다 */ };

  function tickDate() {
    $('#datePillTxt').textContent = CT.fmtHeaderDate(new Date());
  }

  function init() {
    CT.timer.init();
    CT.checklist.init();
    if (CT.memo) CT.memo.init();
    CT.notice.init();
    CT.picker.init();
    CT.clean.init();
    if (CT.meals) CT.meals.init();
    if (CT.dismiss) CT.dismiss.init();
    if (CT.lunch) CT.lunch.init();
    if (CT.screen) CT.screen.init();
    if (CT.doneAlert) CT.doneAlert.init();

    // 헤더(날짜 칩만 조용히)
    tickDate();
    setInterval(tickDate, 60000);
    $('#datePill').addEventListener('click', () => {
      if (CT.notice) CT.notice.setDate(CT.todayKey());
      show('notice');
    });
    /* ⚙️ 설정 — 왼쪽 독·하단 탭바에서 다른 메뉴 버튼과 같은 모양·크기 (탭 이동 버튼이 아니라 설정 창을 연다) */
    ['#btnSettings', '#bnSettings'].forEach((sel) => {
      const b = $(sel); if (b) b.addEventListener('click', () => { CT.audio.unlock(); CT.audio.tick(); CT.settings.open(false); });
    });

    // 탭 이동 (data-tab 이 있는 메뉴 버튼만 — 설정 버튼은 제외)
    $$('.rail-item, .bn-item').forEach((b) => b.addEventListener('click', () => {
      if (!b.dataset.tab) return;
      CT.audio.unlock(); CT.audio.tick(); show(b.dataset.tab);
    }));

    // 소리 버튼 동기화
    CT.audio.onChange(() => CT.syncSoundButtons());
    CT.syncSoundButtons();

    // 서비스워커 (오프라인·홈 화면 추가/앱 설치 지원)
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js').catch(() => {});
      });
    }

    // 앱을 새로 열면(홈 화면 아이콘·새 탭) 기본 홈은 타이머. 같은 창에서 새로고침하면 보던 화면 유지
    const h = (location.hash || '').replace('#', '');
    show(TABS.includes(h) ? h : 'timer');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  CT.app = app;
})();
