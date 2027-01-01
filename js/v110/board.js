/* ═══ ③ 칠판 — 손글씨(펜·형광펜·획 단위 지우개) + 타이핑 상자 ═══ */
(function () {
  const CT = window.CT;
  const $ = CT.$;
  const PALETTE = {
    green: ['#FFFBF0', '#F7D964', '#F7A6BC', '#8FE0B0', '#8FC8F5'],
    white: ['#2F3440', '#E0523E', '#F09A1E', '#2F9E5A', '#2E7BD6'],
    cream: ['#4A3728', '#D9534F', '#E89B1C', '#3E9B63', '#3B7FD1']
  };
  const PEN_W = [3.2, 5.8, 9.5], HL_W = [15, 22, 30];

  const S = {
    theme: 'green', tool: 'pen', color: 0, size: 1,
    strokes: [], texts: [], undo: [], redo: [],
    cur: null, dims: { w: 0, h: 0 }, dragging: null, erase: null
  };
  let els = {};

  const clone = (o) => JSON.parse(JSON.stringify(o));
  const snapshot = () => ({ strokes: clone(S.strokes), texts: clone(S.texts) });

  const saveSoon = CT.debounce(save, 300);
  function save() {
    CT.store.set('ct_board_v1', { theme: S.theme, strokes: S.strokes, texts: S.texts });
  }
  function load() {
    const v = CT.store.get('ct_board_v1', null);
    if (!v) return;
    if (v.theme && PALETTE[v.theme]) S.theme = v.theme;
    if (Array.isArray(v.strokes)) S.strokes = v.strokes.filter((s) => s && Array.isArray(s.pts));
    if (Array.isArray(v.texts)) S.texts = v.texts.filter((t) => t && typeof t.text === 'string').map((t) => ({
      id: t.id || CT.uid(), x: Number(t.x) || 40, y: Number(t.y) || 40, fs: CT.clamp(Number(t.fs) || 34, 16, 120), text: t.text
    }));
  }

  function pushUndo(snap) {
    S.undo.push(snap || snapshot());
    if (S.undo.length > 30) S.undo.shift();
    S.redo = [];
    updateUndoBtns();
  }
  function updateUndoBtns() {
    if (els.undo) els.undo.disabled = S.undo.length === 0;
    if (els.redo) els.redo.disabled = S.redo.length === 0;
  }

  /* ── 캔버스 ── */
  function fit() {
    const r = els.stage.getBoundingClientRect();
    if (r.width < 10 || r.height < 10) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    els.canvas.width = Math.round(r.width * dpr);
    els.canvas.height = Math.round(r.height * dpr);
    S.dims = { w: r.width, h: r.height };
    els.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // 텍스트 상자가 밖으로 나가지 않게
    let moved = false;
    S.texts.forEach((t) => {
      const nx = CT.clamp(t.x, 0, Math.max(0, r.width - 70)), ny = CT.clamp(t.y, 0, Math.max(0, r.height - 44));
      if (nx !== t.x || ny !== t.y) { t.x = nx; t.y = ny; moved = true; }
      const el = els.texts.querySelector(`.tbox[data-id="${t.id}"]`);
      if (el) { el.style.left = t.x + 'px'; el.style.top = t.y + 'px'; }
    });
    if (moved) saveSoon();
    renderAll();
  }

  function styleCtx(ctx, st) {
    const base = CT.clamp(S.dims.w / 1100, 0.68, 1.25);
    const col = (PALETTE[S.theme] || PALETTE.green)[st.c] || '#fff';
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = col;
    if (st.tool === 'hl') { ctx.globalAlpha = 0.34; ctx.lineWidth = HL_W[st.s] * base; }
    else { ctx.globalAlpha = 1; ctx.lineWidth = PEN_W[st.s] * base; }
  }
  function pathOf(ctx, pts, w, h) {
    if (!pts.length) return;
    ctx.beginPath();
    ctx.moveTo(pts[0][0] * w, pts[0][1] * h);
    if (pts.length === 1) { ctx.lineTo(pts[0][0] * w + 0.01, pts[0][1] * h + 0.01); return; }
    if (pts.length === 2) { ctx.lineTo(pts[1][0] * w, pts[1][1] * h); return; }
    for (let i = 1; i < pts.length - 1; i++) {
      const mx = (pts[i][0] + pts[i + 1][0]) / 2 * w, my = (pts[i][1] + pts[i + 1][1]) / 2 * h;
      ctx.quadraticCurveTo(pts[i][0] * w, pts[i][1] * h, mx, my);
    }
    const l = pts[pts.length - 1];
    ctx.lineTo(l[0] * w, l[1] * h);
  }
  function drawStroke(ctx, st) {
    ctx.save(); styleCtx(ctx, st); pathOf(ctx, st.pts, S.dims.w, S.dims.h); ctx.stroke(); ctx.restore();
  }
  function renderAll() {
    if (!els.ctx || !S.dims.w) return;
    els.ctx.clearRect(0, 0, S.dims.w, S.dims.h);
    S.strokes.forEach((st) => drawStroke(els.ctx, st));
    if (S.cur) drawStroke(els.ctx, S.cur);
  }
  function drawSeg(st, p0, p1) {
    const ctx = els.ctx; if (!ctx) return;
    ctx.save(); styleCtx(ctx, st);
    ctx.beginPath(); ctx.moveTo(p0[0] * S.dims.w, p0[1] * S.dims.h); ctx.lineTo(p1[0] * S.dims.w, p1[1] * S.dims.h); ctx.stroke();
    ctx.restore();
  }

  function pt(e) {
    const r = els.canvas.getBoundingClientRect();
    return [CT.clamp((e.clientX - r.left) / r.width, 0, 1), CT.clamp((e.clientY - r.top) / r.height, 0, 1)];
  }

  /* ── 획 단위 지우개: 획(점-선분)이 지우개 반경에 닿으면 그 획 전체 삭제 ── */
  function distSeg(px, py, a, b, w, h) {
    const ax = a[0] * w, ay = a[1] * h, bx = b[0] * w, by = b[1] * h;
    const dx = bx - ax, dy = by - ay; const len2 = dx * dx + dy * dy;
    let t = len2 ? ((px - ax) * dx + (py - ay) * dy) / len2 : 0;
    t = CT.clamp(t, 0, 1);
    const cx = ax + dx * t, cy = ay + dy * t;
    return Math.hypot(px - cx, py - cy);
  }
  function eraseAt(p) {
    const w = S.dims.w, h = S.dims.h; const px = p[0] * w, py = p[1] * h;
    const base = CT.clamp(w / 1100, 0.68, 1.25);
    let any = false;
    for (let i = S.strokes.length - 1; i >= 0; i--) {
      const st = S.strokes[i];
      const sw = (st.tool === 'hl' ? HL_W[st.s] : PEN_W[st.s]) * base;
      const R = 16 * base + sw / 2;
      let hit = false;
      const pts = st.pts;
      for (let k = 0; k < pts.length; k++) {
        if (k === 0) { if (Math.hypot(px - pts[0][0] * w, py - pts[0][1] * h) <= R) { hit = true; break; } }
        else if (distSeg(px, py, pts[k - 1], pts[k], w, h) <= R) { hit = true; break; }
      }
      if (hit) {
        if (S.erase && !S.erase.pushed) { pushUndo(S.erase.snap); S.erase.pushed = true; }
        S.strokes.splice(i, 1); any = true;
      }
    }
    if (any) { renderAll(); saveSoon(); }
  }
  function moveEraseRing(e) {
    if (S.tool !== 'eraser') { els.eraseRing.hidden = true; return; }
    const r = els.stage.getBoundingClientRect();
    els.eraseRing.hidden = false;
    els.eraseRing.style.left = (e.clientX - r.left) + 'px';
    els.eraseRing.style.top = (e.clientY - r.top) + 'px';
  }

  function bindCanvas() {
    const cv = els.canvas;
    cv.addEventListener('pointerdown', (e) => {
      if (e.button !== undefined && e.button > 0) return;
      e.preventDefault();
      try { cv.setPointerCapture(e.pointerId); } catch (err) {}
      CT.audio.unlock();
      if (S.tool === 'eraser') {
        S.erase = { snap: snapshot(), pushed: false };
        eraseAt(pt(e));
      } else {
        pushUndo();
        S.cur = { tool: S.tool, c: S.color, s: S.size, pts: [pt(e)] };
        drawSeg(S.cur, S.cur.pts[0], S.cur.pts[0]);
      }
    });
    cv.addEventListener('pointermove', (e) => {
      moveEraseRing(e);
      if (S.cur) {
        const p = pt(e);
        const last = S.cur.pts[S.cur.pts.length - 1];
        if (Math.hypot((p[0] - last[0]) * S.dims.w, (p[1] - last[1]) * S.dims.h) < 1.4) return;
        S.cur.pts.push(p); drawSeg(S.cur, last, p);
      } else if (S.erase) {
        eraseAt(pt(e));
      }
    });
    const up = (e) => {
      if (S.cur) {
        if (S.cur.pts.length) S.strokes.push(S.cur);
        S.cur = null; renderAll(); saveSoon();
      }
      if (S.erase) { S.erase = null; }
    };
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', up);
    cv.addEventListener('pointerleave', () => { if (!S.erase) els.eraseRing.hidden = true; });
  }

  /* ── 타이핑 상자 ── */
  function rebuildTexts() {
    els.texts.innerHTML = '';
    S.texts.forEach((t) => els.texts.appendChild(makeTextBox(t)));
  }
  function makeTextBox(t) {
    const d = document.createElement('div');
    d.className = 'tbox'; d.dataset.id = t.id;
    d.style.left = t.x + 'px'; d.style.top = t.y + 'px'; d.style.setProperty('--fs', t.fs + 'px');
    d.innerHTML = `<div class="tbox-head"><span class="tbox-tag">T 타이핑 상자</span>
      <div class="tbox-ctl"><button type="button" data-act="dec" title="글씨 작게">A−</button><span class="tbox-fs">${t.fs}px</span><button type="button" data-act="inc" title="글씨 크게">A+</button><button type="button" class="del" data-act="del" title="삭제">✕</button></div></div>
      <div class="tbox-body" contenteditable="plaintext-only" spellcheck="false" data-ph="여기에 입력…"></div>`;
    const body = d.querySelector('.tbox-body');
    body.textContent = t.text || '';
    body.addEventListener('input', () => {
      t.text = body.innerText.replace(/\u00a0/g, ' ');
      saveSoon();
    });
    const head = d.querySelector('.tbox-head');
    head.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button')) return;
      e.preventDefault();
      const r = els.stage.getBoundingClientRect();
      const start = { mx: e.clientX, my: e.clientY, x: t.x, y: t.y, moved: false, snap: snapshot() };
      head.setPointerCapture && head.setPointerCapture(e.pointerId);
      const mv = (ev) => {
        const dx = ev.clientX - start.mx, dy = ev.clientY - start.my;
        if (!start.moved && Math.hypot(dx, dy) < 3) return;
        start.moved = true;
        t.x = CT.clamp(start.x + dx, 0, Math.max(0, r.width - 80));
        t.y = CT.clamp(start.y + dy, 0, Math.max(0, r.height - 40));
        d.style.left = t.x + 'px'; d.style.top = t.y + 'px';
      };
      const up = () => {
        head.removeEventListener('pointermove', mv); head.removeEventListener('pointerup', up); head.removeEventListener('pointercancel', up);
        if (start.moved) { pushUndo(start.snap); saveSoon(); }
      };
      head.addEventListener('pointermove', mv); head.addEventListener('pointerup', up); head.addEventListener('pointercancel', up);
    });
    d.querySelectorAll('.tbox-ctl button').forEach((b) => b.addEventListener('click', (e) => {
      e.stopPropagation();
      const act = b.dataset.act;
      const fsV = d.querySelector('.tbox-fs');
      if (act === 'inc') { t.fs = CT.clamp(t.fs + 4, 16, 120); d.style.setProperty('--fs', t.fs + 'px'); if (fsV) fsV.textContent = t.fs + 'px'; saveSoon(); CT.audio.tick(); }
      if (act === 'dec') { t.fs = CT.clamp(t.fs - 4, 16, 120); d.style.setProperty('--fs', t.fs + 'px'); if (fsV) fsV.textContent = t.fs + 'px'; saveSoon(); CT.audio.tick(); }
      if (act === 'del') {
        pushUndo();
        S.texts = S.texts.filter((x) => x.id !== t.id);
        rebuildTexts(); saveSoon(); CT.audio.pop();
      }
    }));
    return d;
  }
  function addTextBox() {
    if (!S.dims.w) fit();
    pushUndo();
    const n = S.texts.length;
    const t = { id: CT.uid(), x: Math.round(S.dims.w * 0.26 + (n % 5) * 24), y: Math.round(S.dims.h * 0.16 + (n % 6) * 30), fs: 34, text: '' };
    t.x = CT.clamp(t.x, 0, Math.max(0, S.dims.w - 220)); t.y = CT.clamp(t.y, 0, Math.max(0, S.dims.h - 80));
    S.texts.push(t);
    const el = makeTextBox(t); els.texts.appendChild(el);
    const body = el.querySelector('.tbox-body');
    body.focus();
    saveSoon(); CT.audio.pop();
  }

  /* ── UI ── */
  function paintColors() {
    const pal = PALETTE[S.theme];
    els.colors.innerHTML = pal.map((c, i) => `<button type="button" class="swatch ${i === S.color ? 'on' : ''}" data-color="${i}" style="background:${c}" title="색 ${i + 1}"></button>`).join('');
  }
  function setTheme(th) {
    if (!PALETTE[th]) return;
    S.theme = th;
    els.stage.classList.remove('theme-green', 'theme-white', 'theme-cream');
    els.stage.classList.add('theme-' + th);
    els.themes.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.btheme === th));
    // 색은 의미(0~4)로 기억되므로 테마가 바뀌면 같은 순번 색으로 바뀜
    paintColors(); renderAll(); saveSoon();
  }
  function setTool(t) {
    S.tool = t;
    els.tools.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.tool === t));
    els.eraseRing.hidden = true;
    els.canvas.style.cursor = t === 'eraser' ? 'cell' : 'crosshair';
  }

  function doUndo() {
    if (!S.undo.length) return;
    S.redo.push(snapshot());
    const s = S.undo.pop();
    S.strokes = s.strokes; S.texts = s.texts;
    rebuildTexts(); renderAll(); save(); updateUndoBtns(); CT.audio.tick();
  }
  function doRedo() {
    if (!S.redo.length) return;
    S.undo.push(snapshot());
    const s = S.redo.pop();
    S.strokes = s.strokes; S.texts = s.texts;
    rebuildTexts(); renderAll(); save(); updateUndoBtns(); CT.audio.tick();
  }
  function clearAll() {
    if (!S.strokes.length && !S.texts.length) { CT.toast('칠판이 이미 비어 있어요'); return; }
    pushUndo();
    S.strokes = []; S.texts = [];
    rebuildTexts(); renderAll(); save();
    CT.audio.pop();
    CT.toast('칠판을 모두 지웠어요', { actionLabel: '되돌리기', onAction: doUndo, dur: 4200 });
  }

  function init() {
    els = {
      stage: $('#bdStage'), canvas: $('#bdCanvas'), texts: $('#bdTexts'), eraseRing: $('#bdEraseRing'),
      themes: $('#bdThemes'), tools: $('#bdTools'), colors: $('#bdColors'), sizes: $('#bdSizes'),
      undo: $('#bdUndo'), redo: $('#bdRedo'), text: $('#bdText'), clear: $('#bdClear')
    };
    els.ctx = els.canvas.getContext('2d');
    load();
    els.stage.classList.remove('theme-green', 'theme-white', 'theme-cream');
    els.stage.classList.add('theme-' + S.theme);
    els.themes.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.btheme === S.theme));
    paintColors();
    els.themes.addEventListener('click', (e) => {
      const b = e.target.closest('[data-btheme]'); if (b) { CT.audio.tick(); setTheme(b.dataset.btheme); }
    });
    els.tools.addEventListener('click', (e) => {
      const b = e.target.closest('[data-tool]'); if (b) { CT.audio.tick(); setTool(b.dataset.tool); }
    });
    els.colors.addEventListener('click', (e) => {
      const b = e.target.closest('[data-color]'); if (!b) return;
      S.color = Number(b.dataset.color); paintColors(); CT.audio.tick();
    });
    els.sizes.addEventListener('click', (e) => {
      const b = e.target.closest('[data-size]'); if (!b) return;
      S.size = Number(b.dataset.size);
      els.sizes.querySelectorAll('.sz-btn').forEach((x) => x.classList.toggle('on', x === b));
      CT.audio.tick();
    });
    els.undo.addEventListener('click', doUndo);
    els.redo.addEventListener('click', doRedo);
    els.text.addEventListener('click', addTextBox);
    els.clear.addEventListener('click', clearAll);
    bindCanvas();
    rebuildTexts(); updateUndoBtns();
    if (window.ResizeObserver) {
      let raf = 0;
      new ResizeObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(fit); }).observe(els.stage);
    } else {
      window.addEventListener('resize', CT.debounce(fit, 120));
    }
  }

  CT.board = { init, onShow: () => { requestAnimationFrame(fit); }, get debug() { return S; } };
})();
