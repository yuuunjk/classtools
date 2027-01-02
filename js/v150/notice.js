/* ═══ ④ 알림장 — 칠판에 분필로 쓰는 오늘의 알림 (날짜별 저장) ═══ */
(function () {
  const CT = window.CT;
  const $ = CT.$;
  const SCALES = [0.75, 0.85, 1, 1.15, 1.3, 1.5];   // (구 % 설정 호환용)
  const FONT_SIZES = [18, 22, 26, 30, 34, 38, 44, 50, 56, 64, 72, 84];
  const COLORS = ['white', 'yellow', 'blue'];          // v1.4.0: 흰 · 노 · 파 3색만 (별 강조는 분홍)
  function fixColor(c) {
    if (COLORS.includes(c)) return c;
    if (c === 'pink') return 'yellow';                // 예전 분홍 글씨 → 노랑
    if (c === 'mint') return 'blue';                  // 예전 민트 글씨 → 파랑
    return 'white';
  }
  /* 분홍 별 (⭐ 대신 선명한 분홍 별 SVG) */
  const STAR_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.3l2.85 5.8 6.4.93-4.63 4.5 1.1 6.38L12 16.9l-5.72 3.01 1.1-6.38L2.75 9.03l6.4-.93z" fill="#FF6FA8" stroke="#FFD0E3" stroke-width="1.35" stroke-linejoin="round"/></svg>';
  function defaultFontPx() {
    const w = window.innerWidth || 1368;
    return w <= 700 ? 24 : (w <= 1039 ? 34 : 38);
  }
  function snapFont(px) {
    let best = FONT_SIZES[0], bd = 1e9;
    FONT_SIZES.forEach((v) => { const d = Math.abs(v - px); if (d < bd) { bd = d; best = v; } });
    return best;
  }

  const S = {
    dateKey: CT.todayKey(),
    fontPx: defaultFontPx(),
    numbering: true,
    color: 'white',
    active: -1,
    lines: [],
    data: CT.store.get('ct_notice_v1', null) || {}
  };
  let els = {};
  let lastCopy = '';
  (function loadPrefs() {
    const p = CT.store.get('ct_notice_prefs_v1', null);
    if (p) {
      if (Number.isFinite(Number(p.fontPx))) S.fontPx = snapFont(CT.clamp(Number(p.fontPx), 16, 96));
      else if (Number.isInteger(p.scaleIdx)) S.fontPx = snapFont(defaultFontPx() * SCALES[CT.clamp(p.scaleIdx, 0, SCALES.length - 1)]); // 구 % 설정 → px 변환
      if (typeof p.numbering === 'boolean') S.numbering = p.numbering;
      if (p.color) S.color = fixColor(p.color);
    }
  })();
  function savePrefs() { CT.store.set('ct_notice_prefs_v1', { fontPx: S.fontPx, numbering: S.numbering, color: S.color }); }
  const saveDataSoon = CT.debounce(saveData, 250);
  function saveData() {
    S.data[S.dateKey] = { lines: S.lines };
    if (!CT.store.set('ct_notice_v1', S.data)) CT.toast('저장 공간이 부족해 알림장을 저장하지 못했어요');
  }

  function newLine(text, color) { return { text: text || '', color: color || S.color, check: false, star: false }; }
  function loadDate() {
    const d = S.data[S.dateKey];
    S.lines = (d && Array.isArray(d.lines) && d.lines.length)
      ? d.lines.map((l) => ({ text: String(l.text || ''), color: fixColor(l.color), check: !!l.check, star: !!l.star }))
      : [newLine('', S.color)];
    S.active = -1;
  }
  function todayLabel() { return CT.fmtNoticeDate(CT.parseDateKey(S.dateKey)); }

  function renderDate() {
    els.date.textContent = todayLabel();
  }

  function renderLines(focusIdx, caret) {
    els.lines.innerHTML = S.lines.map((l, i) => `
      <div class="nt-line ${S.numbering ? '' : 'no-num'}${l.star ? ' star' : ''}" data-i="${i}" data-color="${l.color}">
        <button class="nt-line-star" type="button" aria-pressed="${l.star ? 'true' : 'false'}" title="중요 항목 별표" aria-label="중요 항목 별표">${l.star ? STAR_SVG : ''}</button>
        <span class="nt-line-num">${i + 1}.</span>
        <div class="nt-text" contenteditable="plaintext-only" spellcheck="false" style="font-size:${S.fontPx}px">${CT.esc(l.text)}</div>
        <button class="nt-line-del" type="button" title="이 줄 지우기" aria-label="이 줄 지우기">✕</button>
      </div>`).join('');
    els.lines.classList.toggle('has-star', S.lines.some((l) => l.star));
    applyFontInline();
    if (focusIdx != null && focusIdx >= 0) {
      const el = els.lines.querySelector(`.nt-line[data-i="${focusIdx}"] .nt-text`);
      if (el) focusText(el, caret);
    }
  }
  /* 글씨 크기(A−/A+)를 어떤 CSS 규칙도 덮어쓰지 못하게 모든 줄·번호·별에 인라인 important 로 직접 지정 */
  function applyFontInline() {
    const px = S.fontPx;
    if (els.panel) els.panel.style.setProperty('--ntfsz', px + 'px', 'important');
    if (!els.lines) return;
    els.lines.querySelectorAll('.nt-line').forEach((ln) => {
      ln.style.setProperty('--ntfsz', px + 'px', 'important');
      const t = ln.querySelector('.nt-text');
      if (t) { t.style.setProperty('font-size', px + 'px', 'important'); t.style.setProperty('line-height', '1.32', 'important'); }
      const num = ln.querySelector('.nt-line-num');
      if (num) { num.style.setProperty('font-size', px + 'px', 'important'); num.style.setProperty('line-height', '1.32', 'important'); }   /* v1.5.0: 번호도 내용과 똑같은 크기(px)로 함께 확대·축소 */
      const st = ln.querySelector('.nt-line-star');
      if (st) {
        st.style.setProperty('font-size', (px * 0.58).toFixed(1) + 'px', 'important');
        st.style.setProperty('width', Math.round(px * 0.84) + 'px', 'important');   // r2: 별 슬롯을 내용 폭에 맞춰 좁게 — 별↔번호 간격 축소
        st.style.setProperty('height', Math.round(px * 1.32) + 'px', 'important');
        st.style.setProperty('min-width', '22px', 'important');
      }
    });
  }
  function focusText(el, caret) {
    el.focus();
    const r = document.createRange();
    const node = el.firstChild;
    if (node && node.nodeType === 3) {
      const pos = caret === 'end' ? node.length : CT.clamp(caret || 0, 0, node.length);
      r.setStart(node, pos); r.collapse(true);
    } else { r.selectNodeContents(el); r.collapse(false); }
    const s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
  }
  function activeEl() { return els.lines.querySelector(`.nt-line[data-i="${S.active}"] .nt-text`); }

  function syncColorUI() {
    els.colors.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.ncolor === S.color));
  }
  function syncScaleUI() {
    els.panel.style.setProperty('--ntfsz', S.fontPx + 'px', 'important');
    els.fontVal.textContent = S.fontPx + 'px';
    applyFontInline();
  }
  function syncNumUI() {
    els.numToggle.textContent = S.numbering ? '1. 번호 ON' : '1. 번호 OFF';
    els.numToggle.classList.toggle('on', S.numbering);
    els.lines.classList.toggle('all-nonum', !S.numbering);
  }

  function setActiveColor(color) {
    S.color = color; savePrefs(); syncColorUI();
    if (S.active >= 0 && S.lines[S.active]) {
      S.lines[S.active].color = color;
      const lineEl = els.lines.querySelector(`.nt-line[data-i="${S.active}"]`);
      if (lineEl) lineEl.dataset.color = color;
      saveDataSoon();
    }
  }

  function handleInput(e) {
    const t = e.target.closest('.nt-text'); if (!t) return;
    const lineEl = t.closest('.nt-line'); const i = Number(lineEl.dataset.i);
    let txt = t.innerText.replace(/\u00a0/g, ' ').replace(/\n+/g, ' ');
    S.lines[i].text = txt;
    saveDataSoon();
  }

  function handleKeydown(e) {
    const t = e.target.closest('.nt-text'); if (!t) return;
    const lineEl = t.closest('.nt-line'); const i = Number(lineEl.dataset.i);
    if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      // 캐럿 위치에서 줄 나누기
      let before = (t.innerText || '').replace(/\u00a0/g, ' ');
      let off = before.length;
      const sel = window.getSelection();
      if (sel && sel.rangeCount && t.contains(sel.anchorNode)) {
        const r = sel.getRangeAt(0).cloneRange();
        r.setStart(t, 0);
        off = r.toString().length;
      }
      const keep = before.slice(0, off), rest = before.slice(off);
      S.lines[i].text = keep.replace(/\n+/g, ' ');
      S.lines.splice(i + 1, 0, newLine(rest.replace(/\n+/g, ' '), S.lines[i].color));
      saveDataSoon();
      renderLines(i + 1, 0);
      CT.audio.tick();
    } else if (e.key === 'Backspace') {
      const txt = (t.innerText || '').replace(/\u00a0/g, '');
      if (!txt && S.lines.length > 1) {
        e.preventDefault();
        S.lines.splice(i, 1); saveDataSoon();
        renderLines(Math.max(0, i - 1), 'end');
      }
    }
  }

  function handlePaste(e) {
    const t = e.target.closest('.nt-text'); if (!t) return;
    e.preventDefault();
    const lineEl = t.closest('.nt-line'); const i = Number(lineEl.dataset.i);
    const raw = ((e.clipboardData || window.clipboardData).getData('text/plain') || '').replace(/\r/g, '');
    if (!raw) return;
    const parts = raw.split('\n');
    if (parts.length === 1) {
      try { document.execCommand('insertText', false, parts[0]); } catch (err) { t.textContent += parts[0]; }
      S.lines[i].text = (t.innerText || '').replace(/\u00a0/g, ' ').replace(/\n+/g, ' '); saveDataSoon();
      return;
    }
    const clean = (s) => S.numbering ? s.replace(/^\s*\d+\s*[\.\)]\s*/, '') : s;
    const cur = (t.innerText || '').replace(/\u00a0/g, ' ');
    let off = cur.length;
    const sel = window.getSelection();
    if (sel && sel.rangeCount && t.contains(sel.anchorNode)) {
      const r = sel.getRangeAt(0).cloneRange(); r.setStart(t, 0); off = r.toString().length;
    }
    const first = cur.slice(0, off) + clean(parts[0]);
    S.lines[i].text = first;
    let ins = i + 1, lastIdx = i;
    parts.slice(1).forEach((p) => { const c = clean(p).trim(); if (c) { S.lines.splice(ins++, 0, newLine(c, S.lines[i].color)); lastIdx = ins - 1; } });
    saveDataSoon();
    renderLines(lastIdx, 'end');
  }

  function bindLines() {
    els.lines.addEventListener('click', (e) => {
      const star = e.target.closest('.nt-line-star');
      if (star) {
        const lineEl = star.closest('.nt-line'); const i = Number(lineEl.dataset.i);
        if (!S.lines[i]) return;
        S.lines[i].star = !S.lines[i].star;
        lineEl.classList.toggle('star', S.lines[i].star);
        star.innerHTML = S.lines[i].star ? STAR_SVG : '';
        star.setAttribute('aria-pressed', S.lines[i].star ? 'true' : 'false');
        els.lines.classList.toggle('has-star', S.lines.some((l) => l.star));
        saveData();
        CT.audio.tick();
        return;
      }
      const del = e.target.closest('.nt-line-del');
      if (del) {
        const lineEl = del.closest('.nt-line'); const i = Number(lineEl.dataset.i);
        if (S.lines.length === 1) { S.lines[0].text = ''; S.lines[0].check = false; S.lines[0].star = false; renderLines(0, 0); }
        else {
          const snap = JSON.parse(JSON.stringify(S.lines));
          S.lines.splice(i, 1);
          renderLines(Math.max(0, i - 1), 'end');
          CT.toast('한 줄을 지웠어요', { actionLabel: '되돌리기', onAction: () => { S.lines = snap; renderLines(); saveDataSoon(); } });
        }
        saveDataSoon();
        return;
      }
      const t = e.target.closest('.nt-text');
      if (t) {
        const lineEl = t.closest('.nt-line');
        S.active = Number(lineEl.dataset.i);
        if (S.lines[S.active] && S.lines[S.active].color !== S.color) { S.color = S.lines[S.active].color; savePrefs(); syncColorUI(); }
      }
    });
    els.lines.addEventListener('focusin', (e) => {
      const t = e.target.closest('.nt-text'); if (!t) return;
      const lineEl = t.closest('.nt-line');
      S.active = Number(lineEl.dataset.i);
      if (S.lines[S.active] && S.lines[S.active].color !== S.color) { S.color = S.lines[S.active].color; savePrefs(); syncColorUI(); }
    });
    els.lines.addEventListener('input', handleInput);
    els.lines.addEventListener('keydown', handleKeydown);
    els.lines.addEventListener('paste', handlePaste);
  }

  function buildCopyText() {
    const out = [todayLabel(), ''];
    S.lines.forEach((l, i) => {
      const txt = (l.text || '').trim();
      if (!txt && !l.check) return;
      out.push((S.numbering ? `${i + 1}. ` : '') + (l.check ? '✓ ' : '') + txt);
    });
    return out.join('\n').trim() + '\n';
  }
  function copyNotice() {
    const text = buildCopyText();
    if (!S.lines.some((l) => (l.text || '').trim())) { CT.toast('복사할 알림 내용이 없어요'); return; }
    lastCopy = text;
    const done = () => { CT.audio.pop(); CT.toast('알림장을 복사했어요! 하이클래스·카톡에 붙여넣으세요'); };
    const fallback = () => {
      try {
        const ta = document.createElement('textarea');
        ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.focus(); ta.select();
        document.execCommand('copy'); ta.remove(); done();
      } catch (e) { CT.toast('복사가 안 됐어요. 직접 선택해서 복사해 주세요'); }
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(fallback);
    } else fallback();
  }

  function shiftDate(delta) {
    saveData();
    S.dateKey = CT.addDays(S.dateKey, delta);
    loadDate(); renderDate(); renderLines(); syncScaleUI();
  }

  function toggleFull() {
    const on = document.body.classList.toggle('focus-notice');
    els.exit.hidden = !on;
    els.full.textContent = on ? '⛶ 나가기' : '⛶ 전체 화면';
    if (on) {
      try { const p = document.documentElement.requestFullscreen && document.documentElement.requestFullscreen(); if (p && p.catch) p.catch(() => {}); } catch (e) {}
    } else {
      try { if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {}); } catch (e) {}
    }
  }

  function init() {
    els = {
      panel: $('#tab-notice'), lines: $('#ntLines'), date: $('#ntDate'),
      colors: $('#ntColors'), fontDown: $('#ntFontDown'), fontUp: $('#ntFontUp'),
      fontVal: $('#ntFontVal'), numToggle: $('#ntNumToggle'), copy: $('#ntCopy'), full: $('#ntFull'), reset: $('#ntReset'),
      exit: $('#ntExit')
    };
    loadDate(); syncColorUI(); syncScaleUI(); syncNumUI(); renderDate(); renderLines(); bindLines();

    els.colors.addEventListener('click', (e) => {
      const b = e.target.closest('[data-ncolor]'); if (!b) return;
      CT.audio.tick(); setActiveColor(b.dataset.ncolor);
      if (S.active >= 0) { const el = activeEl(); if (el) el.focus(); }
    });
    els.fontDown.addEventListener('click', () => {
      const i = FONT_SIZES.indexOf(snapFont(S.fontPx));
      S.fontPx = FONT_SIZES[Math.max(0, i - 1)];
      syncScaleUI(); savePrefs(); CT.audio.tick();
    });
    els.fontUp.addEventListener('click', () => {
      const i = FONT_SIZES.indexOf(snapFont(S.fontPx));
      S.fontPx = FONT_SIZES[Math.min(FONT_SIZES.length - 1, i + 1)];
      syncScaleUI(); savePrefs(); CT.audio.tick();
    });
    els.numToggle.addEventListener('click', () => {
      S.numbering = !S.numbering; syncNumUI(); savePrefs(); CT.audio.tick();
      els.lines.querySelectorAll('.nt-line').forEach((el) => el.classList.toggle('no-num', !S.numbering));
    });
    els.copy.addEventListener('click', copyNotice);
    els.full.addEventListener('click', toggleFull);
    els.exit.addEventListener('click', toggleFull);
    els.reset.addEventListener('click', () => {
      if (!S.lines.some((l) => (l.text || '').trim() || l.check)) { CT.toast('이미 비어 있어요'); return; }
      const snap = JSON.parse(JSON.stringify(S.lines));
      S.lines = [newLine('', S.color)]; renderLines(0, 0); saveData();
      CT.audio.pop();
      CT.toast('이 날짜의 알림장을 비웠어요', { actionLabel: '되돌리기', onAction: () => { S.lines = snap; renderLines(); saveData(); }, dur: 4200 });
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && document.body.classList.contains('focus-notice')) toggleFull();
    });
    document.addEventListener('fullscreenchange', () => {
      if (!document.fullscreenElement && document.body.classList.contains('focus-notice')) {
        document.body.classList.remove('focus-notice'); els.exit.hidden = true; els.full.textContent = '⛶ 전체 화면';
      }
    });
  }

  CT.notice = {
    init,
    onShow: () => { renderDate(); syncScaleUI(); },
    get copyText() { return lastCopy; },
    setDate: (key) => { S.dateKey = key; loadDate(); renderDate(); renderLines(); }
  };
})();
