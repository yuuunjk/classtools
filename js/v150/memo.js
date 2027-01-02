/* ═══ ③ 안내 — 메모꾹꾹 메모장 (v1.5.0, 칠판 메뉴를 대신하는 리치 텍스트 안내판) ═══
   · 넓고 깔끔한 contenteditable 메모장 — 글꼴은 메모꾹꾹(메모먼트 꾹꾹체, 눈누 CDN → 로컬 번들)
   · A− / Npx / A+ : 본문 전체 글자 크기 조절 (localStorage 저장)
   · 색 칩 : 마우스·터치로 드래그한 단어·문장만 <span style="color:…"> 로 부분 색 변경
            (버튼 mousedown preventDefault 로 선택 영역 보존 · 선택 없이 누르면 앞으로 칠 글자색)
   · 🎨 색 초기화 · 🧹 지우기 · ⛶ 전체 화면 · 내용 자동 저장(ct_memo_v1) */
(function () {
  const CT = window.CT;
  const $ = CT.$;
  const STORE = 'ct_memo_v1';
  const FONT_SIZES = [16, 20, 24, 28, 32, 36, 40, 44, 52, 60, 72, 88];
  const COLORS = ['#3B2A1A', '#D9412E', '#2B6FD4', '#2E9B56', '#E8890C', '#8B4FD6'];
  function defaultSize() {
    const w = window.innerWidth || 1368;
    return w <= 700 ? 24 : (w <= 1039 ? 32 : 36);
  }
  function snapSize(px) {
    let best = FONT_SIZES[0], bd = 1e9;
    FONT_SIZES.forEach((v) => { const d = Math.abs(v - px); if (d < bd) { bd = d; best = v; } });
    return best;
  }

  const S = { size: defaultSize(), color: COLORS[0], fontOk: false };
  let els = {};
  let savedRange = null;

  const saveSoon = CT.debounce(save, 220);
  function save() {
    if (!els.sheet) return;
    CT.store.set(STORE, { html: els.sheet.innerHTML, size: S.size });
  }
  function load() {
    const v = CT.store.get(STORE, null);
    if (v && typeof v === 'object') {
      if (Number.isFinite(Number(v.size))) S.size = snapSize(CT.clamp(Number(v.size), FONT_SIZES[0], FONT_SIZES[FONT_SIZES.length - 1]));
      if (typeof v.html === 'string') els.sheet.innerHTML = v.html;
    }
  }

  function applySize() {
    els.sheet.style.fontSize = S.size + 'px';
    if (els.sizeVal) els.sizeVal.textContent = S.size + 'px';
  }
  function syncColorUI() {
    if (!els.colors) return;
    els.colors.querySelectorAll('[data-mcolor]').forEach((b) => {
      const on = b.dataset.mcolor.toLowerCase() === String(S.color).toLowerCase();
      b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }
  function saveRange() {
    const sel = window.getSelection();
    if (!sel || !sel.rangeCount) return;
    const r = sel.getRangeAt(0);
    if (r && els.sheet && (r.startContainer === els.sheet || els.sheet.contains(r.startContainer))) {
      savedRange = r.cloneRange();
    }
  }
  function clearRange() { savedRange = null; }

  /* ── 선택 영역(단어·문장)만 색을 바꾼다 — 선택 영역의 글자 노드를 조각내어 span 으로 감싼다 ── */
  function wrapRangeColor(range, color) {
    const root = els.sheet;
    if (!root || !range) return false;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    const nodes = [];
    let n;
    while ((n = walker.nextNode())) {
      if (!n.nodeValue || !n.nodeValue.length) continue;
      if (range.intersectsNode(n)) nodes.push(n);
    }
    if (!nodes.length) return false;
    const spans = [];
    nodes.forEach((tn) => {
      const len = tn.nodeValue.length;
      let s = 0, e = len;
      if (tn === range.startContainer) s = CT.clamp(range.startOffset, 0, len);
      if (tn === range.endContainer) e = CT.clamp(range.endOffset, 0, len);
      if (e <= s) return;
      if (e < len) tn.splitText(e);
      let target = tn;
      if (s > 0) target = tn.splitText(s);
      const parent = target.parentElement;
      if (parent && parent !== root && parent.dataset && parent.dataset.mc === color) { spans.push(parent); return; }
      const sp = document.createElement('span');
      sp.style.color = color; sp.dataset.mc = color;
      parent.insertBefore(sp, target);
      sp.appendChild(target);
      spans.push(sp);
    });
    if (!spans.length) return false;
    const sel = window.getSelection();
    const nr = document.createRange();
    try {
      nr.setStartBefore(spans[0]); nr.setEndAfter(spans[spans.length - 1]);
      sel.removeAllRanges(); sel.addRange(nr);
    } catch (e) {}
    saveRange();
    return true;
  }

  /* 색 칩 클릭 — 선택 영역이 있으면 그 부분만, 없으면(커서만 있거나 포커스 밖) 앞으로 칠 글자색 */
  function applyColor(color) {
    color = String(color || '').trim();
    if (!COLORS.some((c) => c.toLowerCase() === color.toLowerCase())) return;
    S.color = color; syncColorUI();
    const sel = window.getSelection();
    let range = null;
    if (sel && sel.rangeCount) {
      const r = sel.getRangeAt(0);
      if (r && (r.startContainer === els.sheet || els.sheet.contains(r.startContainer))) range = r;
    }
    if (!range && savedRange && els.sheet.contains(savedRange.startContainer)) {
      try { sel.removeAllRanges(); sel.addRange(savedRange.cloneRange()); range = sel.getRangeAt(0); } catch (e) {}
    }
    if (!range) {
      /* 포커스 밖에서 클릭한 경우 — 커서를 메모 끝에 놓고 앞으로 칠 글자색을 바꾼다 */
      els.sheet.focus({ preventScroll: true });
      const r2 = document.createRange(); r2.selectNodeContents(els.sheet); r2.collapse(false);
      const s2 = window.getSelection(); s2.removeAllRanges(); s2.addRange(r2);
      range = s2.getRangeAt(0);
    }
    if (range.collapsed) {
      /* 선택 없음 — 지금 커서 자리에서 앞으로 입력할 글자가 이 색이 되도록 */
      try { document.execCommand('styleWithCSS', false, true); document.execCommand('foreColor', false, color); } catch (e) {}
      saveRange();
      return;
    }
    const ok = wrapRangeColor(range, color);
    if (ok) { save(); CT.audio.tick(); }
  }

  function resetColors() {
    const list = Array.from(els.sheet.querySelectorAll('span[data-mc], font[color]'));
    list.forEach((el) => {
      if (el.tagName === 'FONT') { el.removeAttribute('color'); return; }
      const parent = el.parentNode; if (!parent) return;
      while (el.firstChild) parent.insertBefore(el.firstChild, el);
      parent.removeChild(el);
    });
    els.sheet.querySelectorAll('[style]').forEach((el) => {
      el.style.removeProperty('color');
      if (!el.getAttribute('style')) el.removeAttribute('style');
    });
    /* 색만 뺀 껍데기 span 은 글자만 남기고 펼쳐 정리 */
    Array.from(els.sheet.querySelectorAll('span')).forEach((el) => {
      if (el.attributes.length === 0) {
        const parent = el.parentNode; if (!parent) return;
        while (el.firstChild) parent.insertBefore(el.firstChild, el);
        parent.removeChild(el);
      }
    });
    save();
    CT.toast('🎨 글자색을 모두 기본(검정)으로 되돌렸어요');
    CT.audio.pop();
    clearRange();
  }

  async function clearAll() {
    if (!els.sheet.textContent.trim() && !els.sheet.querySelector('div,br')) return;
    const ok = await CT.confirm('안내 내용을 모두 지울까요?', '메모에 쓴 내용이 모두 사라져요.', '지우기', true);
    if (!ok) return;
    els.sheet.innerHTML = '';
    save(); clearRange();
    els.sheet.focus();
    CT.audio.pop();
  }

  function toggleFull() {
    const on = document.body.classList.toggle('focus-memo');
    if (els.exit) els.exit.hidden = !on;
    els.full.textContent = on ? '⛶ 나가기' : '⛶ 전체 화면';
    if (on) {
      try { const p = document.documentElement.requestFullscreen && document.documentElement.requestFullscreen(); if (p && p.catch) p.catch(() => {}); } catch (e) {}
    } else {
      try { if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {}); } catch (e) {}
    }
    CT.app && CT.app.relayout && setTimeout(CT.app.relayout, 60);
  }

  function init() {
    els = {
      sheet: $('#mmSheet'), colors: $('#mmColors'), sizeVal: $('#mmFontVal'),
      down: $('#mmFontDown'), up: $('#mmFontUp'), resetColor: $('#mmResetColor'), clear: $('#mmClear'), full: $('#mmFull'), exit: $('#mmExit')
    };
    if (!els.sheet) return;
    load();
    applySize(); syncColorUI();
    saveRange();

    /* 툴바 버튼은 mousedown 에서 기본 동작을 막아 메모의 선택 영역·커서를 그대로 보존한다 */
    const bar = els.sheet.closest('.mm-wrap').querySelector('.mm-bar');
    if (bar) bar.addEventListener('mousedown', (e) => { if (e.target.closest('button')) e.preventDefault(); });

    els.colors.addEventListener('click', (e) => {
      const b = e.target.closest('[data-mcolor]'); if (!b) return;
      applyColor(b.dataset.mcolor);
    });
    els.down.addEventListener('click', () => {
      const i = FONT_SIZES.indexOf(snapSize(S.size));
      S.size = FONT_SIZES[Math.max(0, i - 1)]; applySize(); save(); CT.audio.tick();
    });
    els.up.addEventListener('click', () => {
      const i = FONT_SIZES.indexOf(snapSize(S.size));
      S.size = FONT_SIZES[Math.min(FONT_SIZES.length - 1, i + 1)]; applySize(); save(); CT.audio.tick();
    });
    els.resetColor.addEventListener('click', resetColors);
    els.clear.addEventListener('click', clearAll);
    els.full.addEventListener('click', toggleFull);
    if (els.exit) els.exit.addEventListener('click', toggleFull);

    els.sheet.addEventListener('input', () => { saveSoon(); saveRange(); });
    els.sheet.addEventListener('keyup', saveRange);
    els.sheet.addEventListener('mouseup', saveRange);
    els.sheet.addEventListener('touchend', () => setTimeout(saveRange, 30));
    els.sheet.addEventListener('blur', save);
    document.addEventListener('selectionchange', () => {
      const sel = window.getSelection();
      if (sel && sel.rangeCount) {
        const r = sel.getRangeAt(0);
        if (r.startContainer === els.sheet || els.sheet.contains(r.startContainer)) savedRange = r.cloneRange();
      }
    });
    els.sheet.addEventListener('paste', (e) => {
      e.preventDefault();
      const raw = ((e.clipboardData || window.clipboardData).getData('text/plain') || '').replace(/\r/g, '');
      if (!raw) return;
      try { document.execCommand('insertText', false, raw); } catch (err) {
        const sel = window.getSelection();
        if (sel && sel.rangeCount) { const r = sel.getRangeAt(0); r.deleteContents(); r.insertNode(document.createTextNode(raw)); r.collapse(false); }
      }
      saveSoon();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && document.body.classList.contains('focus-memo')) toggleFull();
    });
    document.addEventListener('fullscreenchange', () => {
      if (!document.fullscreenElement && document.body.classList.contains('focus-memo')) {
        document.body.classList.remove('focus-memo');
        if (els.exit) els.exit.hidden = true;
        els.full.textContent = '⛶ 전체 화면';
      }
    });

    /* 메모꾹꾹 폰트 로드 확인 */
    if (document.fonts && document.fonts.load) {
      try {
        document.fonts.load('400 24px MemoKkukKkuk', '안내 메모꾹꾹').then(() => {
          S.fontOk = document.fonts.check('400 24px MemoKkukKkuk');
        }).catch(() => {});
      } catch (e) {}
    }
  }

  CT.memo = {
    init,
    onShow() { applySize(); syncColorUI(); },
    debug: {
      get size() { return S.size; }, get color() { return S.color; }, get fontOk() { return S.fontOk; },
      get html() { return els.sheet ? els.sheet.innerHTML : ''; }
    }
  };
})();
