/* ═══ 교실 도구 · ⏰ 타이머 종료 알림 — 소음 있는 교실용 큰 시각 오버레이 (v1.5.0) ═══
   디지털 타이머 · 파이 타이머 · 청소·1인1역 타이머가 모두 이 오버레이를 띄운다.
   화면 전체가 뚜렷하게 깜빡이며 ⏰ 시간 종료! 배지가 뜨고, 화면 아무 곳이나 누르거나
   Esc · Enter · Space 로 닫힌다. 소리는 audio.js 의 학교 종소리(3연속)가 함께 울린다. */
(function () {
  const CT = (window.CT = window.CT || {});
  const $ = CT.$ || ((s) => document.querySelector(s));
  let el = null, sub = null, open = false, bound = false, closeCb = null;

  function ensure() {
    if (el) return;
    el = $('#timerDone'); sub = $('#timerDoneSub');
    if (!bound) {
      bound = true;
      if (el) el.addEventListener('pointerdown', (e) => { e.preventDefault(); hide(); });
      document.addEventListener('keydown', (e) => {
        if (!open) return;
        if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
          e.preventDefault(); hide();
        }
      });
    }
  }

  function show(opts) {
    opts = opts || {};
    ensure();
    if (!el) return;
    if (opts.sub && sub) sub.textContent = opts.sub;
    el.hidden = false;
    /* 깜빡임·팝 애니메이션을 처음부터 다시 시작 */
    el.classList.remove('show');
    void el.offsetWidth;
    el.classList.add('show');
    document.body.classList.add('ct-ringing');
    open = true;
    try { el.focus({ preventScroll: true }); } catch (e) {}
  }

  function hide() {
    if (!open) return;
    open = false;
    document.body.classList.remove('ct-ringing');
    if (el) { el.classList.remove('show'); el.hidden = true; }
    const cb = closeCb; closeCb = null;
    if (cb) { try { cb(); } catch (e) {} }
  }

  CT.doneAlert = {
    init() { ensure(); },
    show, hide,
    onClose(fn) { closeCb = fn; },
    get open() { return open; }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ensure);
  else ensure();
})();
