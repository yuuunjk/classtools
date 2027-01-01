/* ═══ 교실 도구 · 🙋 개인 뽑기 — 정글 드롭 게임 (그리기 · 카메라 · 미니맵 · 순위 · 결과팝업) v1.2.0 ═══
   물리(drop-engine.js) 위에 정글 코스를 캔버스로 그리고, 왼쪽 전체맵 · 오른쪽 순위 · 아래 조작 바를 묶는다. */
(function () {
  const CT = window.CT;
  const $ = CT.$;
  const DE = CT.dropEngine;
  const W = DE.W, H = DE.H, CX = DE.CX, Z_START = DE.Z_START, Z_CAVE = DE.Z_CAVE, Z_PIN = DE.Z_PIN;
  const WATER_Y = DE.WATER_Y, FINISH_Y = DE.FINISH_Y, VIEW_H = DE.VIEW_H;
  const TAU = Math.PI * 2;
  const clamp = CT.clamp;

  const D = {
    status: 'idle', speed: 1, pool: [], badge: '', engine: null, raf: 0, lastT: 0,
    cam: { x: 0, y: 0, z: 1, init: false },
    dims: { cw: 0, ch: 0, dpr: 1, mw: 0, mh: 0 },
    fx: [], confetti: [], confettiRun: 0,
    imgs: {}, fontsReady: false, cb: null,
    winner: null, resultOpen: false, resultTimer: 0, finalHold: 0,
    lastRankKey: '', lastRankAt: 0, lastLiveKey: '',
    snd: { bumper: -9, block: -9, ramp: -9, splash: -9, ding: -9 },
    mapStatic: null, mapKey: '',
    visible: true
  };
  let els = {};

  /* ══════════ 작은 그리기 도우미 ══════════ */
  function rr(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function capsulePath(ctx, x1, y1, x2, y2, r) {
    const a = Math.atan2(y2 - y1, x2 - x1);
    ctx.beginPath();
    ctx.arc(x1, y1, r, a + Math.PI / 2, a + Math.PI * 1.5);
    ctx.arc(x2, y2, r, a - Math.PI / 2, a + Math.PI / 2);
    ctx.closePath();
  }
  function hash(n) { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }

  /* ══════════ 그림 불러오기 ══════════ */
  function loadImages() {
    ['monkey', 'raccoon'].forEach((k) => {
      const im = new Image();
      im.onload = () => { D.imgs[k] = im; if (D.engine && (D.status === 'idle' || D.status === 'done')) draw(); };
      im.src = 'assets/drop/' + k + '.png';
      D.imgs[k] = im;
    });
    if (document.fonts && document.fonts.load) {
      try {
        document.fonts.load('700 20px MapoHanareum').then(() => { D.fontsReady = true; if (D.engine && D.status === 'idle') draw(); }, () => {});
        document.fonts.ready.then(() => { D.fontsReady = true; });
      } catch (e) {}
    }
  }

  /* ══════════ 레이아웃 ══════════ */
  function layout() {
    if (!els.play || !els.canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cw = Math.max(40, els.play.clientWidth), ch = Math.max(40, els.play.clientHeight);
    D.dims.cw = cw; D.dims.ch = ch; D.dims.dpr = dpr;
    if (els.canvas.width !== Math.round(cw * dpr) || els.canvas.height !== Math.round(ch * dpr)) {
      els.canvas.width = Math.round(cw * dpr); els.canvas.height = Math.round(ch * dpr);
    }
    const mw = Math.max(30, els.mapCanvasWrap.clientWidth), mh = Math.max(60, els.mapCanvasWrap.clientHeight);
    D.dims.mw = mw; D.dims.mh = mh;
    if (els.mapCanvas.width !== Math.round(mw * dpr) || els.mapCanvas.height !== Math.round(mh * dpr)) {
      els.mapCanvas.width = Math.round(mw * dpr); els.mapCanvas.height = Math.round(mh * dpr);
    }
    if (!D.cam.init || D.status === 'idle') snapCamera();
    if (D.engine) { draw(); drawMinimap(); }
  }
  function visibleSize(z) { return { vw: D.dims.cw / z, vh: D.dims.ch / z }; }
  function idleZoom() { return Math.max(0.08, Math.min(D.dims.cw / W, D.dims.ch / (H * 0.42))); }

  function camTargets() {
    const { cw, ch } = D.dims;
    if (cw < 10 || ch < 10) return { z: 1, tx: 0, ty: 0 };
    const idle = D.status === 'idle' && !(D.engine && D.engine.started);
    const zRun = Math.max(cw / W, ch / VIEW_H);              // 달리는 중 — 세로로 너무 멀리 못 보게 확대
    const e = D.engine;
    const act = e ? e.balls.filter((b) => !b.finished && !b.done) : [];
    let lead = Infinity; for (let i = 0; i < act.length; i++) if (act[i].y < lead) lead = act[i].y;
    /* 폭포 깔때기 입구에 누군가 들어서면 ‘결승 뷰’ — 깔때기 입구부터 결승선·수로까지 한눈에 보이게 살짝 넓게.
       결승 물결이 지나가는 동안(잠깐의 빈틈 포함)에는 결승 뷰를 유지한다. */
    const inFinal = !!e && !idle && (D.finalHold > 0 || act.length === 0);
    let z, tx, ty;
    if (idle) {                                              // 출발 전 — 코스 전체 폭이 다 보이게
      z = Math.max(0.08, cw / W);
      const vw = cw / z;
      tx = (W - vw) / 2; ty = 0;
      return { z, tx, ty };
    }
    if (inFinal) {
      z = Math.min(zRun, ch / 930);
      const vw = cw / z, vh = ch / z;
      tx = (W - vw) / 2;
      ty = clamp(Z_PIN - 30, 0, Math.max(0, H - vh));
      return { z, tx, ty };
    }
    z = zRun;
    const vw = cw / z, vh = ch / z;
    if (!e) return { z, tx: (W - vw) / 2, ty: 0 };
    if (act.length) {
      ty = lead - 0.26 * vh;
      let sx = 0, sc = 0;
      for (let i = 0; i < act.length; i++) if (act[i].y <= lead + vh * 0.95) { sx += act[i].x; sc++; }
      const cx = sc ? sx / sc : CX;
      tx = vw >= W ? (W - vw) / 2 : clamp(cx - vw / 2, 0, W - vw);
    } else {
      ty = H - vh; tx = (W - vw) / 2;
    }
    ty = clamp(ty, 0, Math.max(0, H - vh));
    return { z, tx, ty };
  }
  function snapCamera() {
    const t = camTargets();
    D.cam.z = t.z; D.cam.x = t.tx; D.cam.y = t.ty; D.cam.init = true;
  }
  function updateCamera(dt) {
    const e = D.engine;
    if (e && D.status === 'running') {
      let anyInFinal = false;
      for (let i = 0; i < e.balls.length; i++) { const b = e.balls[i]; if (!b.done && b.y >= Z_PIN - 10) { anyInFinal = true; break; } }
      if (anyInFinal) D.finalHold = 1.35; else D.finalHold = Math.max(0, D.finalHold - dt);
    } else if (D.status !== 'done') D.finalHold = 0;
    const t = camTargets();
    const k = 1 - Math.exp(-dt * (D.status === 'running' ? 5.5 : 9));
    D.cam.z += (t.z - D.cam.z) * k;
    const vw = D.dims.cw / D.cam.z, vh = D.dims.ch / D.cam.z;
    /* 아래로 따라 내려갈 때는 재빨리, 위로 돌아올 때는 부드럽게 */
    const down = t.ty > D.cam.y;
    const ky = 1 - Math.exp(-dt * (D.status === 'running' ? (down ? 11 : 5) : 9));
    const kx = 1 - Math.exp(-dt * (D.status === 'running' ? 7.5 : 9));
    D.cam.x += (t.tx - D.cam.x) * kx;
    D.cam.y += (t.ty - D.cam.y) * ky;
    D.cam.x = clamp(D.cam.x, Math.min(0, (W - vw) / 2) - 2, Math.max(0, W - vw) + 2);
    D.cam.y = clamp(D.cam.y, 0, Math.max(0, H - vh));
  }

  /* ══════════ 월드 그리기 ══════════ */
  function draw() {
    const ctx = D.ctx, { cw, ch, dpr } = D.dims;
    if (!ctx || cw < 2 || ch < 2) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cw, ch);
    const z = D.cam.z, vx = D.cam.x, vy = D.cam.y;
    const vw = cw / z, vh = ch / z;
    ctx.save();
    ctx.scale(z, z); ctx.translate(-vx, -vy);
    drawWorld(ctx, vx, vy, vw, vh);
    ctx.restore();
    drawScreenFx(ctx, cw, ch);
  }

  function drawWorld(ctx, vx, vy, vw, vh) {
    const y0 = vy - 4, y1 = vy + vh + 4;
    if (y0 < Z_START) drawStartZone(ctx, vx, vy, vw, vh, y0, y1);
    if (y0 < Z_CAVE && y1 > Z_START) drawCaveZone(ctx, vx, vy, vw, vh, y0, y1);
    if (y0 < Z_PIN && y1 > Z_CAVE) drawPinballZone(ctx, vx, vy, vw, vh, y0, y1);
    if (y1 > Z_PIN) drawWaterZone(ctx, vx, vy, vw, vh, y0, y1);
    drawFunnelGrass(ctx);
    if (D.engine) {
      drawBlocksAndBumps(ctx, D.engine);
      drawBalls(ctx, D.engine);
    }
    drawFx(ctx);
  }

  /* ── ① 출발 잔디 구역 ── */
  function drawStartZone(ctx, vx, vy, vw, vh, y0, y1) {
    const top = Math.max(0, y0), bot = Math.min(Z_START, y1);
    const g = ctx.createLinearGradient(0, 0, 0, Z_START);
    g.addColorStop(0, '#D2F2B2'); g.addColorStop(0.55, '#A9E287'); g.addColorStop(1, '#84CF62');
    ctx.fillStyle = g; ctx.fillRect(vx - 4, top, vw + 8, bot - top + 2);
    /* 부드러운 햇살 줄기 */
    ctx.save();
    ctx.beginPath(); ctx.rect(vx - 4, top, vw + 8, bot - top); ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,.18)';
    for (let i = 0; i < 5; i++) {
      const bx = 40 + i * 190;
      ctx.beginPath(); ctx.moveTo(bx, top); ctx.lineTo(bx + 70, top); ctx.lineTo(bx - 30, top + 420); ctx.lineTo(bx - 100, top + 420); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    /* 먼 덤불(잔디 언덕) */
    ctx.fillStyle = '#6FC257';
    for (let i = 0; i < 12; i++) { ctx.beginPath(); ctx.arc(20 + i * 78, 372, 46, 0, TAU); ctx.fill(); }
    ctx.fillStyle = '#7DD064';
    for (let i = 0; i < 12; i++) { ctx.beginPath(); ctx.arc(58 + i * 78, 384, 34, 0, TAU); ctx.fill(); }
    /* 야자수 — 왼쪽 · 오른쪽 · 가운데 작은 야자 */
    drawPalm(ctx, 70, 396, 252, 26, 1);
    drawPalm(ctx, 792, 396, 252, -26, 1);
    drawPalm(ctx, 430, 402, 104, 4, 0.5);
    /* 작은 꽃·풀 */
    for (let i = 0; i < 22; i++) {
      const fx = 24 + hash(i * 3.1) * (W - 48), fy = 320 + hash(i * 7.7) * 68;
      const col = ['#FFF3F7', '#FFD9E6', '#FFF2A8', '#EAF7FF'][i % 4];
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(fx, fy, 5.5, 0, TAU); ctx.fill();
      ctx.fillStyle = '#F5B93C'; ctx.beginPath(); ctx.arc(fx, fy, 2.3, 0, TAU); ctx.fill();
    }
  }
  function drawPalm(ctx, bx, by, h, lean, sc) {
    const topX = bx + lean, topY = by - h;
    ctx.save();
    /* 줄기 */
    ctx.lineCap = 'round';
    const trunk = () => { ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo(bx + lean * 0.2, by - h * 0.55, topX, topY); };
    ctx.strokeStyle = '#7C5228'; ctx.lineWidth = 28 * sc; trunk(); ctx.stroke();
    ctx.strokeStyle = '#C7985A'; ctx.lineWidth = 21 * sc; trunk(); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,235,190,.4)'; ctx.lineWidth = 5 * sc;
    ctx.beginPath(); ctx.moveTo(bx - 5 * sc, by); ctx.quadraticCurveTo(bx + lean * 0.2 - 5 * sc, by - h * 0.55, topX - 5 * sc, topY); ctx.stroke();
    /* 줄기 마디 */
    ctx.strokeStyle = 'rgba(110,70,30,.5)'; ctx.lineWidth = 3.2 * sc;
    for (let k = 1; k <= 6; k++) {
      const t = k / 7;
      const mx = (1 - t) * (1 - t) * bx + 2 * (1 - t) * t * (bx + lean * 0.2) + t * t * topX;
      const my = (1 - t) * (1 - t) * by + 2 * (1 - t) * t * (by - h * 0.55) + t * t * topY;
      ctx.beginPath(); ctx.moveTo(mx - 10 * sc, my - 2 * sc); ctx.quadraticCurveTo(mx, my + 5 * sc, mx + 10 * sc, my - 2 * sc); ctx.stroke();
    }
    /* 잎사귀 7장 */
    const cols = ['#3E9B3F', '#55B34A', '#3E9B3F', '#6BC457', '#55B34A', '#3E9B3F', '#6BC457'];
    const angs = [-2.95, -2.3, -1.62, -0.92, -0.25, 0.42, 2.62];
    angs.forEach((a, i) => frond(ctx, topX, topY, a + (i % 2 ? 0.08 : -0.06), (i === 3 || i === 4 || i === 2 ? 104 : 92) * sc, cols[i], 0.18));
    /* 코코넛 */
    ctx.fillStyle = '#8A5A30';
    ctx.beginPath(); ctx.arc(topX - 11 * sc, topY + 10 * sc, 11 * sc, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(topX + 11 * sc, topY + 12 * sc, 11 * sc, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(topX, topY + 20 * sc, 10 * sc, 0, TAU); ctx.fill();
    ctx.restore();
  }
  function frond(ctx, x, y, ang, len, col, droop) {
    const tx = x + Math.cos(ang) * len, ty = y + Math.sin(ang) * len + len * droop;
    const nx = -Math.sin(ang), ny = Math.cos(ang);
    const mx1 = x + Math.cos(ang) * len * 0.5 + nx * len * 0.26, my1 = y + Math.sin(ang) * len * 0.5 + ny * len * 0.26 + len * 0.04;
    const mx2 = x + Math.cos(ang) * len * 0.5 - nx * len * 0.26, my2 = y + Math.sin(ang) * len * 0.5 - ny * len * 0.26 + len * droop * 0.5;
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(mx1, my1, tx, ty); ctx.quadraticCurveTo(mx2, my2, x, y); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(26,84,30,.45)'; ctx.lineWidth = Math.max(2, len * 0.022);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo((mx1 + mx2) / 2, (my1 + my2) / 2, tx, ty); ctx.stroke();
    /* 잎 결 */
    ctx.strokeStyle = 'rgba(26,84,30,.22)'; ctx.lineWidth = Math.max(1.5, len * 0.014);
    for (let k = 1; k <= 4; k++) {
      const t = k / 5;
      const px = (1 - t) * (1 - t) * x + 2 * (1 - t) * t * mx1 + t * t * tx;
      const py = (1 - t) * (1 - t) * y + 2 * (1 - t) * t * my1 + t * t * ty;
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + Math.cos(ang + 0.9) * len * 0.16, py + Math.sin(ang + 0.9) * len * 0.16); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + Math.cos(ang - 0.9) * len * 0.16, py + Math.sin(ang - 0.9) * len * 0.16); ctx.stroke();
    }
  }

  /* ── ② 지그재그 흙 동굴 구역 ── */
  function drawCaveZone(ctx, vx, vy, vw, vh, y0, y1) {
    const top = Math.max(Z_START, y0), bot = Math.min(Z_CAVE, y1);
    const g = ctx.createLinearGradient(0, Z_START, 0, Z_CAVE);
    g.addColorStop(0, '#6A4527'); g.addColorStop(0.5, '#5C3A20'); g.addColorStop(1, '#4E3019');
    ctx.fillStyle = g; ctx.fillRect(vx - 4, top, vw + 8, bot - top + 2);
    /* 동굴 벽의 은은한 가로 결 */
    ctx.save();
    ctx.beginPath(); ctx.rect(vx - 4, top, vw + 8, bot - top); ctx.clip();
    ctx.strokeStyle = 'rgba(0,0,0,.10)'; ctx.lineWidth = 16; ctx.lineCap = 'round';
    for (let yy = Z_START + 40; yy < Z_CAVE; yy += 96) {
      ctx.beginPath();
      for (let x = 0; x <= W; x += 40) { const py = yy + Math.sin(x * 0.02 + yy * 0.05) * 10; if (x === 0) ctx.moveTo(x, py); else ctx.lineTo(x, py); }
      ctx.stroke();
    }
    ctx.restore();
    /* 동굴 장식 — 화석 소라 · 발자국 · 뼈 (배경 위, 흙 경사로 아래에 그려 길 위에 얹힌다) */
    drawSpiralFossil(ctx, 138, 572, 20, -0.42);
    drawSpiralFossil(ctx, 470, 1272, 20, 0.4);
    drawFootprint(ctx, 352, 628, 0.42); drawFootprint(ctx, 236, 1128, 0.4);
    drawFootprint(ctx, 512, 922, -0.4); drawFootprint(ctx, 648, 1466, 0.45);
    drawBone(ctx, 236, 902, 0.5); drawBone(ctx, 640, 1152, -0.25); drawBone(ctx, 232, 1436, 0.35); drawBone(ctx, 690, 700, -0.5);
    /* 흙 경사로(충돌체 그대로 그린다) */
    const segs = D.engine ? D.engine.course.segs : DE.buildCourse().segs;
    for (let i = 0; i < segs.length; i++) {
      const s = segs[i];
      if (s.kind !== 'ramp') continue;
      if (s.maxY < top - 30 || s.minY > bot + 30) continue;
      drawDirtRamp(ctx, s);
    }
    const boxes = D.engine ? D.engine.course.boxes : [];
    for (let i = 0; i < boxes.length; i++) if (boxes[i].kind === 'ramp') drawDirtDiamond(ctx, boxes[i]);
  }
  function drawDirtRamp(ctx, s) {
    const { x1, y1, x2, y2, r } = s;
    const ang = Math.atan2(y2 - y1, x2 - x1), len = Math.hypot(x2 - x1, y2 - y1);
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = '#3F2713'; ctx.lineWidth = r * 2 + 12;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.strokeStyle = '#C9966A'; ctx.lineWidth = r * 2;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    /* 윗면 밝은 테두리 */
    const nx = Math.sin(ang), ny = -Math.cos(ang);
    ctx.strokeStyle = 'rgba(255,236,204,.55)'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(x1 + nx * (r - 5), y1 + ny * (r - 5)); ctx.lineTo(x2 + nx * (r - 5), y2 + ny * (r - 5)); ctx.stroke();
    ctx.strokeStyle = 'rgba(120,74,34,.35)'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(x1 - nx * (r - 5), y1 - ny * (r - 5)); ctx.lineTo(x2 - nx * (r - 5), y2 - ny * (r - 5)); ctx.stroke();
    /* 흙 물결 무늬 */
    ctx.save();
    capsulePath(ctx, x1, y1, x2, y2, r - 2); ctx.clip();
    ctx.translate(x1, y1); ctx.rotate(ang);
    ctx.strokeStyle = 'rgba(255,238,208,.42)'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    [-0.55, 0, 0.55].forEach((off, k) => {
      ctx.beginPath();
      for (let u = -r; u <= len + r; u += 8) {
        const v = off * r + Math.sin(u * 0.09 + k * 1.9) * 7.5;
        if (u === -r) ctx.moveTo(u, v); else ctx.lineTo(u, v);
      }
      ctx.stroke();
    });
    ctx.restore();
    ctx.restore();
  }
  function drawDirtDiamond(ctx, b) {
    ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.ang);
    rr(ctx, -b.hx, -b.hy, b.hx * 2, b.hy * 2, 10);
    ctx.fillStyle = '#C9966A'; ctx.fill();
    ctx.lineWidth = 8; ctx.strokeStyle = '#3F2713'; ctx.stroke();
    rr(ctx, -b.hx + 12, -b.hy + 12, b.hx * 2 - 24, b.hy * 2 - 24, 8);
    ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(255,238,208,.5)'; ctx.stroke();
    ctx.beginPath();
    for (let u = -b.hx + 14; u <= b.hx - 14; u += 8) { const v = Math.sin(u * 0.13) * 8; if (u === -b.hx + 14) ctx.moveTo(u, v); else ctx.lineTo(u, v); }
    ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(255,238,208,.42)'; ctx.stroke();
    ctx.restore();
  }
  function drawSpiralFossil(ctx, x, y, r, ang) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    ctx.strokeStyle = '#F2DFB4'; ctx.lineWidth = 4.5; ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i <= 34; i++) { const t = i / 34; const a = t * Math.PI * 3.1; const rr2 = 3 + t * r; const px = Math.cos(a) * rr2, py = Math.sin(a) * rr2 * 0.82; if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); }
    ctx.stroke();
    ctx.restore();
  }
  function drawFootprint(ctx, x, y, ang) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    ctx.fillStyle = 'rgba(92,58,28,.75)';
    ctx.beginPath(); ctx.ellipse(0, 4, 9, 11, 0, 0, TAU); ctx.fill();
    [[-9, -8], [-3, -12], [4, -12], [10, -8]].forEach(([dx, dy]) => { ctx.beginPath(); ctx.ellipse(dx, dy, 3.4, 4.6, dx * 0.08, 0, TAU); ctx.fill(); });
    ctx.restore();
  }
  function drawBone(ctx, x, y, ang) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    ctx.strokeStyle = '#F2E1BC'; ctx.fillStyle = '#F2E1BC'; ctx.lineWidth = 9; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-18, 0); ctx.lineTo(18, 0); ctx.stroke();
    [[-20, -6], [-20, 6], [20, -6], [20, 6]].forEach(([dx, dy]) => { ctx.beginPath(); ctx.arc(dx, dy, 6.5, 0, TAU); ctx.fill(); });
    ctx.restore();
  }

  /* ── ③ 정글 핀볼 구역 ── */
  function drawPinballZone(ctx, vx, vy, vw, vh, y0, y1) {
    const top = Math.max(Z_CAVE, y0), bot = Math.min(Z_PIN, y1);
    const g = ctx.createLinearGradient(0, Z_CAVE, 0, Z_PIN);
    g.addColorStop(0, '#33501F'); g.addColorStop(0.45, '#2E4A1F'); g.addColorStop(1, '#3C5F29');
    ctx.fillStyle = g; ctx.fillRect(vx - 4, top, vw + 8, bot - top + 2);
    ctx.save();
    ctx.beginPath(); ctx.rect(vx - 4, top, vw + 8, bot - top); ctx.clip();
    /* 큰 잎사귀 실루엣 */
    for (let i = 0; i < 7; i++) {
      const lx = 80 + hash(i * 2.3 + 1) * (W - 160), ly = Z_CAVE + 120 + i * 140 + hash(i * 5.1) * 60;
      ctx.save(); ctx.translate(lx, ly); ctx.rotate((hash(i * 9.7) - 0.5) * 1.6);
      ctx.fillStyle = 'rgba(150,205,110,.075)';
      ctx.beginPath(); ctx.ellipse(0, 0, 120, 42, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(70, 30, 96, 32, 0.5, 0, TAU); ctx.fill();
      ctx.restore();
    }
    /* 줄기·덩굴 */
    ctx.strokeStyle = 'rgba(140,196,100,.13)'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    for (let i = 0; i < 5; i++) {
      const gx = 100 + i * 170;
      ctx.beginPath(); ctx.moveTo(gx, Z_CAVE + 60);
      ctx.bezierCurveTo(gx + 30, Z_CAVE + 260, gx - 34, Z_CAVE + 520, gx + 12, Z_CAVE + 860);
      ctx.stroke();
    }
    ctx.restore();
    /* 위쪽 — 흙 동굴과 이어지는 물결 덤불 경계 */
    const hedge = (yy, r, col, step) => { ctx.fillStyle = col; for (let x = vx - 60; x < vx + vw + 80; x += step) { ctx.beginPath(); ctx.arc(x, yy, r, 0, TAU); ctx.fill(); } };
    if (top < Z_CAVE + 120) { hedge(Z_CAVE + 6, 54, '#4A782D', 78); hedge(Z_CAVE + 40, 46, '#3A6126', 70); }
    /* 아래쪽 — 폭포로 이어지는 덤불 경계 */
    if (bot > Z_PIN - 120) { hedge(Z_PIN - 8, 50, '#335A22', 74); }
  }

  /* ── ④ 폭포 깔때기 · 결승 구역 ── */
  function drawWaterZone(ctx, vx, vy, vw, vh, y0, y1) {
    const top = Math.max(Z_PIN, y0), bot = Math.min(H, y1);
    const g = ctx.createLinearGradient(0, Z_PIN, 0, Z_PIN + 500);
    g.addColorStop(0, '#3A5E26'); g.addColorStop(1, '#325222');
    const XL = Math.min(-10, vx - 10), XR = Math.max(W + 10, vx + vw + 10);
    ctx.fillStyle = g; ctx.fillRect(vx - 4, top, vw + 8, bot - top + 2);
    /* 깔때기 내부(초록 숲) — 좌우 여백까지 꽉 차게 */
    ctx.fillStyle = '#365A25';
    ctx.beginPath(); ctx.moveTo(XL, Z_PIN); ctx.lineTo(XR, Z_PIN); ctx.lineTo(560, 2876); ctx.lineTo(300, 2876); ctx.closePath(); ctx.fill();
    /* 절벽 — 결승 뷰에서 화면 좌우 끝까지 이어지게 바깥으로 넓힌다 */
    const cliff = (pts) => {
      ctx.save();
      ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.closePath();
      ctx.fillStyle = '#A97B50'; ctx.fill();
      ctx.save(); ctx.clip();
      ctx.strokeStyle = 'rgba(255,230,190,.20)'; ctx.lineWidth = 10; ctx.lineCap = 'round';
      for (let yy = Z_PIN + 20; yy < H; yy += 56) {
        ctx.beginPath();
        for (let x = XL; x <= XR; x += 36) { const py = yy + Math.sin(x * 0.03 + yy * 0.06) * 9; if (x === XL) ctx.moveTo(x, py); else ctx.lineTo(x, py); }
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(70,40,15,.28)'; ctx.lineWidth = 8;
      for (let yy = Z_PIN + 48; yy < H; yy += 56) {
        ctx.beginPath();
        for (let x = XL; x <= XR; x += 36) { const py = yy + Math.sin(x * 0.03 + yy * 0.06 + 1.4) * 9; if (x === XL) ctx.moveTo(x, py); else ctx.lineTo(x, py); }
        ctx.stroke();
      }
      ctx.restore();
      ctx.lineWidth = 8; ctx.strokeStyle = '#5E3F22'; ctx.stroke();
      ctx.restore();
    };
    cliff([[XL, Z_PIN], [300, 2876], [300, H], [XL, H]]);
    cliff([[XR, Z_PIN], [560, 2876], [560, H], [XR, H]]);
    /* 아래쪽 어두운 덤불 */
    const bush = (x, y, r, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); };
    /* 아래쪽 모서리 덤불 — 결승 뷰에서 좌우 끝(절벽 바깥 모서리)에 자연스럽게 걸치게 XL/XR 기준 */
    bush(XL + 60, 3440, 96, '#2C5722'); bush(XL + 140, 3540, 82, '#2C5722'); bush(XL + 30, 3620, 96, '#285020'); bush(XL + 190, 3660, 70, '#264D1E');
    bush(XR - 60, 3440, 96, '#2C5722'); bush(XR - 140, 3540, 82, '#2C5722'); bush(XR - 30, 3620, 96, '#285020'); bush(XR - 190, 3660, 70, '#264D1E');
    bush(230, 3700, 76, '#264D1E'); bush(630, 3700, 76, '#264D1E');
    /* 폭포 수로 (물) */
    const wg = ctx.createLinearGradient(0, WATER_Y, 0, H);
    wg.addColorStop(0, '#86DAF9'); wg.addColorStop(0.45, '#55C0F0'); wg.addColorStop(1, '#3BA9E4');
    ctx.fillStyle = wg; ctx.fillRect(300, 2884, 260, H - 2884);
    /* 물결 무늬 */
    ctx.save(); ctx.beginPath(); ctx.rect(300, 2884, 260, H - 2884); ctx.clip();
    ctx.strokeStyle = 'rgba(205,244,255,.55)'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    for (let yy = 2964; yy < H; yy += 92) {
      ctx.beginPath();
      for (let x = 300; x <= 560; x += 10) { const py = yy + Math.sin((x + (yy % 184 ? 0 : 40)) * 0.085) * 9; if (x === 300) ctx.moveTo(x, py); else ctx.lineTo(x, py); }
      ctx.stroke();
    }
    /* 반짝이 */
    const tw = D.engine ? D.engine.time : 0;
    for (let i = 0; i < 12; i++) {
      const sx = 330 + hash(i * 3.7) * 200, sy = 2920 + hash(i * 7.3) * 760;
      const a = 0.45 + 0.4 * Math.sin(tw * 2.4 + i * 1.7);
      ctx.strokeStyle = `rgba(255,255,255,${a.toFixed(2)})`; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(sx, sy - 10); ctx.lineTo(sx, sy + 10); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(sx - 5, sy); ctx.lineTo(sx + 5, sy); ctx.stroke();
    }
    ctx.restore();
    /* 물 표면 거품 */
    ctx.fillStyle = '#E9FAFF';
    for (let x = 300; x <= 560; x += 26) { ctx.beginPath(); ctx.arc(x, 2888, 15, 0, TAU); ctx.fill(); }
    ctx.fillRect(300, 2888, 260, 22);
    /* 수로 양옆 갈색 띠(절벽 안쪽 그림자) */
    ctx.fillStyle = 'rgba(70,44,20,.35)'; ctx.fillRect(300, 2884, 8, H - 2884); ctx.fillRect(552, 2884, 8, H - 2884);
    /* 결승선 — 반짝이는 금빛 리본 */
    const pulse = 0.72 + 0.28 * Math.sin((D.engine ? D.engine.time : 0) * 3.2);
    ctx.save();
    ctx.shadowColor = 'rgba(255,232,120,.95)'; ctx.shadowBlur = 22;
    ctx.fillStyle = `rgba(255,246,196,${pulse.toFixed(2)})`;
    ctx.fillRect(306, FINISH_Y - 5, 248, 10);
    ctx.restore();
    ctx.fillStyle = '#fff'; ctx.fillRect(306, FINISH_Y - 1.5, 248, 3);
  }
  function drawFunnelGrass(ctx) {
    /* 깔때기 경사 위 잔디 띠 + 수로 입구까지 내려오는 잔디 */
    const slope = (x1, y1, x2, y2) => {
      ctx.save(); ctx.lineCap = 'round';
      ctx.strokeStyle = '#5A9C2E'; ctx.lineWidth = 32;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      ctx.strokeStyle = '#7CC23A'; ctx.lineWidth = 24;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      ctx.strokeStyle = '#A6E05E'; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(x1 + Math.sign(x2 - x1) * 6, y1 + 8); ctx.lineTo(x2 - Math.sign(x2 - x1) * 4, y2 - 6); ctx.stroke();
      ctx.restore();
    };
    slope(0, Z_PIN - 4, 300, 2876);
    slope(W, Z_PIN - 4, 560, 2876);
  }

  /* ── 토템·돌 블록 + 버섯 범퍼 ── */
  function drawBlocksAndBumps(ctx, e) {
    const t = e.time;
    const boxes = e.course.boxes;
    for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i];
      if (b.kind === 'ramp') continue;
      drawBlock(ctx, b);
    }
    const ms = e.course.mushrooms;
    for (let i = 0; i < ms.length; i++) drawMushroom(ctx, ms[i], t);
  }
  function drawBlock(ctx, b) {
    const h = b.hx + 4;
    ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.ang);
    if (b.kind === 'totem') {
      rr(ctx, -h, -h, h * 2, h * 2, 17);
      ctx.fillStyle = '#3D2B10'; ctx.fill();
      rr(ctx, -h + 4, -h + 4, h * 2 - 8, h * 2 - 8, 14);
      const g = ctx.createLinearGradient(0, -h, 0, h);
      g.addColorStop(0, '#FFE066'); g.addColorStop(0.55, '#F3C93E'); g.addColorStop(1, '#E0AC2A');
      ctx.fillStyle = g; ctx.fill();
      /* 초록 잎 모서리 */
      ctx.save(); rr(ctx, -h + 4, -h + 4, h * 2 - 8, h * 2 - 8, 14); ctx.clip();
      ctx.fillStyle = '#5FBB49'; ctx.beginPath(); ctx.arc(-h, -h, 46, 0, TAU); ctx.fill();
      ctx.fillStyle = '#74CE5B'; ctx.beginPath(); ctx.arc(-h + 10, -h + 4, 30, 0, TAU); ctx.fill();
      ctx.restore();
      /* 얼굴 — 눈 · 웃는 입 */
      ctx.fillStyle = '#1D5E58';
      ctx.beginPath(); ctx.ellipse(-15, -5, 8.5, 10, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(15, -5, 8.5, 10, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(-13, -8, 3, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(17, -8, 3, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#1D5E58'; ctx.lineWidth = 6.5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-19, 10); ctx.quadraticCurveTo(0, 30, 19, 10); ctx.stroke();
      ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-13, 14); ctx.quadraticCurveTo(0, 20, 13, 14);
      ctx.strokeStyle = '#fff'; ctx.stroke();
      /* 하이라이트 */
      rr(ctx, -h + 8, -h + 8, h * 2 - 16, 8, 4); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fill();
    } else {
      rr(ctx, -h, -h, h * 2, h * 2, 15);
      ctx.fillStyle = '#2B394B'; ctx.fill();
      rr(ctx, -h + 4, -h + 4, h * 2 - 8, h * 2 - 8, 12);
      const g = ctx.createLinearGradient(-h, -h, h, h);
      g.addColorStop(0, '#93A6C0'); g.addColorStop(0.5, '#7387A3'); g.addColorStop(1, '#51627B');
      ctx.fillStyle = g; ctx.fill();
      rr(ctx, -h + 11, -h + 11, h * 2 - 22, h * 2 - 22, 9);
      ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.lineWidth = 4; ctx.stroke();
      /* 소용돌이 무늬 */
      ctx.strokeStyle = '#A9EDF5'; ctx.lineWidth = 8; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath();
      for (let i = 0; i <= 30; i++) { const k = i / 30; const a = k * Math.PI * 2.55 - 0.6; const rr2 = 4 + k * 24; const px = Math.cos(a) * rr2, py = Math.sin(a) * rr2; if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); }
      ctx.stroke();
      rr(ctx, -h + 8, -h + 8, h * 2 - 16, 7, 3.5); ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.fill();
    }
    ctx.restore();
  }
  function drawMushroom(ctx, m, t) {
    const pop = clamp(1 - (t - m.popT) / 0.3, 0, 1);
    const sc = 1 + 0.16 * Math.sin(pop * Math.PI);
    ctx.save(); ctx.translate(m.x, m.y); ctx.scale(sc, sc); ctx.rotate(pop * 0.12 * Math.sin(m.popDir || 0));
    const r = m.r;
    /* 그림자 */
    ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.ellipse(0, r * 0.92, r * 0.86, r * 0.2, 0, 0, TAU); ctx.fill();
    /* 얼굴 부분(크림) */
    ctx.fillStyle = '#FFE8CC'; ctx.strokeStyle = '#7A3A28'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.ellipse(0, r * 0.42, r * 0.74, r * 0.5, 0, 0, TAU); ctx.fill(); ctx.stroke();
    /* 볼 */
    ctx.fillStyle = 'rgba(244,140,130,.55)';
    ctx.beginPath(); ctx.arc(-r * 0.42, r * 0.48, r * 0.13, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(r * 0.42, r * 0.48, r * 0.13, 0, TAU); ctx.fill();
    /* 눈 */
    ctx.fillStyle = '#3A1D16';
    ctx.beginPath(); ctx.ellipse(-r * 0.28, r * 0.36, r * 0.11, r * 0.14, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(r * 0.28, r * 0.36, r * 0.11, r * 0.14, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(-r * 0.25, r * 0.31, r * 0.035, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(r * 0.31, r * 0.31, r * 0.035, 0, TAU); ctx.fill();
    /* 웃는 입 */
    ctx.strokeStyle = '#7A3A28'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, r * 0.52, r * 0.16, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    /* 빨간 갓 */
    ctx.fillStyle = '#E9433E'; ctx.strokeStyle = '#8E2620'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(-r * 1.02, r * 0.04);
    ctx.bezierCurveTo(-r * 1.04, -r * 0.92, -r * 0.5, -r * 1.16, 0, -r * 1.16);
    ctx.bezierCurveTo(r * 0.5, -r * 1.16, r * 1.04, -r * 0.92, r * 1.02, r * 0.04);
    ctx.quadraticCurveTo(0, r * 0.2, -r * 1.02, r * 0.04); ctx.closePath(); ctx.fill(); ctx.stroke();
    /* 갓 반점 */
    ctx.save(); ctx.beginPath(); ctx.moveTo(-r * 1.02, r * 0.04);
    ctx.bezierCurveTo(-r * 1.04, -r * 0.92, -r * 0.5, -r * 1.16, 0, -r * 1.16);
    ctx.bezierCurveTo(r * 0.5, -r * 1.16, r * 1.04, -r * 0.92, r * 1.02, r * 0.04);
    ctx.quadraticCurveTo(0, r * 0.2, -r * 1.02, r * 0.04); ctx.closePath(); ctx.clip();
    ctx.fillStyle = 'rgba(255,225,215,.92)';
    [[-0.5, -0.55, 0.16], [0.15, -0.8, 0.14], [0.55, -0.42, 0.13], [-0.08, -0.34, 0.1]].forEach(([dx, dy, rr2]) => { ctx.beginPath(); ctx.ellipse(dx * r, dy * r, rr2 * r, rr2 * r * 0.8, 0, 0, TAU); ctx.fill(); });
    ctx.restore();
    /* 윤기 */
    ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, -r * 0.06, r * 0.82, Math.PI * 1.12, Math.PI * 1.42); ctx.stroke();
    ctx.restore();
  }

  /* ── 학생(원숭이·너구리) + 이름표 ── */
  function drawBalls(ctx, e) {
    const bs = e.balls;
    const sprSize = 72;
    /* 그림자 + 캐릭터(회전) */
    for (let i = 0; i < bs.length; i++) {
      const b = bs[i]; if (b.done) continue;
      const img = D.imgs[b.sprite];
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,.16)';
      ctx.beginPath(); ctx.ellipse(b.x + 3, b.y + b.r * 0.72, b.r * 0.82, b.r * 0.3, 0, 0, TAU); ctx.fill();
      ctx.translate(b.x, b.y);
      const fin = b.finished ? 1 + 0.12 * Math.max(0, 1 - (e.time - b.finishT) * 3) : 1;
      ctx.scale(fin, fin);
      ctx.rotate(b.ang);
      if (img && img.complete && img.naturalWidth) {
        ctx.drawImage(img, -sprSize / 2 + 2, -sprSize / 2 + 2, sprSize - 4, sprSize - 4);
      } else {
        ctx.fillStyle = b.sprite === 'monkey' ? '#B97A4A' : '#E08A3C';
        ctx.beginPath(); ctx.arc(0, 0, b.r + 3, 0, TAU); ctx.fill();
        ctx.fillStyle = '#FFE9CF'; ctx.beginPath(); ctx.arc(0, 2, b.r * 0.55, 0, TAU); ctx.fill();
      }
      ctx.restore();
    }
    /* 이름표 배지 — 또렷하게, 회전 없이 (아주 작게 축소된 폰 출발 전 화면에서는 글씨가 뭉개지지 않게 숨김) */
    if (D.cam.z < 0.45) return;
    ctx.font = '700 19px MapoHanareum, "Noto Color Emoji", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (let i = 0; i < bs.length; i++) {
      const b = bs[i]; if (b.done) continue;
      const txt = String(b.name || '');
      if (!txt) continue;
      const tw = ctx.measureText(txt).width;
      const bw = tw + 22, bh = 27;
      const bx = b.x - bw / 2, by = b.y + b.r + 7;
      ctx.fillStyle = 'rgba(34,30,26,.86)';
      rr(ctx, bx, by, bw, bh, 8); ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(txt, b.x, by + bh / 2 + 1);
    }
  }

  /* ── 월드 이펙트(고리·먼지·글자) ── */
  function drawFx(ctx) {
    const fx = D.fx; if (!fx.length) return;
    for (let i = 0; i < fx.length; i++) {
      const p = fx[i]; const k = p.t / p.life;
      if (p.type === 'ring') {
        ctx.globalAlpha = Math.max(0, 1 - k);
        ctx.strokeStyle = p.col; ctx.lineWidth = p.w * (1 - k * 0.5);
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r0 + (p.r1 - p.r0) * k, 0, TAU); ctx.stroke();
      } else if (p.type === 'dust') {
        ctx.globalAlpha = Math.max(0, 0.65 * (1 - k));
        ctx.fillStyle = p.col || '#F3E3C8';
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (0.6 + k * 0.8), 0, TAU); ctx.fill();
      } else if (p.type === 'spark') {
        ctx.globalAlpha = Math.max(0, 1 - k);
        ctx.fillStyle = p.col;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (1 - k * 0.6), 0, TAU); ctx.fill();
      } else if (p.type === 'text') {
        ctx.globalAlpha = Math.max(0, 1 - k * k);
        ctx.font = `700 ${p.size}px MapoHanareum, sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(255,255,255,.96)';
        ctx.strokeText(p.text, p.x, p.y - k * 26);
        ctx.fillStyle = p.col; ctx.fillText(p.text, p.x, p.y - k * 26);
      }
    }
    ctx.globalAlpha = 1;
  }
  function addRing(x, y, r0, r1, col, w, life) { if (D.fx.length > 170) return; D.fx.push({ type: 'ring', x, y, r0, r1, col, w: w || 7, t: 0, life: life || 0.36 }); }
  function addText(x, y, text, col, size) { if (D.fx.length > 170) return; D.fx.push({ type: 'text', x, y, text, col, size: size || 30, t: 0, life: 0.62 }); }
  function addSparks(x, y, n, cols, sp) {
    for (let i = 0; i < n; i++) {
      if (D.fx.length > 180) break;
      const a = Math.random() * TAU, v = (sp || 180) * (0.4 + Math.random() * 0.8);
      D.fx.push({ type: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, r: 4 + Math.random() * 4, col: cols[Math.floor(Math.random() * cols.length)], t: 0, life: 0.4 + Math.random() * 0.35 });
    }
  }
  function addDust(x, y, n) { for (let i = 0; i < n; i++) { if (D.fx.length > 180) break; D.fx.push({ type: 'dust', x: x + (Math.random() - 0.5) * 20, y: y + (Math.random() - 0.5) * 12, vx: (Math.random() - 0.5) * 60, vy: -20 - Math.random() * 40, r: 5 + Math.random() * 6, t: 0, life: 0.4 + Math.random() * 0.3 }); } }
  function updateFx(dt) {
    for (let i = D.fx.length - 1; i >= 0; i--) {
      const p = D.fx[i]; p.t += dt;
      if (p.type === 'dust' || p.type === 'spark') { p.x += (p.vx || 0) * dt; p.y += (p.vy || 0) * dt; if (p.vy !== undefined) p.vy += 220 * dt; }
      if (p.t >= p.life) D.fx.splice(i, 1);
    }
    for (let i = D.confetti.length - 1; i >= 0; i--) {
      const c = D.confetti[i]; c.t += dt;
      c.vy += 420 * dt; c.vx *= (1 - 0.9 * dt); c.x += c.vx * dt; c.y += c.vy * dt; c.rot += c.vr * dt;
      if (c.t >= c.life) D.confetti.splice(i, 1);
    }
  }
  function drawScreenFx(ctx, cw, ch) {
    const cs = D.confetti; if (!cs.length) return;
    for (let i = 0; i < cs.length; i++) {
      const c = cs[i]; const a = clamp((c.life - c.t) / 0.5, 0, 1);
      ctx.save(); ctx.globalAlpha = a; ctx.translate(c.x, c.y); ctx.rotate(c.rot); ctx.fillStyle = c.col;
      if (c.shape) { ctx.beginPath(); ctx.arc(0, 0, c.w * 0.55, 0, TAU); ctx.fill(); } else ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
      ctx.restore();
    }
  }
  const CONF_COLS = ['#F5A623', '#E05545', '#3FA65B', '#3D8BDB', '#E87BA4', '#FFD84D', '#8B5CD6', '#FFF6DC'];
  function burstConfettiScreen(count) {
    const W2 = D.dims.cw, H2 = D.dims.ch;
    for (let i = 0; i < count; i++) {
      D.confetti.push({
        x: W2 * (0.2 + Math.random() * 0.6), y: H2 * (0.25 + Math.random() * 0.2),
        vx: (Math.random() - 0.5) * 520, vy: -140 - Math.random() * 300, rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 12,
        w: 6 + Math.random() * 6, h: 9 + Math.random() * 8, col: CONF_COLS[Math.floor(Math.random() * CONF_COLS.length)],
        shape: Math.random() < 0.3, t: 0, life: 1.6 + Math.random() * 1.2
      });
    }
  }

  /* ══════════ 왼쪽 전체맵(미니맵) ══════════ */
  function drawMinimap() {
    const ctx = D.mapCtx; const { mw, mh, dpr } = D.dims;
    if (!ctx || mw < 10 || mh < 10) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, mw, mh);
    const sc = Math.min(mw / W, mh / H);
    const ox = (mw - W * sc) / 2, oy = (mh - H * sc) / 2;
    const X = (x) => ox + x * sc, Y = (y) => oy + y * sc;
    /* 구역 색 */
    ctx.fillStyle = '#9EDB86'; ctx.fillRect(X(0), Y(0), W * sc, (Z_START) * sc);
    ctx.fillStyle = '#5C3A20'; ctx.fillRect(X(0), Y(Z_START), W * sc, (Z_CAVE - Z_START) * sc);
    ctx.fillStyle = '#34522A'; ctx.fillRect(X(0), Y(Z_CAVE), W * sc, (Z_PIN - Z_CAVE) * sc);
    ctx.fillStyle = '#3A5E26'; ctx.fillRect(X(0), Y(Z_PIN), W * sc, (H - Z_PIN) * sc);
    /* 깔때기 · 폭포 */
    ctx.fillStyle = '#A97B50'; ctx.beginPath(); ctx.moveTo(X(0), Y(Z_PIN)); ctx.lineTo(X(300), Y(2876)); ctx.lineTo(X(300), Y(H)); ctx.lineTo(X(0), Y(H)); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(X(W), Y(Z_PIN)); ctx.lineTo(X(560), Y(2876)); ctx.lineTo(X(560), Y(H)); ctx.lineTo(X(W), Y(H)); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#5BC4F2'; ctx.fillRect(X(300), Y(2884), 260 * sc, (H - 2884) * sc);
    /* 흙 경사로 — 충돌체 그대로 축소 */
    const e = D.engine;
    if (e) {
      ctx.lineCap = 'round'; ctx.lineWidth = Math.max(2.5, 26 * sc + 1.5); ctx.strokeStyle = '#C9966A';
      for (const s of e.course.segs) {
        if (s.kind === 'ramp') { ctx.beginPath(); ctx.moveTo(X(s.x1), Y(s.y1)); ctx.lineTo(X(s.x2), Y(s.y2)); ctx.stroke(); }
      }
      /* 블록·버섯 점 */
      for (const b of e.course.boxes) { if (b.kind === 'ramp') continue; ctx.fillStyle = b.kind === 'totem' ? '#F2CF3F' : '#8296B0'; ctx.fillRect(X(b.x) - 2.5, Y(b.y) - 2.5, 5, 5); }
      for (const m of e.course.mushrooms) { ctx.fillStyle = '#E9433E'; ctx.beginPath(); ctx.arc(X(m.x), Y(m.y), 3, 0, TAU); ctx.fill(); }
      /* 학생 점 */
      for (const b of e.balls) {
        if (b.done) continue;
        ctx.fillStyle = b.finished ? '#FFE066' : b.color;
        ctx.beginPath(); ctx.arc(X(clamp(b.x, 0, W)), Y(clamp(b.y, 0, H - 20)), b.finished ? 3.6 : 3, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(40,30,20,.55)'; ctx.lineWidth = 0.8; ctx.stroke();
      }
      /* 현재 카메라 박스 */
      const vw = D.dims.cw / D.cam.z, vh = D.dims.ch / D.cam.z;
      const rx = Math.max(0, D.cam.x), ry = Math.max(0, D.cam.y), rw = Math.min(W, vw), rh = Math.min(H, vh);
      ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.lineWidth = 1.8;
      ctx.strokeRect(X(rx) + 0.5, Y(ry) + 0.5, rw * sc, rh * sc);
      ctx.fillStyle = 'rgba(255,255,255,.10)'; ctx.fillRect(X(rx), Y(ry), rw * sc, rh * sc);
    }
    /* 결승선 표시 */
    ctx.fillStyle = '#FFE066'; ctx.fillRect(X(306), Y(FINISH_Y) - 1, 248 * sc, 2.5);
  }

  /* ══════════ 오른쪽 순위 리스트 ══════════ */
  function currentList() {
    const e = D.engine; if (!e) return [];
    if (D.status === 'idle') return e.balls.slice();     // 출발 전 — 출전 명단(무작위 자리 순)
    return e.standings();
  }
  function updateRanks(force) {
    const list = currentList(); const e = D.engine;
    const key = D.status + '|' + list.map((b) => b.i).join(',');
    if (!force && key === D.lastRankKey) return;
    D.lastRankKey = key;
    els.rankList.innerHTML = list.map((b, k) => {
      const top = (D.status !== 'idle' && k < 3) ? ' top' + (k + 1) : '';
      const fin = (D.status === 'running' && b.finished) ? ' fin' : '';
      return `<li class="dr-rk${top}${fin}"><span class="dr-rk-n">${k + 1}</span><span class="dr-rk-nm">${CT.esc(b.name)}</span></li>`;
    }).join('');
    if (D.status === 'idle' && e && e.balls.length) els.rankList.classList.add('idle'); else els.rankList.classList.remove('idle');
  }

  /* ══════════ 이벤트 → 소리 · 이펙트 ══════════ */
  function sndOk(kind, minGap) {
    const now = performance.now() / 1000;
    if (now - D.snd[kind] < minGap) return false;
    D.snd[kind] = now; return true;
  }
  function consumeEvents() {
    const evs = D.engine.takeEvents();
    for (let i = 0; i < evs.length; i++) {
      const ev = evs[i];
      if (ev.type === 'hit') {
        const k = ev.kind;
        if (k === 'bumper') {
          addRing(ev.x, ev.y, 12, 72, '#FFE066', 9, 0.4);
          addRing(ev.x, ev.y, 8, 52, '#FF8A7A', 6, 0.32);
          addText(ev.x, ev.y - 32, '뽕!', '#D62F2A', 36);
          if (sndOk('bumper', 0.075)) CT.audio.bumper();
        } else if (k === 'totem' || k === 'block') {
          addRing(ev.x, ev.y, 8, 46, '#FFF4D0', 6, 0.28);
          if (ev.v > 210) addText(ev.x, ev.y - 24, '톡!', k === 'totem' ? '#B36A00' : '#3B587A', 28);
          if (ev.v > 160 && sndOk('block', 0.06)) { if (k === 'totem') CT.audio.blockTock(); else CT.audio.softTock(); }
        } else if (k === 'ramp' || k === 'cliff') {
          addDust(ev.x, ev.y, 3);
          if (ev.v > 420) addDust(ev.x, ev.y, 3);
          if (ev.v > 260 && sndOk('ramp', 0.11)) CT.audio.softTock();
        }
      } else if (ev.type === 'splash') {
        addRing(ev.x, ev.y, 10, 66, '#E9FAFF', 8, 0.42);
        addSparks(ev.x, ev.y, 6, ['#E9FAFF', '#B9ECFF', '#FFFFFF'], 200);
        if (sndOk('splash', 0.1)) CT.audio.splash();
      } else if (ev.type === 'winner') {
        D.winner = ev.ball;
        burstConfettiScreen(120);
        CT.audio.fanfare();
        els.liveTxt.textContent = `🏆 1위 ${ev.ball.name}!`;
        if (D.cb && D.cb.onWinner) D.cb.onWinner(ev.ball);
      } else if (ev.type === 'finish') {
        addSparks(ev.ball.x, ev.ball.y, ev.rank === 1 ? 16 : 7, ['#FFE066', '#FFFFFF', '#FFD1E8', '#B9ECFF'], 260);
        addRing(ev.ball.x, ev.ball.y, 16, 84, '#FFF3B0', 8, 0.45);
        if (ev.rank > 1 && sndOk('ding', 0.09)) CT.audio.finishDing(ev.rank);
      }
    }
  }

  /* ══════════ 실행 루프 ══════════ */
  function start() {
    if (D.status !== 'idle' || !D.engine || !D.pool.length) return false;
    hideResult();
    D.fx = []; D.confetti = []; D.winner = null; D.lastRankKey = '';
    CT.audio.unlock();
    D.engine.start();
    D.status = 'running';
    D.lastT = performance.now();
    if (D.cb && D.cb.onStatus) D.cb.onStatus('running');
    syncControls();
    els.liveTxt.textContent = '출발! 정글 코스로 쏟아진다!';
    CT.audio.dropStart();
    try { CT.audio.bgm.start(speedTempo(D.speed)); } catch (e) {}
    cancelAnimationFrame(D.raf);
    D.raf = requestAnimationFrame(frame);
    return true;
  }
  function speedTempo(s) { return s >= 2 ? 1.22 : s >= 1.5 ? 1.1 : 1; }
  function frame(now) {
    if (D.status !== 'running') return;
    const dtReal = Math.min(0.05, Math.max(0.001, (now - D.lastT) / 1000));
    D.lastT = now;
    D.engine.stepFrame(dtReal * D.speed);
    consumeEvents();
    updateFx(dtReal);
    updateCamera(dtReal);
    draw();
    drawMinimap();
    const lk = D.engine.order.length ? '🏆 1위 ' + D.engine.order[0].name + '!' : '';
    if (lk) { if (els.liveTxt.textContent !== lk) els.liveTxt.textContent = lk; }
    else {
      const lead = D.engine.standings()[0];
      if (lead) { const txt = `1위 ${lead.name} 질주 중!`; if (D.lastLiveKey !== txt) { D.lastLiveKey = txt; els.liveTxt.textContent = txt; } }
    }
    updateRanks(false);
    if (D.engine.allDone) { finishRun(); return; }
    D.raf = requestAnimationFrame(frame);
  }
  function finishRun() {
    cancelAnimationFrame(D.raf);
    D.status = 'done';
    try { CT.audio.bgm.stop(); } catch (e) {}
    const win = D.engine.order[0];
    D.winner = win || null;
    updateFx(0); updateCamera(0.2);
    draw(); drawMinimap(); updateRanks(true);
    syncControls();
    els.liveTxt.textContent = win ? `🏆 1위 ${win.name}!` : '결승!';
    if (D.cb && D.cb.onStatus) D.cb.onStatus('done');
    clearTimeout(D.resultTimer);
    D.resultTimer = setTimeout(() => { if (D.status === 'done' && !D.resultOpen) showResult(true); }, 750);
  }
  function stopRun() {
    cancelAnimationFrame(D.raf); D.raf = 0;
    clearTimeout(D.resultTimer);
    try { CT.audio.bgm.stop(); } catch (e) {}
  }

  /* ══════════ 풀(출전 학생) 설정 · 초기화 ══════════ */
  function setPool(pool, badge) {
    stopRun();
    hideResult(true);
    D.pool = (pool || []).slice(); D.badge = badge || '';
    D.fx = []; D.confetti = []; D.winner = null; D.finalHold = 0; D.status = 'idle'; D.lastRankKey = ''; D.lastLiveKey = '';
    D.engine = D.pool.length ? DE.createEngine(D.pool) : null;
    if (els.badge) els.badge.textContent = D.badge;
    D.cam.init = false; snapCamera();
    els.liveTxt.textContent = D.pool.length ? '출발을 기다리는 중!' : '이 조건에 맞는 학생이 없어요';
    updateRanks(true);
    syncControls();
    updateEmptyState();
    draw(); drawMinimap();
    if (D.cb && D.cb.onStatus) D.cb.onStatus('idle');
  }
  function updateEmptyState() {
    if (!els.empty) return;
    els.empty.hidden = D.pool.length > 0;
  }
  function reset() {
    stopRun(); hideResult(true);
    D.status = 'idle';
    D.engine = D.pool.length ? DE.createEngine(D.pool) : null;
    D.fx = []; D.confetti = []; D.winner = null; D.finalHold = 0; D.lastRankKey = ''; D.lastLiveKey = '';
    D.cam.init = false; snapCamera();
    els.liveTxt.textContent = D.pool.length ? '출발을 기다리는 중!' : '이 조건에 맞는 학생이 없어요';
    updateRanks(true); syncControls();
    if (D.cb && D.cb.onStatus) D.cb.onStatus('idle');
    draw(); drawMinimap();
  }
  function restartWithFreshPool() {
    hideResult(true); stopRun();
    let res = null;
    if (D.cb && D.cb.getPool) res = D.cb.getPool();
    if (res && res.pool) setPool(res.pool, res.badge); else reset();
    start();
  }
  function syncControls() {
    const st = D.status;
    if (els.start) {
      els.start.disabled = st !== 'idle' || !D.pool.length;
      els.start.textContent = st === 'running' ? '⏳ 달리는 중…' : st === 'done' ? '🏁 결승!' : '▶ 시작하기';
    }
    if (els.reset) els.reset.disabled = false;
    if (els.speed) els.speed.querySelectorAll('button').forEach((b) => b.classList.toggle('on', Number(b.dataset.dspeed) === D.speed));
  }

  /* ══════════ 결과 팝업 ══════════ */
  let resConfettiRun = 0;
  function hideResult(silent) {
    D.resultOpen = false;
    resConfettiRun++;
    clearTimeout(D.resultTimer);
    if (els.result) { els.result.hidden = true; els.result.innerHTML = ''; }
  }
  function showResult(auto) {
    if (!D.engine) return;
    const e = D.engine;
    const done = D.status === 'done' || e.allDone;
    if (D.status === 'idle') { CT.toast('▶ 시작하기를 누르면 순위가 정해져요'); return; }
    const list = e.standings();
    if (!list.length) return;
    const win = list[0];
    D.resultOpen = true;
    const rows = list.map((b, i) => `<li class="dr-rl${i < 3 ? ' r' + (i + 1) : ''}"><span class="n">${i + 1}</span><span class="nm">${CT.esc(b.name)}</span></li>`).join('');
    els.result.innerHTML = `<canvas class="res-fx" aria-hidden="true"></canvas>
      <div class="dr-res-card" role="dialog" aria-modal="true" aria-label="우승 결과">
        <button class="dr-res-close" type="button" data-drclose aria-label="닫기">✕</button>
        <div class="dr-res-crown">${done ? '🏆' : '🐒'}</div>
        <div class="dr-res-kicker">${done ? '우승' : '현재 1위'}</div>
        <div class="dr-res-hero">
          <img class="dr-res-char" src="assets/drop/${win.sprite}.png" alt="">
          <div class="dr-res-wintxt"><span class="dr-res-1st">1위</span><b class="dr-res-name">${CT.esc(win.name)}</b></div>
        </div>
        <div class="dr-res-sub">${done ? `${e.n}명 중 1등! 오늘의 발표자예요 🎉` : '아직 다 달리지 않았어요 — 결과는 결승 후에 확정돼요!'}</div>
        <ol class="dr-res-list">${rows}</ol>
        <div class="dr-res-btns">
          <button class="btn ghost big" type="button" data-drclose>✕ 닫기</button>
          ${done ? '<button class="btn primary big" type="button" data-dragain>↻ 다시 뽑기</button>' : ''}
        </div>
      </div>`;
    els.result.hidden = false;
    els.result.querySelectorAll('[data-drclose]').forEach((b) => b.addEventListener('click', () => { CT.audio.tick(); hideResult(); if (D.status === 'idle') draw(); }));
    const again = els.result.querySelector('[data-dragain]');
    if (again) again.addEventListener('click', () => { CT.audio.tick(); hideResult(true); restartWithFreshPool(); });
    if (done) requestAnimationFrame(() => resConfetti(els.result.querySelector('.res-fx'), 170));
  }
  function resConfetti(canvas, count) {
    if (!canvas) return;
    const host = canvas.parentElement;
    const rect = host.getBoundingClientRect();
    const Wc = rect.width || window.innerWidth, Hc = rect.height || window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(Wc * dpr); canvas.height = Math.round(Hc * dpr);
    const c = canvas.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const run = ++resConfettiRun;
    const parts = [];
    for (let i = 0; i < count; i++) {
      const fromTop = Math.random() < 0.74;
      parts.push({
        x: fromTop ? Math.random() * Wc : Wc * (0.66 + Math.random() * 0.28), y: fromTop ? -30 - Math.random() * 60 : Hc * (0.2 + Math.random() * 0.3),
        vx: fromTop ? (Math.random() - 0.5) * 60 : -260 - Math.random() * 220, vy: fromTop ? 80 + Math.random() * 150 : -360 - Math.random() * 180,
        g: 240 + Math.random() * 110, rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 16,
        w: 5 + Math.random() * 6, h: 8 + Math.random() * 7, col: CONF_COLS[Math.floor(Math.random() * CONF_COLS.length)],
        t: 0, life: 2 + Math.random() * 1.4, shape: Math.random() < 0.3
      });
    }
    let last = performance.now();
    const tick = (now) => {
      if (run !== resConfettiRun) return;
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      c.clearRect(0, 0, Wc, Hc);
      let alive = 0;
      for (const p of parts) {
        if (p.t > p.life) continue;
        p.t += dt; alive++;
        p.vy += p.g * dt; p.vx *= (1 - 0.8 * dt); p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
        c.save(); c.globalAlpha = clamp((p.life - p.t) / 0.5, 0, 1); c.translate(p.x, p.y); c.rotate(p.rot); c.fillStyle = p.col;
        if (p.shape) { c.beginPath(); c.arc(0, 0, p.w * 0.55, 0, TAU); c.fill(); } else c.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        c.restore();
      }
      if (alive) requestAnimationFrame(tick); else c.clearRect(0, 0, Wc, Hc);
    };
    requestAnimationFrame(tick);
  }

  /* ══════════ 초기화 · 이벤트 연결 ══════════ */
  function init(cb) {
    els = {
      arena: $('#pkDropArena'), play: $('#drPlay'), canvas: $('#drCanvas'), mapCanvas: $('#drMap'), mapCanvasWrap: $('#drMapWrap'),
      badge: $('#drBadge'), liveTxt: $('#drLiveTxt'), exclude: $('#drExclude'),
      rankList: $('#drRankList'), rankCnt: $('#drRankCnt'), resultBtn: $('#drResultBtn'),
      start: $('#drStart'), reset: $('#drReset'), speed: $('#drSpeed'), sound: $('#drSound'),
      result: $('#drResult'), empty: $('#drEmpty')
    };
    D.cb = cb || null;
    D.ctx = els.canvas.getContext('2d');
    D.mapCtx = els.mapCanvas.getContext('2d');
    loadImages();
    els.start.addEventListener('click', () => start());
    els.reset.addEventListener('click', () => { CT.audio.tick(); reset(); });
    els.speed.addEventListener('click', (e) => {
      const b = e.target.closest('[data-dspeed]'); if (!b) return;
      const v = Number(b.dataset.dspeed);
      if (![1, 1.5, 2].includes(v)) return;
      D.speed = v; syncControls(); CT.audio.tick();
      try { if (D.status === 'running') CT.audio.bgm.setTempo(speedTempo(v)); } catch (err) {}
    });
    els.sound.addEventListener('click', () => { CT.audio.setEnabled(!CT.audio.enabled); });
    els.resultBtn.addEventListener('click', () => { CT.audio.tick(); showResult(false); });
    if (window.ResizeObserver) {
      let raf = 0;
      new ResizeObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => layout()); }).observe(els.play);
      new ResizeObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => layout()); }).observe(els.mapCanvasWrap);
    }
    window.addEventListener('resize', CT.debounce(() => layout(), 80));
  }

  CT.dropGame = {
    init, layout, setPool, reset, start, stopRun, draw, drawMinimap,
    onShow() { layout(); if (D.engine) { if (D.status === 'running') { try { CT.audio.bgm.start(speedTempo(D.speed)); } catch (e) {} } draw(); drawMinimap(); } },
    onHide() { try { CT.audio.bgm.stop(); } catch (e) {} },
    showResult, hideResult,
    get state() { return D; },
    _engine: () => D.engine
  };
})();
