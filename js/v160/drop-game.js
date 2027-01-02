/* ═══ 교실 도구 · 🙋 개인 뽑기 — 정글 드롭 게임 (그리기 · 카메라 · 미니맵 · 순위 · 결과팝업) v1.2.0 ═══
   물리(drop-engine.js) 위에 정글 코스를 캔버스로 그리고, 왼쪽 전체맵 · 오른쪽 순위 · 아래 조작 바를 묶는다. */
(function () {
  const CT = window.CT;
  const $ = CT.$;
  const DE = CT.dropEngine;
  const W = DE.W, H = DE.H, CX = DE.CX, Z_START = DE.Z_START, Z_CAVE = DE.Z_CAVE, Z_PIN = DE.Z_PIN;
  const WATER_Y = DE.WATER_Y, CONV_Y = DE.CONV_Y, CH_L = DE.CH_L, CH_R = DE.CH_R, FINISH_Y = DE.FINISH_Y, VIEW_H = DE.VIEW_H;
  const TAU = Math.PI * 2;
  const clamp = CT.clamp;

  const D = {
    status: 'idle', speed: 1, pool: [], badge: '', engine: null, raf: 0, lastT: 0,
    cam: { x: 0, y: 0, z: 1, init: false },
    dims: { cw: 0, ch: 0, dpr: 1, mw: 0, mh: 0 },
    fx: [], confetti: [], confettiRun: 0,
    imgs: {}, fontsReady: false, cb: null,
    winner: null, resultOpen: false, resultTimer: 0, finalHold: 0, bgmTension: false, fanfareDone: false,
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
  const IMG_SRC = { raccoon: 'raccoon.png', monkey: 'monkey.png', monkey_cute: 'monkey_cute.png', dino: 'dino_fossil.png', ammonite: 'ammonite_fossil.png' };
  function loadImages() {
    Object.keys(IMG_SRC).forEach((k) => {
      const im = new Image();
      im.onload = () => { D.imgs[k] = im; if (D.engine && (D.status === 'idle' || D.status === 'done')) { draw(); if (D.dims.mw) drawMinimap(); } };
      im.src = 'assets/drop/' + IMG_SRC[k];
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

  /* 카메라 — ‘선두 그룹’(아직 달리는 1등~5등)이 확대 화면 한 곳에 함께 모여 보이게 추적한다.
     y 가 클수록 앞선다(아래로 내려갈수록 선두). 1등이 화면 중단~아래쪽에 여유 있게 보이고
     5등까지 위쪽에 함께 들어오도록 세로 위치를 잡고, 간격이 아주 크면 과도하게 축소하지 않는 선(최대 22%)에서만 살짝 줌아웃한다.
     무리의 절반 이상이 폭포 깔때기 입구를 지나면 ‘결승 뷰’(깔때기+거품 폭포+결승선)로 자연 전환. */
  const FINAL_H = 930;                                   // 결승 뷰에 담는 월드 높이
  const LEAD_SPAN = 0.72;                                // 5등~1등이 차지할 화면 비율(위·아래 여유 14%씩)
  const ZOOM_MIN = 0.78;                                 // 최소 배율(zRun 대비) — 과도한 축소 방지
  function finalView() {
    const { cw, ch } = D.dims;
    const zRun = Math.max(cw / W, ch / VIEW_H);
    const z = Math.min(zRun, ch / FINAL_H);
    const vw = cw / z, vh = ch / z;
    const ty = clamp(Z_PIN - 190, 0, Math.max(0, H - vh));
    return { z, tx: (W - vw) / 2, ty };
  }
  function camTargets() {
    const { cw, ch } = D.dims;
    if (cw < 10 || ch < 10) return { z: 1, tx: 0, ty: 0 };
    const idle = D.status === 'idle' && !(D.engine && D.engine.started);
    const zRun = Math.max(cw / W, ch / VIEW_H);              // 달리는 중 — 세로로 너무 멀리 못 보게 확대
    const e = D.engine;
    const act = e ? e.balls.filter((b) => !b.finished && !b.done) : [];
    const inFinal = !!e && !idle && (D.finalHold > 0 || act.length === 0);
    if (idle) {                                              // 출발 전 — 하늘·야자수·출발 잔디(너구리 줄·화난 원숭이·바나나·뼈다귀)가 한눈에
      const z = Math.max(0.08, Math.min(cw / W, ch / 900));
      const vw = cw / z, vh = ch / z;
      const ty = clamp(330, 0, Math.max(0, H - vh));   /* v1.5.0: 출발 전 화면에서 귀여운 원숭이 범퍼·바나나까지 다 보이게 */
      return { z, tx: (W - vw) / 2, ty };
    }
    if (inFinal) return finalView();
    const z = zRun;
    const vw = cw / z, vh = ch / z;
    if (!e) return { z, tx: (W - vw) / 2, ty: 0 };
    if (act.length) {
      /* 선두 그룹: 1등(가장 앞 = y 가 가장 큼)부터 5등까지 */
      const s = act.slice().sort((a, b) => b.y - a.y);
      const k = Math.min(5, s.length);
      const y1 = s[0].y;                                 // 1등(가장 앞)
      const y5 = s[k - 1].y;                             // 5등(5명 미만이면 맨 뒤)
      const gap = Math.max(0, y1 - y5);
      /* 동적 줌 — 1등~5등이 화면(위 14% ~ 아래 86%)에 함께 들어오는 가장 큰 배율. ZOOM_MIN 밑으로는 줄이지 않는다 */
      let z = zRun;
      const needH = gap / LEAD_SPAN;
      if (ch / z < needH) z = Math.max(zRun * ZOOM_MIN, ch / needH);
      z = Math.min(zRun, z);
      const vw2 = cw / z, vh2 = ch / z;
      /* 세로: 1등이 화면 중단~아래(56~88%)에 오고, 5등은 그 위(14% 이상)에 함께 보이게.
         최소 배율에서도 5등이 위로 넘치면 1등이 잘리지 않는 선에서만 조금 내린다 */
      const gf = gap / vh2;
      const leadFrac = Math.min(0.88, Math.max(0.56, 0.50 + gf / 2));
      let ty = y1 - leadFrac * vh2;
      const topEdge = y5 - 0.06 * vh2;                   // 5등이 화면 맨 위 6% 안쪽으로는 나가지 않게
      if (ty > topEdge) ty = Math.max(topEdge, y1 - 0.92 * vh2);
      /* 좌우: 선두 그룹 5명의 평균 x */
      let cx = 0; for (let i = 0; i < k; i++) cx += s[i].x; cx /= k;
      const tx = vw2 >= W ? (W - vw2) / 2 : clamp(cx - vw2 / 2, 0, W - vw2);
      ty = clamp(ty, 0, Math.max(0, H - vh2));
      return { z, tx, ty };
    }
    return { z, tx: (W - vw) / 2, ty: H - vh };
  }
  function snapCamera() {
    const t = camTargets();
    D.cam.z = t.z; D.cam.x = t.tx; D.cam.y = t.ty; D.cam.init = true;
  }
  function updateCamera(dt) {
    const e = D.engine;
    if (e && D.status === 'running') {
      /* 무리의 절반 이상이 깔때기 입구(Z_PIN-60)를 지나면 결승 뷰로 전환해 잠시 유지 */
      const act = e.balls.filter((b) => !b.finished && !b.done);
      let past = 0;
      for (let i = 0; i < act.length; i++) if (act[i].y >= Z_PIN - 60) past++;
      if (act.length === 0 || past >= Math.max(1, Math.ceil(act.length * 0.65))) D.finalHold = 1.4;
      else D.finalHold = Math.max(0, D.finalHold - dt);
    } else if (D.status !== 'done') D.finalHold = 0;
    const t = camTargets();
    const run = D.status === 'running';
    const kz = 1 - Math.exp(-dt * (run ? 4.5 : 9));
    D.cam.z += (t.z - D.cam.z) * kz;
    const vw = D.dims.cw / D.cam.z, vh = D.dims.ch / D.cam.z;
    /* 부드러운 댐핑 + 최대 스크롤 속도 제한 — 선두가 빨리 내려가도 화면 안에서 놓치지 않게 */
    const kmax = 2.4;
    let dy = (t.ty - D.cam.y) * (1 - Math.exp(-dt * (run ? 6.2 : 9)));
    const capY = 2400 * dt; dy = clamp(dy, -capY * kmax, capY);
    let dx = (t.tx - D.cam.x) * (1 - Math.exp(-dt * (run ? 5.0 : 9)));
    const capX = 1800 * dt; dx = clamp(dx, -capX, capX);
    D.cam.y += dy; D.cam.x += dx;
    if (vw >= W) D.cam.x = (W - vw) / 2;
    else D.cam.x = clamp(D.cam.x, -2, W - vw + 2);
    D.cam.y = clamp(D.cam.y, 0, Math.max(0, H - vh));
    /* 안전장치 — 1등이 화면 위 10% ~ 아래 90% 밖으로 나가지 않게 (결승 뷰 전환 중에는 제외) */
    if (run && !(D.finalHold > 0)) {
      const e2 = D.engine;
      let y1 = -1;
      if (e2) { const bs = e2.balls; for (let i = 0; i < bs.length; i++) { const b = bs[i]; if (!b.finished && !b.done && b.y > y1) y1 = b.y; } }
      if (y1 > 0) {
        const vhNow = D.dims.ch / D.cam.z;
        const lo = y1 - 0.90 * vhNow, hi = y1 - 0.10 * vhNow;
        if (D.cam.y < lo) D.cam.y += (lo - D.cam.y) * (1 - Math.exp(-dt * 24));
        else if (D.cam.y > hi) D.cam.y += (hi - D.cam.y) * (1 - Math.exp(-dt * 24));
        D.cam.y = clamp(D.cam.y, 0, Math.max(0, H - vhNow));
      }
    }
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

  /* ── ① 출발 잔디 구역 (하늘 · 야자수 · 잔디 언덕 · 초록 지붕 쐐기) ── */
  function drawStartZone(ctx, vx, vy, vw, vh, y0, y1) {
    const top = Math.max(0, y0), bot = Math.min(Z_START + 20, y1);
    if (bot <= top) return;
    /* 연둣빛 정글 하늘 */
    if (top < 930) {
      const sky = ctx.createLinearGradient(0, 0, 0, 930);
      sky.addColorStop(0, '#DDF3C2'); sky.addColorStop(0.5, '#CDEEAD'); sky.addColorStop(1, '#BFE69B');
      ctx.fillStyle = sky; ctx.fillRect(vx - 4, top, vw + 8, Math.min(930, bot) - top + 2);
      ctx.save(); ctx.beginPath(); ctx.rect(vx - 4, top, vw + 8, Math.min(930, bot) - top); ctx.clip();
      ctx.fillStyle = 'rgba(240,251,218,.62)';
      [[110, 120, 120, 58], [330, 78, 150, 64], [620, 132, 140, 62], [770, 58, 100, 50], [210, 250, 130, 54], [540, 268, 150, 58]].forEach(([cx, cy, rx, ry]) => { ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU); ctx.fill(); });
      ctx.fillStyle = 'rgba(132,186,92,.22)';
      [[60, 470, 130, 44], [800, 500, 140, 48], [430, 420, 160, 50]].forEach(([cx, cy, rx, ry]) => { ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU); ctx.fill(); });
      ctx.restore();
      /* 좌우 가장자리 야자수(긴 줄기가 벽처럼) + 가운데 큰 야자수 */
      drawPalm(ctx, 16, 1030, 860, 8, 0.9);
      drawPalm(ctx, W - 16, 1030, 860, -8, 0.9);
      drawPalm(ctx, CX, 918, 486, 0, 1.0);
    }
    /* 잔디 언덕(뒤쪽 둥근 수풀) */
    if (bot > 900) {
      ctx.fillStyle = '#74C355';
      for (let i = 0; i < 14; i++) { ctx.beginPath(); ctx.arc(-18 + i * 68, 912, 52, 0, TAU); ctx.fill(); }
      /* 잔디 본체 — 초록 지붕 쐐기(▲)와 좌우 어깨 경사로 좌·우 두 터널 입구(113~295 · 541~723)를 만든다 */
      const gp = () => {
        ctx.beginPath();
        ctx.moveTo(-4, 934); ctx.lineTo(W + 4, 934); ctx.lineTo(W + 4, 1408);
        ctx.lineTo(723, Z_START); ctx.lineTo(541, Z_START); ctx.lineTo(CX + 12, 1372);
        ctx.lineTo(CX - 12, 1372); ctx.lineTo(295, Z_START); ctx.lineTo(113, Z_START); ctx.lineTo(-4, 1408);
        ctx.closePath();
      };
      const gg = ctx.createLinearGradient(0, 930, 0, Z_START);
      gg.addColorStop(0, '#6FB542'); gg.addColorStop(0.55, '#5BA032'); gg.addColorStop(1, '#4E9029');
      gp(); ctx.fillStyle = gg; ctx.fill();
      ctx.save(); gp(); ctx.clip();
      /* 풀결 무늬 */
      ctx.strokeStyle = 'rgba(40,96,26,.16)'; ctx.lineWidth = 12; ctx.lineCap = 'round';
      for (let yy = 990; yy < Z_START; yy += 84) {
        ctx.beginPath();
        for (let x = -20; x <= W + 20; x += 42) { const py = yy + Math.sin(x * 0.021 + yy * 0.05) * 9; if (x === -20) ctx.moveTo(x, py); else ctx.lineTo(x, py); }
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(255,255,255,.10)';
      for (let i = 0; i < 26; i++) { const fx = 20 + hash(i * 3.1) * (W - 40), fy = 960 + hash(i * 7.7) * 470; ctx.beginPath(); ctx.arc(fx, fy, 4.5, 0, TAU); ctx.fill(); }
      ctx.restore();
      /* 밝은 초록 잔디 테두리(지붕 쐐기·어깨 경사·터널 입구 턱) */
      const rim = () => {
        ctx.beginPath();
        ctx.moveTo(-4, 1408); ctx.lineTo(113, Z_START); ctx.lineTo(295, Z_START); ctx.lineTo(CX - 12, 1372);
        ctx.lineTo(CX + 12, 1372); ctx.lineTo(541, Z_START); ctx.lineTo(723, Z_START); ctx.lineTo(W + 4, 1408);
      };
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      rim(); ctx.strokeStyle = '#3C7A24'; ctx.lineWidth = 32; ctx.stroke();
      rim(); ctx.strokeStyle = '#7ECB45'; ctx.lineWidth = 24; ctx.stroke();
      rim(); ctx.strokeStyle = '#A9E667'; ctx.lineWidth = 11; ctx.stroke();
      /* 잔디 윗단 둥근 수풀 테두리 */
      ctx.fillStyle = '#4E942B';
      for (let i = 0; i < 13; i++) { ctx.beginPath(); ctx.arc(10 + i * 72, 940, 34, 0, TAU); ctx.fill(); }
      ctx.fillStyle = '#63AA39';
      for (let i = 0; i < 13; i++) { ctx.beginPath(); ctx.arc(34 + i * 72, 934, 28, 0, TAU); ctx.fill(); }
    }
  }
  function drawPalm(ctx, bx, by, h, lean, sc) {
    const topX = bx + lean, topY = by - h;
    ctx.save();
    ctx.lineCap = 'round';
    const trunk = () => { ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo(bx + lean * 0.2, by - h * 0.55, topX, topY); };
    ctx.strokeStyle = '#7C5228'; ctx.lineWidth = 28 * sc; trunk(); ctx.stroke();
    ctx.strokeStyle = '#C7985A'; ctx.lineWidth = 21 * sc; trunk(); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,235,190,.4)'; ctx.lineWidth = 5 * sc;
    ctx.beginPath(); ctx.moveTo(bx - 5 * sc, by); ctx.quadraticCurveTo(bx + lean * 0.2 - 5 * sc, by - h * 0.55, topX - 5 * sc, topY); ctx.stroke();
    ctx.strokeStyle = 'rgba(110,70,30,.5)'; ctx.lineWidth = 3.2 * sc;
    for (let k = 1; k <= 12; k++) {
      const t = k / 13;
      const mx = (1 - t) * (1 - t) * bx + 2 * (1 - t) * t * (bx + lean * 0.2) + t * t * topX;
      const my = (1 - t) * (1 - t) * by + 2 * (1 - t) * t * (by - h * 0.55) + t * t * topY;
      ctx.beginPath(); ctx.moveTo(mx - 10 * sc, my - 2 * sc); ctx.quadraticCurveTo(mx, my + 5 * sc, mx + 10 * sc, my - 2 * sc); ctx.stroke();
    }
    const cols = ['#2F8A45', '#3FA052', '#2F8A45', '#54B863', '#3FA052', '#2F8A45', '#54B863'];
    const angs = [-2.95, -2.3, -1.62, -0.92, -0.25, 0.42, 2.62];
    angs.forEach((a, i) => frond(ctx, topX, topY, a + (i % 2 ? 0.08 : -0.06), (i === 3 || i === 4 || i === 2 ? 118 : 104) * sc, cols[i], 0.2));
    ctx.fillStyle = '#8A5A30';
    ctx.beginPath(); ctx.arc(topX - 12 * sc, topY + 12 * sc, 12 * sc, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(topX + 12 * sc, topY + 14 * sc, 12 * sc, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(topX, topY + 22 * sc, 11 * sc, 0, TAU); ctx.fill();
    ctx.restore();
  }
  function frond(ctx, x, y, ang, len, col, droop) {
    const tx = x + Math.cos(ang) * len, ty = y + Math.sin(ang) * len + len * droop;
    const nx = -Math.sin(ang), ny = Math.cos(ang);
    const mx1 = x + Math.cos(ang) * len * 0.5 + nx * len * 0.26, my1 = y + Math.sin(ang) * len * 0.5 + ny * len * 0.26 + len * 0.04;
    const mx2 = x + Math.cos(ang) * len * 0.5 - nx * len * 0.26, my2 = y + Math.sin(ang) * len * 0.5 - ny * len * 0.26 + len * droop * 0.5;
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(mx1, my1, tx, ty); ctx.quadraticCurveTo(mx2, my2, x, y); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(20,72,30,.45)'; ctx.lineWidth = Math.max(2, len * 0.022);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo((mx1 + mx2) / 2, (my1 + my2) / 2, tx, ty); ctx.stroke();
    ctx.strokeStyle = 'rgba(20,72,30,.22)'; ctx.lineWidth = Math.max(1.5, len * 0.014);
    for (let k = 1; k <= 4; k++) {
      const t = k / 5;
      const px = (1 - t) * (1 - t) * x + 2 * (1 - t) * t * mx1 + t * t * tx;
      const py = (1 - t) * (1 - t) * y + 2 * (1 - t) * t * my1 + t * t * ty;
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + Math.cos(ang + 0.9) * len * 0.16, py + Math.sin(ang + 0.9) * len * 0.16); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + Math.cos(ang - 0.9) * len * 0.16, py + Math.sin(ang - 0.9) * len * 0.16); ctx.stroke();
    }
  }

  /* ── ② 흙 동굴 — 갈라지는 안개굴 터널 미로 (전체맵 사진 그대로) ──
     흙바탕을 짙은 터널색으로 깔고, 흙 덩어리(섬·흙띠·바깥 흙벽)를 그 위에 그린다 = 파인 터널이 그대로 보인다. */
  function dirtPolyPath(ctx, pts) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
  }
  function drawDirtPoly(ctx, pts) {
    ctx.save();
    /* 둥근 모서리 — 같은 다각형을 두껍게 stroke 한 뒤 채운다 */
    dirtPolyPath(ctx, pts);
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#B07F50'; ctx.lineWidth = 16; ctx.stroke();
    const g = ctx.createLinearGradient(0, pts[0][1], 0, pts[0][1] + 400);
    g.addColorStop(0, '#CDA273'); g.addColorStop(1, '#BE8E5C');
    ctx.fillStyle = g; ctx.fill();
    ctx.fillStyle = '#B07F50'; ctx.fill();
    /* 흙 벽돌 결 + 점박이 (클립 안에서만) */
    let minY = 1e9, maxY = -1e9; for (const p of pts) { if (p[1] < minY) minY = p[1]; if (p[1] > maxY) maxY = p[1]; }
    ctx.save(); dirtPolyPath(ctx, pts); ctx.clip();
    ctx.strokeStyle = 'rgba(120,78,38,.20)'; ctx.lineWidth = 6;
    let row = 0;
    for (let yy = minY + 26; yy < maxY + 30; yy += 52, row++) {
      const off = (row % 2) * 46;
      ctx.beginPath();
      for (let x = -40 + off; x < W + 40; x += 92) { ctx.moveTo(x, yy); ctx.lineTo(x + 46, yy); }
      ctx.stroke();
      ctx.beginPath();
      for (let x = -40 + off + 46; x < W + 40; x += 92) { ctx.moveTo(x + 40, yy); ctx.lineTo(x + 40, yy + 52); }
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(110,70,32,.22)';
    for (let i = 0; i < 40; i++) { const fx = 20 + hash(i * 2.7 + pts[0][1]) * (W - 40), fy = minY + hash(i * 5.3 + pts[0][0]) * Math.max(10, maxY - minY); ctx.beginPath(); ctx.arc(fx, fy, 3.2, 0, TAU); ctx.fill(); }
    ctx.restore();
    /* 테두리 */
    dirtPolyPath(ctx, pts);
    ctx.strokeStyle = 'rgba(52,30,12,.75)'; ctx.lineWidth = 7; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.restore();
  }
  function drawCaveZone(ctx, vx, vy, vw, vh, y0, y1) {
    const CA = DE.CAVE;
    const top = Math.max(1392, y0), bot = Math.min(Z_CAVE, y1);
    if (bot <= top) return;
    /* 짙은 터널 바탕 */
    const tg = ctx.createLinearGradient(0, 1500, 0, Z_CAVE);
    tg.addColorStop(0, '#4E2F17'); tg.addColorStop(0.5, '#452812'); tg.addColorStop(1, '#3E230E');
    ctx.fillStyle = tg; ctx.fillRect(vx - 4, top, vw + 8, bot - top + 2);
    /* 터널 안 흙먼지·발자국 결 */
    ctx.save(); ctx.beginPath(); ctx.rect(vx - 4, top, vw + 8, bot - top); ctx.clip();
    ctx.strokeStyle = 'rgba(255,225,180,.05)'; ctx.lineWidth = 18; ctx.lineCap = 'round';
    for (let yy = 1560; yy < Z_CAVE; yy += 110) {
      ctx.beginPath();
      for (let x = 0; x <= W; x += 44) { const py = yy + Math.sin(x * 0.023 + yy * 0.04) * 11; if (x === 0) ctx.moveTo(x, py); else ctx.lineTo(x, py); }
      ctx.stroke();
    }
    ctx.restore();
    /* 흙 덩어리들 — 바깥 흙벽 → 섬 → 흙띠 순서 */
    drawDirtPoly(ctx, CA.leftDirt);
    drawDirtPoly(ctx, CA.rightDirt);
    drawDirtPoly(ctx, CA.island1);
    drawDirtPoly(ctx, CA.rightBand);
    drawDirtPoly(ctx, CA.island2);
    drawDirtPoly(ctx, CA.island3a);
    drawDirtPoly(ctx, CA.island3b);
    drawDirtPoly(ctx, CA.bottomGem);
    /* 화석 — v1.5.0: 진짜 박물관 공룡 뼈 화석(티라노사우루스 골격) + 암모나이트 화석 일러스트
       (이미지가 아직 안 불러와졌을 때만 옛 벡터 그림으로 대신 보여 준다) */
    if (y0 < 2060 && y1 > 1690) drawFossilImage(ctx, 'dino', 412, 1880, 320, -0.04, () => drawTRex(ctx, 408, 1905, 1.0));
    if (y0 < 2340 && y1 > 2140) drawFossilImage(ctx, 'ammonite', 398, 2232, 122, 0.12, () => drawAmmonite(ctx, 398, 2228, 46));
    /* 동굴 바닥 → 핀볼 수풀 경계 */
    if (bot > Z_CAVE - 30) {
      ctx.fillStyle = '#4A782D';
      for (let x = vx - 60; x < vx + vw + 80; x += 74) { ctx.beginPath(); ctx.arc(x, Z_CAVE + 4, 46, 0, TAU); ctx.fill(); }
      ctx.fillStyle = '#3A6126';
      for (let x = vx - 60; x < vx + vw + 80; x += 66) { ctx.beginPath(); ctx.arc(x + 20, Z_CAVE + 34, 38, 0, TAU); ctx.fill(); }
    }
  }
  /* 박물관 공룡 화석 일러스트를 흙 섬 위에 얹는다 — 흙에 살짝 박힌 듯 부드러운 그림자 포함 */
  function drawFossilImage(ctx, key, cx, cy, w, rot, fallback) {
    const img = D.imgs[key];
    if (!img || !img.complete || !img.naturalWidth) { if (fallback) fallback(); return; }
    const h = w * (img.naturalHeight / img.naturalWidth);
    ctx.save();
    ctx.translate(cx, cy); if (rot) ctx.rotate(rot);
    ctx.shadowColor = 'rgba(50,28,10,.5)'; ctx.shadowBlur = 10; ctx.shadowOffsetX = 3; ctx.shadowOffsetY = 5;
    ctx.drawImage(img, -w / 2, -h / 2, w, h);
    ctx.restore();
    /* 흙 속에 살짝 묻힌 느낌 — 위쪽에 흙빛 베일을 아주 옅게 */
    ctx.save(); ctx.globalAlpha = 0.1; ctx.fillStyle = '#C99B68';
    ctx.beginPath(); ctx.ellipse(cx, cy + h * 0.46, w * 0.42, h * 0.12, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }
  function drawFossilBone(ctx, x, y, ang, sc) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.scale(sc, sc);
    ctx.strokeStyle = 'rgba(60,36,14,.55)'; ctx.fillStyle = 'rgba(60,36,14,.55)'; ctx.lineWidth = 12; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-22, 0); ctx.lineTo(22, 0); ctx.stroke();
    [[-24, -8], [-24, 8], [24, -8], [24, 8]].forEach(([dx, dy]) => { ctx.beginPath(); ctx.arc(dx, dy, 8, 0, TAU); ctx.fill(); });
    ctx.strokeStyle = '#F4E4C0'; ctx.fillStyle = '#F4E4C0'; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.moveTo(-22, 0); ctx.lineTo(22, 0); ctx.stroke();
    [[-24, -7], [-24, 7], [24, -7], [24, 7]].forEach(([dx, dy]) => { ctx.beginPath(); ctx.arc(dx, dy, 6.4, 0, TAU); ctx.fill(); });
    ctx.restore();
  }
  function drawTRex(ctx, cx, cy, sc) {
    ctx.save(); ctx.translate(cx, cy); ctx.scale(sc, sc);
    const bone = '#F3E2BC', sh = 'rgba(56,34,12,.5)', dark = 'rgba(56,34,12,.28)';
    const line = (pts, w, col) => { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke(); };
    /* 그림자 */
    ctx.save(); ctx.translate(4, 5); ctx.globalAlpha = 0.5;
    line([[-30, -60], [-16, -22], [4, -6], [22, 6], [34, 22], [42, 44], [52, 56]], 13, sh);
    line([[-22, -4], [-10, 10], [-14, 26], [-26, 40]], 10, sh);
    line([[8, -2], [12, 20], [2, 38], [-4, 54]], 10, sh);
    line([[24, 10], [36, 10], [46, 2], [40, -8]], 8, sh);
    line([[40, 20], [56, 30], [70, 28], [82, 34]], 9, sh);
    ctx.restore();
    /* 두개골( 왼쪽 위, 입 벌린 티라노 머리 ) */
    ctx.fillStyle = bone;
    ctx.beginPath(); ctx.ellipse(-46, -72, 17, 12, -0.35, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-62, -66); ctx.quadraticCurveTo(-50, -62, -34, -60); ctx.lineTo(-36, -48); ctx.quadraticCurveTo(-52, -46, -64, -54); ctx.closePath(); ctx.fill();
    ctx.fillStyle = dark; ctx.beginPath(); ctx.arc(-50, -74, 3.6, 0, TAU); ctx.fill();
    /* 이빨 */
    ctx.fillStyle = bone;
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-60 + i * 4, -54 + i * 2.6); ctx.lineTo(-57 + i * 4, -48 + i * 2.4); ctx.lineTo(-54 + i * 4, -53 + i * 2.6); ctx.closePath(); ctx.fill(); }
    /* 목 → 등 → 꼬리 척추 */
    line([[-36, -58], [-24, -30], [-8, -8], [10, 2], [26, 12], [40, 22], [58, 30], [74, 28], [88, 36]], 11, bone);
    /* 갈비뼈 */
    for (let i = 0; i < 5; i++) {
      const bx = -14 + i * 9, by = -14 + i * 5.6;
      ctx.strokeStyle = bone; ctx.lineWidth = 6.5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo(bx + 8, by + 16, bx + 2, by + 30); ctx.stroke();
    }
    /* 앞다리(작은 팔) */
    line([[6, -4], [18, 4], [26, 10], [34, 6]], 6.5, bone);
    /* 뒷다리 2개 */
    line([[-24, 0], [-10, 8], [-6, 24], [-18, 38], [-32, 46]], 9.5, bone);
    line([[10, 2], [18, 16], [12, 32], [2, 46], [-8, 54]], 9.5, bone);
    /* 발가락 */
    line([[-32, 46], [-42, 50]], 5.5, bone); line([[-32, 46], [-28, 54]], 5.5, bone);
    line([[-8, 54], [-18, 58]], 5.5, bone); line([[-8, 54], [-4, 62]], 5.5, bone);
    ctx.restore();
  }
  function drawAmmonite(ctx, cx, cy, r) {
    ctx.save(); ctx.translate(cx, cy);
    ctx.fillStyle = 'rgba(56,34,12,.32)'; ctx.beginPath(); ctx.arc(3, 4, r + 4, 0, TAU); ctx.fill();
    ctx.fillStyle = '#C9945F'; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(56,34,12,.55)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke();
    ctx.strokeStyle = '#F3E2BC'; ctx.lineWidth = 6.5; ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i <= 44; i++) { const t = i / 44, a = t * Math.PI * 3.4, rr = 3 + t * (r - 10); const px = Math.cos(a) * rr, py = Math.sin(a) * rr; if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(56,34,12,.35)'; ctx.lineWidth = 2.6;
    for (let i = 1; i <= 10; i++) { const a = i / 10 * Math.PI * 1.6; ctx.beginPath(); ctx.moveTo(Math.cos(a) * (r * 0.55), Math.sin(a) * (r * 0.55)); ctx.lineTo(Math.cos(a) * (r - 3), Math.sin(a) * (r - 3)); ctx.stroke(); }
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

  /* ── ④ 폭포 깔때기 · 거품 폭포 수로 · 결승 구역 ── */
  function drawWaterZone(ctx, vx, vy, vw, vh, y0, y1) {
    const top = Math.max(Z_PIN, y0), bot = Math.min(H, y1);
    if (bot <= top) return;
    const XL = Math.min(-10, vx - 10), XR = Math.max(W + 10, vx + vw + 10);
    /* 깔때기 내부(짙은 숲 초록) */
    ctx.fillStyle = '#38592A';
    ctx.beginPath(); ctx.moveTo(XL, Z_PIN); ctx.lineTo(XR, Z_PIN); ctx.lineTo(CH_R, CONV_Y); ctx.lineTo(CH_L, CONV_Y); ctx.closePath(); ctx.fill();
    ctx.fillRect(XL, Z_PIN, XR - XL, Math.min(bot, CONV_Y) - Z_PIN + 2);
    /* 절벽(흙) — 깔때기 바깥쪽 경사면과 수로 양옆 */
    const cliff = (pts) => {
      ctx.save();
      ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.closePath();
      const cg = ctx.createLinearGradient(0, Z_PIN, 0, H);
      cg.addColorStop(0, '#C0925F'); cg.addColorStop(0.5, '#B68653'); cg.addColorStop(1, '#A97A48');
      ctx.fillStyle = cg; ctx.fill();
      ctx.save(); ctx.clip();
      ctx.strokeStyle = 'rgba(255,230,190,.20)'; ctx.lineWidth = 10; ctx.lineCap = 'round';
      for (let yy = Z_PIN + 20; yy < H; yy += 56) {
        ctx.beginPath();
        for (let x = XL; x <= XR; x += 36) { const py = yy + Math.sin(x * 0.03 + yy * 0.06) * 9; if (x === XL) ctx.moveTo(x, py); else ctx.lineTo(x, py); }
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(70,40,15,.26)'; ctx.lineWidth = 8;
      for (let yy = Z_PIN + 48; yy < H; yy += 56) {
        ctx.beginPath();
        for (let x = XL; x <= XR; x += 36) { const py = yy + Math.sin(x * 0.03 + yy * 0.06 + 1.4) * 9; if (x === XL) ctx.moveTo(x, py); else ctx.lineTo(x, py); }
        ctx.stroke();
      }
      ctx.restore();
      ctx.lineWidth = 7; ctx.strokeStyle = '#5E3F22'; ctx.stroke();
      ctx.restore();
    };
    cliff([[XL, Z_PIN], [CH_L, CONV_Y], [CH_L, H], [XL, H]]);
    cliff([[XR, Z_PIN], [CH_R, CONV_Y], [CH_R, H], [XR, H]]);
    /* 아래쪽 어두운 덤불 */
    const bush = (x, y, r, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); };
    bush(XL + 60, H - 300, 96, '#2C5722'); bush(XL + 140, H - 190, 82, '#2C5722'); bush(XL + 30, H - 110, 96, '#285020'); bush(XL + 190, H - 70, 70, '#264D1E');
    bush(XR - 60, H - 300, 96, '#2C5722'); bush(XR - 140, H - 190, 82, '#2C5722'); bush(XR - 30, H - 110, 96, '#285020'); bush(XR - 190, H - 70, 70, '#264D1E');
    /* 물 — V 깔때기 안 수면(WATER_Y)부터 좁아지는 수로(CH_L~CH_R)를 꽉 채워 결승까지 */
    const xl0 = CH_L * (WATER_Y - Z_PIN) / (CONV_Y - Z_PIN), xr0 = W - xl0;
    const waterPath = () => {
      ctx.beginPath();
      ctx.moveTo(xl0, WATER_Y); ctx.lineTo(xr0, WATER_Y);
      ctx.lineTo(CH_R, CONV_Y); ctx.lineTo(CH_R, H); ctx.lineTo(CH_L, H); ctx.lineTo(CH_L, CONV_Y);
      ctx.closePath();
    };
    const wg = ctx.createLinearGradient(0, WATER_Y, 0, H);
    wg.addColorStop(0, '#9BE4FB'); wg.addColorStop(0.35, '#65C9F2'); wg.addColorStop(1, '#3DAEEC');
    waterPath(); ctx.fillStyle = wg; ctx.fill();
    /* 물결 무늬 · 반짝이 (물 안에서만) */
    ctx.save(); waterPath(); ctx.clip();
    ctx.strokeStyle = 'rgba(215,247,255,.5)'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    for (let yy = WATER_Y + 86; yy < H; yy += 92) {
      ctx.beginPath();
      for (let x = CH_L; x <= CH_R; x += 10) { const py = yy + Math.sin((x + (yy % 184 ? 0 : 40)) * 0.085) * 9; if (x === CH_L) ctx.moveTo(x, py); else ctx.lineTo(x, py); }
      ctx.stroke();
    }
    const tw = D.engine ? D.engine.time : 0;
    for (let i = 0; i < 12; i++) {
      const sx = CH_L + 30 + hash(i * 3.7) * (CH_R - CH_L - 60), sy = WATER_Y + 120 + hash(i * 7.3) * (H - WATER_Y - 180);
      const a = 0.4 + 0.4 * Math.sin(tw * 2.4 + i * 1.7);
      ctx.strokeStyle = `rgba(255,255,255,${a.toFixed(2)})`; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(sx, sy - 10); ctx.lineTo(sx, sy + 10); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(sx - 5, sy); ctx.lineTo(sx + 5, sy); ctx.stroke();
    }
    /* 올라오는 동그란 거품 — 영상처럼 보글보글 */
    for (let i = 0; i < 7; i++) {
      const ph = (tw * 0.42 + i * 0.37) % 1;
      const bx = CH_L + 40 + hash(i * 4.3 + 1) * (CH_R - CH_L - 80);
      const by = H - 40 - ph * (H - WATER_Y - 90);
      const br = 16 + hash(i * 2.9) * 14;
      ctx.strokeStyle = 'rgba(232,250,255,.85)'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(bx + Math.sin(tw * 2 + i) * 10, by, br, 0, TAU); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.beginPath(); ctx.arc(bx + Math.sin(tw * 2 + i) * 10 - br * 0.3, by - br * 0.35, br * 0.22, 0, TAU); ctx.fill();
    }
    ctx.restore();
    /* 수면 — 물결치는 흰 거품 띠 + 동그란 거품 3개 (영상의 보글보글 수면) */
    ctx.fillStyle = '#EAFBFF';
    ctx.beginPath(); ctx.moveTo(xl0, WATER_Y + 18);
    for (let x = xl0; x <= xr0; x += 16) { const py = WATER_Y + Math.sin(x * 0.07 + tw * 2.2) * 6; ctx.lineTo(x, py); }
    ctx.lineTo(xr0, WATER_Y + 30); ctx.lineTo(xl0, WATER_Y + 30); ctx.closePath(); ctx.fill();
    for (let i = 0; i < 3; i++) {
      const bx = xl0 + (xr0 - xl0) * (0.28 + i * 0.22) + Math.sin(tw * 1.7 + i * 2.1) * 8;
      const br = 26 + (i === 1 ? 8 : 0);
      ctx.fillStyle = 'rgba(214,246,255,.9)'; ctx.strokeStyle = '#F4FDFF'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(bx, WATER_Y - 6 + Math.sin(tw * 2.4 + i) * 3, br, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.beginPath(); ctx.arc(bx - br * 0.3, WATER_Y - 6 - br * 0.35, br * 0.22, 0, TAU); ctx.fill();
    }
    /* 결승선 — 반짝이는 금빛 리본 */
    const pulse = 0.72 + 0.28 * Math.sin((D.engine ? D.engine.time : 0) * 3.2);
    ctx.save();
    ctx.shadowColor = 'rgba(255,232,120,.95)'; ctx.shadowBlur = 22;
    ctx.fillStyle = `rgba(255,246,196,${pulse.toFixed(2)})`;
    ctx.fillRect(CH_L + 6, FINISH_Y - 6, CH_R - CH_L - 12, 12);
    ctx.restore();
    ctx.fillStyle = '#fff'; ctx.fillRect(CH_L + 6, FINISH_Y - 2, CH_R - CH_L - 12, 4);
  }
  function drawFunnelGrass(ctx) {
    /* V 깔때기 잔디 경사 — 밝은 초록 띠 + 톱니 잎 */
    const slope = (x1, y1, x2, y2) => {
      ctx.save(); ctx.lineCap = 'round';
      ctx.strokeStyle = '#3F7A22'; ctx.lineWidth = 36;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      ctx.strokeStyle = '#68B32F'; ctx.lineWidth = 27;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      ctx.strokeStyle = '#9EE04E'; ctx.lineWidth = 12;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      /* 톱니 잔디 결 */
      const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L, nx = -uy, ny = ux;
      ctx.fillStyle = 'rgba(56,120,32,.55)';
      for (let u = 18; u < L - 10; u += 34) {
        const px = x1 + ux * u, py = y1 + uy * u;
        ctx.beginPath();
        ctx.moveTo(px + nx * 10, py + ny * 10); ctx.lineTo(px + nx * 20 + ux * 7, py + ny * 20 + uy * 7); ctx.lineTo(px + nx * 10 + ux * 14, py + ny * 10 + uy * 14);
        ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    };
    slope(0, Z_PIN - 4, CH_L, CONV_Y);
    slope(W, Z_PIN - 4, CH_R, CONV_Y);
  }

  /* ── 토템·돌 블록 + 회전 뼈다귀 + 버섯·화난 원숭이 범퍼 + 바나나 껍질 ── */
  function drawBoneBar(ctx, sx, sy, len, r, ang, alpha) {
    ctx.save(); ctx.translate(sx, sy); ctx.rotate(ang);
    ctx.globalAlpha = alpha == null ? 1 : alpha;
    const L = len, th = r;
    /* 그림자 */
    ctx.strokeStyle = 'rgba(40,22,8,.30)'; ctx.lineCap = 'round'; ctx.lineWidth = th * 2 + 8;
    ctx.beginPath(); ctx.moveTo(-L + 4, 6); ctx.lineTo(L + 4, 6); ctx.stroke();
    /* 뼈대 */
    ctx.strokeStyle = '#9C7C4E'; ctx.lineWidth = th * 2 + 8;
    ctx.beginPath(); ctx.moveTo(-L, 0); ctx.lineTo(L, 0); ctx.stroke();
    ctx.strokeStyle = '#F6E8C4'; ctx.lineWidth = th * 2;
    ctx.beginPath(); ctx.moveTo(-L, 0); ctx.lineTo(L, 0); ctx.stroke();
    ctx.fillStyle = '#FBF0D4';
    [[-L - th * 0.35, -th * 0.62], [-L - th * 0.35, th * 0.62], [L + th * 0.35, -th * 0.62], [L + th * 0.35, th * 0.62], [-L, 0], [L, 0]].forEach(([dx, dy]) => { ctx.beginPath(); ctx.arc(dx, dy, th * 0.78, 0, TAU); ctx.fill(); });
    ctx.strokeStyle = 'rgba(156,124,78,.55)'; ctx.lineWidth = 3;
    [[-L - th * 0.35, -th * 0.62], [L + th * 0.35, th * 0.62]].forEach(([dx, dy]) => { ctx.beginPath(); ctx.arc(dx, dy, th * 0.78, 0, TAU); ctx.stroke(); });
    ctx.restore();
  }
  function drawSpinners(ctx, e) {
    const sp = e.course.spinners; if (!sp) return;
    for (let i = 0; i < sp.length; i++) {
      const s = sp[i];
      const ang = s.a0 + s.w * e.time;
      /* 회전 궤적 흐린 원 (어디로 도는지 살짝 보이게) */
      ctx.save(); ctx.globalAlpha = 0.14; ctx.strokeStyle = '#F6E8C4'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(s.x, s.y, s.len, 0, TAU); ctx.stroke(); ctx.restore();
      drawBoneBar(ctx, s.x, s.y, s.len, s.r, ang, 1);
      /* 중심 못 */
      ctx.fillStyle = '#6B4A26'; ctx.beginPath(); ctx.arc(s.x, s.y, s.r * 0.55, 0, TAU); ctx.fill();
    }
  }
  function drawBanana(ctx, m, t) {
    const pop = clamp(1 - (t - m.popT) / 0.3, 0, 1);
    ctx.save(); ctx.translate(m.x, m.y); ctx.rotate(-0.25 + pop * 0.5 * Math.sin((m.popDir || 0) + 1));
    ctx.scale(1 + 0.14 * Math.sin(pop * Math.PI), 1 - 0.1 * Math.sin(pop * Math.PI));
    ctx.strokeStyle = '#8A6A12'; ctx.lineWidth = 9; ctx.lineCap = 'round';
    /* 껍질 3갈래 — 가운데 몸통 + 좌우로 벌어진 껍질 */
    const peel = (x1, y1, x2, y2, x3, y3) => { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.quadraticCurveTo(x2, y2, x3, y3); ctx.stroke(); };
    ctx.strokeStyle = '#F5C81E'; ctx.lineWidth = 15;
    peel(-26, 6, -6, -18, 16, -8); peel(26, 8, 10, -16, -12, -10); peel(-8, 8, 0, 20, 16, 24);
    ctx.strokeStyle = '#FFE45C'; ctx.lineWidth = 6;
    peel(-24, 4, -6, -16, 14, -8); peel(24, 6, 10, -14, -10, -9);
    ctx.fillStyle = '#7A5A12'; ctx.beginPath(); ctx.ellipse(0, -8, 6, 8, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }
  function drawAngryMonkey(ctx, m, t) {
    /* v1.5.0: 화난 빨간 원숭이 → 동글동글 귀여운 정글 아기 원숭이 범퍼(monkey_cute.png) */
    const pop = clamp(1 - (t - m.popT) / 0.32, 0, 1);
    const sc = 1 + 0.16 * Math.sin(pop * Math.PI);
    const img = D.imgs.monkey_cute;
    const size = m.r * 2.5;
    const bob = Math.sin(t * 3.1 + m.x * 0.05) * 2.2;
    ctx.save(); ctx.translate(m.x, m.y + bob); ctx.scale(sc, sc); ctx.rotate(Math.sin(t * 2.4 + m.x) * 0.035);
    if (pop > 0) { ctx.globalAlpha = 1; ctx.strokeStyle = '#FFB54A'; ctx.lineWidth = 8 * pop; ctx.beginPath(); ctx.arc(0, 4, m.r + 24 * (1 - pop), 0, TAU); ctx.stroke(); }
    if (img && img.complete && img.naturalWidth) {
      const flip = m.x > W / 2 ? -1 : 1;
      const aspect = img.naturalHeight / img.naturalWidth;
      const dw = size * 1.02, dh = dw * aspect;
      /* 발밑 그림자 */
      ctx.fillStyle = 'rgba(30,50,20,.22)';
      ctx.beginPath(); ctx.ellipse(0, m.r * 0.92, m.r * 0.74, m.r * 0.2, 0, 0, TAU); ctx.fill();
      ctx.save(); ctx.scale(flip, 1);
      ctx.drawImage(img, -dw / 2, -dh * 0.56, dw, dh);
      ctx.restore();
    } else {
      ctx.fillStyle = '#E34A4A'; ctx.beginPath(); ctx.arc(0, 0, m.r, 0, TAU); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(-16, -8, 10, 7, 0.4, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.ellipse(16, -8, 10, 7, -0.4, 0, TAU); ctx.fill();
      ctx.fillStyle = '#5A1616'; ctx.beginPath(); ctx.arc(-14, -6, 5, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(14, -6, 5, 0, TAU); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.fillRect(-18, 18, 36, 14);
      ctx.strokeStyle = '#5A1616'; ctx.lineWidth = 3;
      for (let i = -12; i <= 12; i += 8) { ctx.beginPath(); ctx.moveTo(i, 18); ctx.lineTo(i, 32); ctx.stroke(); }
      ctx.beginPath(); ctx.moveTo(-18, 25); ctx.lineTo(18, 25); ctx.stroke();
    }
    ctx.restore();
  }
  function drawBlocksAndBumps(ctx, e) {
    const t = e.time;
    drawSpinners(ctx, e);
    const boxes = e.course.boxes;
    for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i];
      if (b.kind === 'ramp') continue;
      drawBlock(ctx, b);
    }
    const ms = e.course.mushrooms;
    for (let i = 0; i < ms.length; i++) {
      const m = ms[i];
      if (m.kind === 'banana') drawBanana(ctx, m, t);
      else if (m.kind === 'angry') drawAngryMonkey(ctx, m, t);
      else drawMushroom(ctx, m, t);
    }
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

  /* ══════════ 왼쪽 전체맵(미니맵) — 사진과 같은 지형 그대로 ══════════ */
  function drawMinimap() {
    const ctx = D.mapCtx; const { mw, mh, dpr } = D.dims;
    if (!ctx || mw < 10 || mh < 10) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, mw, mh);
    const sc = Math.min(mw / W, mh / H);
    const ox = (mw - W * sc) / 2, oy = (mh - H * sc) / 2;
    const X = (x) => ox + x * sc, Y = (y) => oy + y * sc;
    const CA = DE.CAVE;
    const poly = (pts, fill, stroke) => {
      ctx.beginPath(); ctx.moveTo(X(pts[0][0]), Y(pts[0][1]));
      for (let i = 1; i < pts.length; i++) ctx.lineTo(X(pts[i][0]), Y(pts[i][1]));
      ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 0.8; ctx.stroke(); }
    };
    /* 출발 — 하늘·야자수·잔디·초록 지붕 쐐기 */
    const skyG = ctx.createLinearGradient(0, Y(0), 0, Y(930));
    skyG.addColorStop(0, '#C6E6A4'); skyG.addColorStop(0.5, '#D6EFB4'); skyG.addColorStop(1, '#E2F5C6');
    ctx.fillStyle = skyG; ctx.fillRect(X(0), Y(0), W * sc, 930 * sc);
    ctx.fillStyle = 'rgba(255,255,255,.45)';
    [[160, 110, 95, 40], [530, 80, 120, 46], [360, 210, 110, 42], [760, 170, 80, 34]].forEach(([cx, cy, rx, ry]) => { ctx.beginPath(); ctx.ellipse(X(cx), Y(cy), rx * sc, ry * sc, 0, 0, TAU); ctx.fill(); });
    ctx.strokeStyle = '#C9A45C'; ctx.lineWidth = Math.max(1.4, 12 * sc); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(X(CX), Y(912)); ctx.lineTo(X(CX), Y(556)); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(X(18), Y(1020)); ctx.lineTo(X(18), Y(300)); ctx.moveTo(X(W - 18), Y(1020)); ctx.lineTo(X(W - 18), Y(300)); ctx.stroke();
    ctx.fillStyle = '#3E9B45';
    for (let i = 0; i < 6; i++) { const a = -2.7 + i * 0.5; ctx.beginPath(); ctx.ellipse(X(CX) + Math.cos(a) * 50 * sc, Y(552) + Math.sin(a) * 30 * sc, 48 * sc, 13 * sc, a, 0, TAU); ctx.fill(); }
    /* 잔디(지붕 쐐기 모양 그대로) */
    ctx.fillStyle = '#5E9E2F';
    ctx.beginPath(); ctx.moveTo(X(0), Y(930)); ctx.lineTo(X(W), Y(930)); ctx.lineTo(X(W), Y(1408)); ctx.lineTo(X(723), Y(Z_START)); ctx.lineTo(X(541), Y(Z_START)); ctx.lineTo(X(CX), Y(1372)); ctx.lineTo(X(295), Y(Z_START)); ctx.lineTo(X(113), Y(Z_START)); ctx.lineTo(X(0), Y(1408)); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#A6E45F'; ctx.lineWidth = Math.max(1.2, 14 * sc);
    ctx.beginPath(); ctx.moveTo(X(0), Y(1408)); ctx.lineTo(X(113), Y(Z_START)); ctx.lineTo(X(295), Y(Z_START)); ctx.lineTo(X(CX), Y(1372)); ctx.lineTo(X(541), Y(Z_START)); ctx.lineTo(X(723), Y(Z_START)); ctx.lineTo(X(W), Y(1408)); ctx.stroke();
    /* 동굴 — 짙은 터널 바탕 + 흙 덩어리 */
    ctx.fillStyle = '#4A2C15'; ctx.fillRect(X(0), Y(1400), W * sc, (Z_CAVE - 1400) * sc);
    [CA.leftDirt, CA.rightDirt, CA.island1, CA.rightBand, CA.island2, CA.island3a, CA.island3b, CA.bottomGem].forEach((p) => poly(p, '#C49566', 'rgba(52,30,12,.55)'));
    /* 화석 — 진짜 공룡 뼈 · 암모나이트 일러스트 (작게) */
    const mDino = D.imgs.dino, mAmm = D.imgs.ammonite;
    if (mDino && mDino.complete && mDino.naturalWidth) {
      const dw = 320 * sc, dh = dw * (mDino.naturalHeight / mDino.naturalWidth);
      ctx.save(); ctx.translate(X(412), Y(1880)); ctx.rotate(-0.04); ctx.drawImage(mDino, -dw / 2, -dh / 2, dw, dh); ctx.restore();
    } else {
      ctx.strokeStyle = '#F6E8C6'; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(1.2, 22 * sc);
      ctx.beginPath(); ctx.moveTo(X(396), Y(1852)); ctx.lineTo(X(430), Y(1932)); ctx.lineTo(X(428), Y(1998)); ctx.lineTo(X(470), Y(2030)); ctx.stroke();
    }
    if (mAmm && mAmm.complete && mAmm.naturalWidth) {
      const aw = 122 * sc, ah = aw * (mAmm.naturalHeight / mAmm.naturalWidth);
      ctx.save(); ctx.translate(X(398), Y(2232)); ctx.rotate(0.12); ctx.drawImage(mAmm, -aw / 2, -ah / 2, aw, ah); ctx.restore();
    } else {
      ctx.strokeStyle = '#F6E8C6'; ctx.lineWidth = Math.max(1.2, 18 * sc);
      ctx.beginPath(); ctx.arc(X(398), Y(2228), 34 * sc, 0.4, Math.PI * 2.2); ctx.stroke();
    }
    /* 핀볼 — 수풀 + 블록 + 버섯 */
    ctx.fillStyle = '#3D6A2A'; ctx.fillRect(X(0), Y(Z_CAVE), W * sc, (Z_PIN - Z_CAVE) * sc);
    ctx.fillStyle = '#2E5320'; ctx.beginPath(); ctx.ellipse(X(CX), Y(Z_CAVE + 470), 380 * sc, 330 * sc, 0, 0, TAU); ctx.fill();
    const e = D.engine;
    const boxes = e ? e.course.boxes : DE.buildCourse().boxes;
    for (const b of boxes) {
      if (b.kind === 'ramp') continue;
      ctx.save(); ctx.translate(X(b.x), Y(b.y)); ctx.rotate(b.ang || 0);
      const w = b.hx * 2 * sc;
      ctx.fillStyle = b.kind === 'totem' ? '#F2CF3F' : '#8296B0';
      rr(ctx, -w / 2, -w / 2, w, w, w * 0.24); ctx.fill();
      ctx.restore();
    }
    const ms = e ? e.course.mushrooms : DE.buildCourse().mushrooms;
    for (const m of ms) {
      if (m.kind === 'banana') { ctx.fillStyle = '#F5C81E'; ctx.beginPath(); ctx.arc(X(m.x), Y(m.y), Math.max(2, m.r * sc * 1.1), 0, TAU); ctx.fill(); }
      else if (m.kind === 'angry') { ctx.fillStyle = '#D89A5B'; ctx.beginPath(); ctx.arc(X(m.x), Y(m.y), Math.max(2.2, m.r * sc), 0, TAU); ctx.fill(); ctx.strokeStyle = '#FFF3DC'; ctx.lineWidth = 1.2; ctx.stroke(); }
      else { ctx.fillStyle = '#E9433E'; ctx.beginPath(); ctx.arc(X(m.x), Y(m.y), Math.max(2, m.r * sc), 0, TAU); ctx.fill(); ctx.fillStyle = '#FFE8CC'; ctx.beginPath(); ctx.arc(X(m.x), Y(m.y + m.r * 0.3 * sc), Math.max(1, m.r * sc * 0.5), 0, TAU); ctx.fill(); }
    }
    /* 뼈다귀 바 (회전각 그대로) */
    const sp = e ? e.course.spinners : DE.buildCourse().spinners;
    const nowT = e ? e.time : 0;
    for (const s of sp) {
      const ang = s.a0 + s.w * nowT;
      ctx.strokeStyle = '#F6E8C4'; ctx.lineWidth = Math.max(1.6, 26 * sc); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(X(s.x) - Math.cos(ang) * s.len * sc, Y(s.y) - Math.sin(ang) * s.len * sc); ctx.lineTo(X(s.x) + Math.cos(ang) * s.len * sc, Y(s.y) + Math.sin(ang) * s.len * sc); ctx.stroke();
    }
    /* 폭포 V 깔때기 · 수로 */
    const xl0 = CH_L * (WATER_Y - Z_PIN) / (CONV_Y - Z_PIN), xr0 = W - xl0;
    ctx.fillStyle = '#C0925F';
    ctx.beginPath(); ctx.moveTo(X(0), Y(Z_PIN)); ctx.lineTo(X(CH_L), Y(CONV_Y)); ctx.lineTo(X(CH_L), Y(H)); ctx.lineTo(X(0), Y(H)); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(X(W), Y(Z_PIN)); ctx.lineTo(X(CH_R), Y(CONV_Y)); ctx.lineTo(X(CH_R), Y(H)); ctx.lineTo(X(W), Y(H)); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#3A6428'; ctx.fillRect(X(0), Y(Z_PIN), W * sc, (CONV_Y - Z_PIN) * sc);
    ctx.fillStyle = '#C0925F';
    ctx.beginPath(); ctx.moveTo(X(0), Y(Z_PIN)); ctx.lineTo(X(CH_L), Y(CONV_Y)); ctx.lineTo(X(CH_L), Y(H)); ctx.lineTo(X(0), Y(H)); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(X(W), Y(Z_PIN)); ctx.lineTo(X(CH_R), Y(CONV_Y)); ctx.lineTo(X(CH_R), Y(H)); ctx.lineTo(X(W), Y(H)); ctx.closePath(); ctx.fill();
    /* 잔디 V 경사 */
    ctx.strokeStyle = '#8FD94A'; ctx.lineWidth = Math.max(1.6, 28 * sc); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(X(0), Y(Z_PIN)); ctx.lineTo(X(CH_L), Y(CONV_Y)); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(X(W), Y(Z_PIN)); ctx.lineTo(X(CH_R), Y(CONV_Y)); ctx.stroke();
    /* 물 */
    ctx.fillStyle = '#5BC4F2';
    ctx.beginPath(); ctx.moveTo(X(xl0), Y(WATER_Y)); ctx.lineTo(X(xr0), Y(WATER_Y)); ctx.lineTo(X(CH_R), Y(CONV_Y)); ctx.lineTo(X(CH_R), Y(H)); ctx.lineTo(X(CH_L), Y(H)); ctx.lineTo(X(CH_L), Y(CONV_Y)); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#E9FAFF';
    ctx.beginPath(); ctx.ellipse(X(CX), Y(WATER_Y), (xr0 - xl0) / 2 * sc * 0.9, 16 * sc, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff';
    [[0.35, WATER_Y + 60], [0.62, WATER_Y + 140], [0.5, WATER_Y + 240]].forEach(([fx, fy]) => { ctx.beginPath(); ctx.arc(X(fx * W), Y(fy), Math.max(1.5, 22 * sc), 0, TAU); ctx.strokeStyle = 'rgba(235,250,255,.9)'; ctx.lineWidth = 1.2; ctx.stroke(); });
    /* 결승선 */
    ctx.fillStyle = '#FFE066'; ctx.fillRect(X(CH_L + 10), Y(FINISH_Y) - 1, (CH_R - CH_L - 20) * sc, 2.5);
    /* 학생 점 + 현재 카메라 박스 */
    if (e) {
      for (const b of e.balls) {
        if (b.done) continue;
        ctx.fillStyle = b.finished ? '#FFE066' : b.color;
        ctx.beginPath(); ctx.arc(X(clamp(b.x, 0, W)), Y(clamp(b.y, 0, H - 20)), b.finished ? 3.4 : 2.9, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(40,30,20,.55)'; ctx.lineWidth = 0.8; ctx.stroke();
      }
      const vw = D.dims.cw / D.cam.z, vh = D.dims.ch / D.cam.z;
      const rx = Math.max(0, D.cam.x), ry = Math.max(0, D.cam.y), rw = Math.min(W, vw), rh = Math.min(H, vh);
      ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.lineWidth = 1.8;
      ctx.strokeRect(X(rx) + 0.5, Y(ry) + 0.5, rw * sc, rh * sc);
      ctx.fillStyle = 'rgba(255,255,255,.10)'; ctx.fillRect(X(rx), Y(ry), rw * sc, rh * sc);
    }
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
        } else if (k === 'angry') {
          addRing(ev.x, ev.y, 12, 70, '#FF9E8A', 9, 0.38);
          addText(ev.x, ev.y - 30, '퍽!', '#C62828', 34);
          if (sndOk('bumper', 0.075)) CT.audio.bumper();
        } else if (k === 'bone') {
          addRing(ev.x, ev.y, 8, 54, '#FFF3CF', 7, 0.3);
          if (ev.v > 150) addText(ev.x, ev.y - 24, '톡!', '#8A6A2A', 28);
          if (sndOk('block', 0.06)) CT.audio.blockTock();
        } else if (k === 'banana') {
          addRing(ev.x, ev.y, 8, 44, '#FFF3A0', 6, 0.28);
          addText(ev.x, ev.y - 24, '미끅!', '#B8860B', 26);
          if (sndOk('ramp', 0.1)) CT.audio.softTock();
        } else if (k === 'ramp' || k === 'roof' || k === 'cliff' || k === 'tunnel') {
          addDust(ev.x, ev.y, 3);
          if (ev.v > 420) addDust(ev.x, ev.y, 3);
          if (ev.v > 300 && sndOk('ramp', 0.12)) CT.audio.softTock();
        }
      } else if (ev.type === 'splash') {
        addRing(ev.x, ev.y, 10, 66, '#E9FAFF', 8, 0.42);
        addSparks(ev.x, ev.y, 6, ['#E9FAFF', '#B9ECFF', '#FFFFFF'], 200);
        if (sndOk('splash', 0.1)) CT.audio.splash();
      } else if (ev.type === 'winner') {
        /* v1.6.0 r2: 1등이 결승선(물 통과)을 지나는 순간에는 빵빠레·색종이를 터뜨리지 않는다 —
           빵빠레는 최종 등수 팝업이 뜰 때 showResult() 에서 딱 한 번. */
        D.winner = ev.ball;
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
    D.fx = []; D.confetti = []; D.winner = null; D.lastRankKey = ''; D.fanfareDone = false;
    CT.audio.unlock();
    D.engine.start();
    D.status = 'running';
    D.lastT = performance.now();
    if (D.cb && D.cb.onStatus) D.cb.onStatus('running');
    syncControls();
    els.liveTxt.textContent = '출발! 정글 코스로 쏟아진다!';
    CT.audio.dropStart();
    D.bgmTension = false;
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
    /* 폭포 깔때기로 들어서면 BGM 텐션 업 — 더 빠르고 쫄깃한 정글 타악 */
    if (!D.bgmTension && D.engine) {
      const bs = D.engine.balls;
      for (let i = 0; i < bs.length; i++) { const b = bs[i]; if (!b.done && b.y > Z_PIN - 40) { D.bgmTension = true; try { CT.audio.bgm.setTension(true); } catch (e) {} break; } }
    }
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
    D.resultTimer = setTimeout(() => { if (D.status === 'done' && !D.resultOpen) showResult(true); }, 520);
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
    D.fx = []; D.confetti = []; D.winner = null; D.finalHold = 0; D.status = 'idle'; D.lastRankKey = ''; D.lastLiveKey = ''; D.bgmTension = false; D.fanfareDone = false;
    D.engine = D.pool.length ? DE.createEngine(D.pool) : null;
    if (els.badge) els.badge.textContent = D.badge;
    if (els.rankCnt) els.rankCnt.textContent = D.pool.length + '명';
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
    D.fx = []; D.confetti = []; D.winner = null; D.finalHold = 0; D.lastRankKey = ''; D.lastLiveKey = ''; D.fanfareDone = false;
    D.cam.init = false; snapCamera();
    if (els.rankCnt) els.rankCnt.textContent = D.pool.length + '명';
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
    if (done) {
      /* 🎺 최종 등수 팝업이 뜰 때 빵빠레가 딱 한 번만 — 중복·연속 재생 금지(fanfareDone) */
      if (!D.fanfareDone) { D.fanfareDone = true; try { CT.audio.fanfare(); } catch (e) {} }
      requestAnimationFrame(() => resConfetti(els.result.querySelector('.res-fx'), 170));
    }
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
