/* ═══ ↻ 끌어내려 새로고침 (Pull-to-Refresh) — 모바일·태블릿 PWA (v1.6.0) ═══
   · 화면 맨 위에서 손가락을 아래로 끌어내리면 위쪽에 작은 원형 ↻ 인디케이터가 따라 내려온다.
   · 76px(손가락 이동 약 88px) 이상 당겨 놓으면 sw.js 업데이트(reg.update)를 확인한 뒤 location.reload().
   · 오작동 방지 — 아래에서 시작한 터치는 아예 무시한다:
       input·textarea·select·contenteditable(안내·알림장·화면 문구 편집) · 캔버스(정글 드롭 등) · 파이 타이머 원판(svg)
       · 우당탕탕 달리기 iframe · 모달(설정·확인창) · 화면 끄기 블랙아웃 · 시간 종료 오버레이
       · 안에 내용이 넘쳐 스크롤되는 목록·상자(내부 스크롤) · 페이지가 맨 위(scrollTop 0)가 아닐 때
   · 일반 스크롤·탭·드래그에는 관여하지 않는다 — 당기기가 시작된 뒤에만 기본 동작을 잠근다. */
(function () {
  const CT = window.CT;
  const THRESHOLD = 76;        // 이만큼(저항 반영) 당기면 새로고침
  const MAX_PULL = 132;        // 인디케이터가 내려오는 최대 거리
  const SLOP = 8;              // 손가락이 이만큼 내려와야 당기기 시작
  const RESIST = 0.86;         // 손가락 이동 → 인디케이터 이동 비율
  const BLOCK_SEL = [
    'input', 'textarea', 'select', 'option',
    '[contenteditable=""]', '[contenteditable="true"]', '[contenteditable="plaintext-only"]',
    'iframe', 'canvas', '.pie-svg', '#tmPieSvg',
    '#pkUdangArena', '.pk-arena-drop', '#drCanvas',
    '#modalRoot .modal-back', '.confirm-box', '.scr-black', '#scrBlack', '.tdone'
  ].join(', ');

  const st = { eligible: false, pulling: false, startX: 0, startY: 0, dist: 0, ready: false, busy: false, id: null };
  let el = null, circle = null, ico = null, lbl = null;

  function ensure() {
    if (el) return;
    el = document.createElement('div');
    el.className = 'ptr';
    el.id = 'ptr';
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML = '<div class="ptr-circle"><span class="ptr-ico">↻</span></div><div class="ptr-lbl">당겨서 새로고침</div>';
    document.body.appendChild(el);
    circle = el.querySelector('.ptr-circle'); ico = el.querySelector('.ptr-ico'); lbl = el.querySelector('.ptr-lbl');
  }

  function pageAtTop() {
    try {
      const se = document.scrollingElement || document.documentElement;
      if (se && se.scrollTop > 0) return false;
      if (document.body && document.body.scrollTop > 0) return false;
    } catch (e) {}
    return true;
  }
  /* 안에 내용이 넘쳐 스크롤되는 상자(목록·모달 내부·편집 영역) 안에서 시작했는지 */
  function inScrollBox(target) {
    let p = target && target.nodeType === 1 ? target : (target && target.parentElement);
    while (p && p !== document.body && p !== document.documentElement) {
      try {
        const cs = getComputedStyle(p);
        const oy = cs.overflowY;
        if ((oy === 'auto' || oy === 'scroll' || oy === 'overlay') && p.scrollHeight > p.clientHeight + 2) return true;
      } catch (e) {}
      p = p.parentElement;
    }
    return false;
  }
  function modalOpen() {
    const root = document.getElementById('modalRoot');
    return !!(root && root.classList.contains('open'));
  }
  function eligibleTarget(target) {
    if (st.busy) return false;
    if (document.body.classList.contains('scr-off')) return false;   // 화면 끄기 블랙아웃
    if (/(^|\s)focus-(timer|clean|notice|memo)(\s|$)/.test(document.body.className)) return false;   // 전체 화면 집중 모드
    if (modalOpen()) return false;                                     // 설정·확인 모달
    if (!pageAtTop()) return false;                                    // 페이지가 맨 위일 때만
    const elT = target && target.nodeType === 1 ? target : (target && target.parentElement);
    if (!elT || !elT.closest) return false;
    if (elT.closest(BLOCK_SEL)) return false;                          // 편집칸·캔버스·iframe·파이 원판 등
    if (inScrollBox(elT)) return false;                                // 내부 스크롤 목록·상자
    return true;
  }

  function pointOf(e) {
    const t = (e.touches && e.touches[0]) || (e.changedTouches && e.changedTouches[0]);
    return t ? { x: t.clientX, y: t.clientY } : null;
  }

  function showIndicator(d, dragging) {
    if (!el) return;
    const y = Math.round(-66 + d * 0.95);
    el.classList.add('show');
    el.classList.toggle('dragging', !!dragging);
    el.classList.toggle('ready', d >= THRESHOLD);
    el.classList.remove('busy');
    el.style.transform = `translate(-50%, ${y}px)`;
    el.style.opacity = d <= 0 ? '0' : String(Math.min(1, d / 28));
    if (ico) ico.style.transform = `rotate(${Math.round(d * 3.4)}deg)`;
    if (lbl) lbl.textContent = d >= THRESHOLD ? '놓으면 새로고침' : '당겨서 새로고침';
  }
  function hideIndicator() {
    if (!el) return;
    el.classList.remove('show', 'dragging', 'ready', 'busy');
    el.style.transform = '';
    el.style.opacity = '';
    if (ico) ico.style.transform = '';
  }
  function springBack() {
    if (!el) return;
    el.classList.remove('dragging', 'ready');
    el.classList.add('show');
    el.style.transform = 'translate(-50%, -66px)';
    el.style.opacity = '0';
    setTimeout(() => { if (!st.pulling && !st.busy) hideIndicator(); }, 230);
  }

  function onStart(e) {
    ensure();
    st.pulling = false; st.ready = false; st.dist = 0; st.eligible = false;
    if (e.touches && e.touches.length !== 1) return;
    const p = pointOf(e); if (!p) return;
    st.eligible = eligibleTarget(e.target);
    if (!st.eligible) return;
    st.startX = p.x; st.startY = p.y; st.id = (e.touches && e.touches[0] && e.touches[0].identifier) || 0;
  }
  function onMove(e) {
    if (!st.eligible || st.busy) return;
    if (e.touches && e.touches.length !== 1) { cancelPull(); return; }
    const p = pointOf(e); if (!p) return;
    const dy = p.y - st.startY, dx = p.x - st.startX;
    if (!st.pulling) {
      if (dy <= 0) { if (dy < -4) st.eligible = false; return; }
      if (dy < SLOP) return;
      if (Math.abs(dx) > Math.abs(dy) * 0.8) { st.eligible = false; return; }   // 가로 동작은 무시
      if (!pageAtTop()) { st.eligible = false; return; }
      st.pulling = true;
    }
    if (dy <= 0) { cancelPull(); return; }
    if (e.cancelable) e.preventDefault();                 // 당기는 동안만 브라우저 기본 동작 잠금
    st.dist = Math.min(MAX_PULL, dy * RESIST);
    st.ready = st.dist >= THRESHOLD;
    showIndicator(st.dist, true);
    if (navigator.vibrate && st.ready && !st._buzzed) { st._buzzed = true; try { navigator.vibrate(8); } catch (err) {} }
    if (!st.ready) st._buzzed = false;
  }
  function cancelPull() {
    const was = st.pulling;
    st.pulling = false; st.eligible = false; st.ready = false; st.dist = 0; st._buzzed = false;
    if (was) springBack();
  }
  function onEnd(e) {
    if (!st.eligible && !st.pulling) return;
    if (e.type === 'touchcancel') { cancelPull(); return; }
    if (!st.pulling) { st.eligible = false; return; }
    const fire = st.ready && !st.busy;
    st.pulling = false; st.eligible = false; st.ready = false; st._buzzed = false;
    if (fire) startRefresh(); else { st.dist = 0; springBack(); }
  }

  function startRefresh() {
    ensure();
    st.busy = true;
    el.classList.remove('dragging'); el.classList.add('show', 'ready', 'busy');
    el.style.transform = 'translate(-50%, 6px)';
    el.style.opacity = '1';
    if (lbl) lbl.textContent = '새로고침 중…';
    if (ico) ico.style.transform = '';
    const done = () => { try { location.reload(); } catch (e) {} };
    (async () => {
      try {
        if (navigator.serviceWorker && navigator.serviceWorker.getRegistration) {
          const reg = await navigator.serviceWorker.getRegistration();
          if (reg && typeof reg.update === 'function') {
            await Promise.race([reg.update().catch(() => {}), new Promise((r) => setTimeout(r, 1400))]);
          }
        }
      } catch (e) {}
      setTimeout(done, 160);
    })();
  }

  function init() {
    ensure();
    window.addEventListener('touchstart', onStart, { passive: true });
    window.addEventListener('touchmove', onMove, { passive: false });
    window.addEventListener('touchend', onEnd, { passive: true });
    window.addEventListener('touchcancel', onEnd, { passive: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  CT.ptr = {
    THRESHOLD, MAX_PULL,
    eligibleTarget, pageAtTop, inScrollBox,
    get debug() { return st; }
  };
})();
