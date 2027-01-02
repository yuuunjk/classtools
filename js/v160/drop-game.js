/* ═══ 수업 도우미 앱 · 🙋 개인 뽑기 — 정글 드롭 게임 (그리기 · 카메라 · 미니맵 · 순위 · 결과팝업) v1.2.0 · 디자인 리뉴얼 ═══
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
    winner: null, resultOpen: false, resultTimer: 0, finalHold: 0, slow: 0, slowOn: false, slowT: 0, slowPair: null, bgmTension: false, fanfareDone: false,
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
  function hash(n) { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }

  /* ══════════ 그림 불러오기 ══════════ */
  const IMG_SRC = { raccoon: 'raccoon.png', monkey: 'monkey.png', monkey_cute: 'monkey_cute.png', dino: 'dino_fossil.png', ammonite: 'ammonite_fossil.png' };
  function loadImages() {
    Object.keys(IMG_SRC).forEach((k) => {
      const im = new Image();
      im.onload = () => { D.imgs[k] = im; dropTiles(); if (D.engine && (D.status === 'idle' || D.status === 'done')) { draw(); if (D.dims.mw) drawMinimap(); } };
      im.src = 'assets/drop/' + IMG_SRC[k];
      D.imgs[k] = im;
    });
    if (document.fonts && document.fonts.load) {
      try {
        document.fonts.load('700 20px MapoHanareum').then(() => { D.fontsReady = true; dropTiles(); if (D.engine && D.status === 'idle') draw(); }, () => {});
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

  /* ══════════ 월드 그리기 (디자인 리뉴얼) ══════════
     움직이지 않는 배경은 조각(타일)으로 한 번만 그려 두고 재사용한다 → 그림은 더 촘촘해졌지만 매 프레임 부담은 줄었다.
     벽 두께는 엔진의 충돌 반지름(터널 10 · 경사 12 · 수로 8)과 똑같이 그려, 보이는 벽과 부딪히는 벽이 일치한다. */
  const FONT = 'MapoHanareum, "IBM Plex Sans KR", "Noto Sans KR", sans-serif, "Noto Color Emoji"';
  const C = {
    night: '#0A2F2C', canopy: '#0F433D', fern: '#1F6B58', leaf: '#3E9B6C', lime: '#9BD36A', mist: '#EAF6E6',
    mango: '#FFB32C', mangoDk: '#E88A12', coral: '#F2543D', coralDk: '#B92F25', lagoon: '#45C4D8',
    bone: '#FFF1D2', boneDk: '#D9B98A', plum: '#2B1B36', crust: '#F0B27A', earth: ['#C4683F', '#CF7848', '#B85B3A', '#D88A55'], earthDk: '#6E2F2A'
  };

  /* ── 잎사귀 도구 ── */
  function leaf(ctx, x, y, len, ang, wid, col, vein) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, 0);
    ctx.bezierCurveTo(len * 0.25, -wid, len * 0.72, -wid * 0.8, len, 0);
    ctx.bezierCurveTo(len * 0.72, wid * 0.8, len * 0.25, wid, 0, 0); ctx.fill();
    if (vein) { ctx.strokeStyle = vein; ctx.lineWidth = Math.max(1.5, len * 0.018); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(len * 0.9, 0); ctx.stroke(); }
    ctx.restore();
  }
  /* 야자 잎 — 휘어진 잎줄기 양쪽으로 가는 잎이 촘촘히 */
  function frond(ctx, x, y, len, ang, droop, col) {
    const ex = x + Math.cos(ang) * len, ey = y + Math.sin(ang) * len + droop;
    const mx = x + Math.cos(ang) * len * 0.5, my = y + Math.sin(ang) * len * 0.5 - Math.abs(droop) * 0.25;
    ctx.strokeStyle = col; ctx.lineCap = 'round'; ctx.lineWidth = Math.max(3, len * 0.022);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(mx, my, ex, ey); ctx.stroke();
    const N = 15;
    for (let k = 1; k <= N; k++) {
      const t = k / N, u = 1 - t;
      const px = u * u * x + 2 * u * t * mx + t * t * ex, py = u * u * y + 2 * u * t * my + t * t * ey;
      const a = Math.atan2(u * (my - y) + t * (ey - my), u * (mx - x) + t * (ex - mx));
      const l = len * 0.36 * Math.sin(Math.PI * (0.16 + t * 0.72));
      leaf(ctx, px, py, l, a + 0.78, l * 0.13, col); leaf(ctx, px, py, l, a - 0.78, l * 0.13, col);
    }
    leaf(ctx, ex, ey, len * 0.16, Math.atan2(ey - my, ex - mx), len * 0.02, col);
  }
  function plant(ctx, x, y, size, col, n, spread, base) {
    for (let i = 0; i < n; i++) {
      const k = n === 1 ? 0 : i / (n - 1) - 0.5;
      leaf(ctx, x, y, size * (1 - Math.abs(k) * 0.35), (base == null ? -Math.PI / 2 : base) + k * spread, size * 0.13, col, 'rgba(255,255,255,.07)');
    }
  }
  /* 숲 윤곽선 — 둥글둥글한 나무 꼭대기가 이어진 능선 */
  function ridge(ctx, x0, x1, y, r, col, seed, bottom) {
    ctx.fillStyle = col; ctx.beginPath();
    const s0 = Math.floor(x0 / (r * 1.1)) - 1;
    ctx.moveTo(x0 - r * 2, bottom);
    for (let i = s0; i * r * 1.1 < x1 + r * 2; i++) {
      const cx = i * r * 1.1, h = hash(i * 1.7 + seed), rr0 = r * (0.7 + h * 0.5), cy = y - h * r * 0.9;
      ctx.lineTo(cx - rr0, bottom); ctx.lineTo(cx - rr0, cy); ctx.arc(cx, cy, rr0, Math.PI, 0); ctx.lineTo(cx + rr0, bottom);
    }
    ctx.closePath(); ctx.fill();
  }

  /* ── 지층 흙덩어리 ── */
  function polyPath(ctx, pts) { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.closePath(); }
  function drawEarth(ctx, pts, crustW, ty0, ty1) {
    let a = 1e9, b = -1e9, l = 1e9, r = -1e9;
    for (const p of pts) { a = Math.min(a, p[1]); b = Math.max(b, p[1]); l = Math.min(l, p[0]); r = Math.max(r, p[0]); }
    if (b < ty0 - 40 || a > ty1 + 40) return;
    ctx.lineJoin = 'round';
    /* 아래로 떨어지는 그림자 → 터널이 움푹 파여 보인다 */
    ctx.save(); ctx.translate(0, 16); polyPath(ctx, pts); ctx.strokeStyle = 'rgba(12,5,22,.34)'; ctx.lineWidth = crustW + 10; ctx.stroke(); ctx.restore();
    ctx.save(); polyPath(ctx, pts); ctx.clip();
    ctx.fillStyle = C.earth[0]; ctx.fillRect(l, Math.max(a, ty0 - 20), r - l, Math.min(b, ty1 + 20) - Math.max(a, ty0 - 20));
    const wave = (x, yy) => yy + Math.sin(x * 0.011 + yy * 0.013) * 13 + Math.sin(x * 0.027 + yy * 0.4) * 4;
    const k0 = Math.floor((Math.max(a, ty0) - 90) / 46), k1 = Math.ceil((Math.min(b, ty1) + 60) / 46);
    for (let k = k0; k <= k1; k++) {
      const yy = k * 46, th = 46 + 24 * hash(k * 3.3);
      ctx.fillStyle = C.earth[((k % 4) + 4) % 4]; ctx.beginPath(); ctx.moveTo(l - 10, wave(l - 10, yy));
      for (let x = l - 10; x <= r + 30; x += 24) ctx.lineTo(x, wave(x, yy));
      for (let x = r + 30; x >= l - 30; x -= 24) ctx.lineTo(x, wave(x, yy) + th);
      ctx.closePath(); ctx.fill();
      if (hash(k * 9.1) > 0.45) { ctx.strokeStyle = 'rgba(255,222,170,.28)'; ctx.lineWidth = 3; ctx.beginPath(); for (let x = l - 10; x <= r + 30; x += 24) { const y = wave(x, yy) + 9; if (x === l - 10) ctx.moveTo(x, y); else ctx.lineTo(x, y); } ctx.stroke(); }
      /* 박힌 조약돌 */
      for (let i = 0; i < 5; i++) { const h = hash(k * 13.7 + i * 5.1); ctx.fillStyle = h > 0.5 ? 'rgba(95,38,34,.30)' : 'rgba(255,214,160,.30)'; ctx.beginPath(); ctx.ellipse(h * W, yy + hash(k + i * 8.8) * 44, 5 + h * 7, 3.5 + h * 4, h * 3, 0, TAU); ctx.fill(); }
    }
    polyPath(ctx, pts); ctx.strokeStyle = 'rgba(110,40,38,.30)'; ctx.lineWidth = crustW + 34; ctx.stroke();
    ctx.restore();
    polyPath(ctx, pts); ctx.strokeStyle = C.crust; ctx.lineWidth = crustW; ctx.stroke();
  }
  /* 풀이 덮인 경사 — 충돌선 그대로 */
  function grassEdge(ctx, pts, w) {
    const go = () => { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); };
    ctx.lineJoin = ctx.lineCap = 'round';
    /* 흙으로 늘어진 풀뿌리 */
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (let u = 6; u < L; u += 15) { const t = u / L, h = hash(u + a[0]); leaf(ctx, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, w * (0.9 + h * 0.7), Math.PI / 2 + (h - 0.5) * 0.5, 6, '#2C8257'); }
    }
    go(); ctx.strokeStyle = '#3FA566'; ctx.lineWidth = w; ctx.stroke();
    ctx.save(); ctx.translate(0, -w * 0.22); go(); ctx.strokeStyle = C.lime; ctx.lineWidth = w * 0.42; ctx.stroke(); ctx.restore();
  }

  /* ── 움직이지 않는 배경 전체 (ty0 ~ ty1 구간만) ── */
  function paintStatic(ctx, x0, x1, ty0, ty1) {
    const hit = (a, b) => b >= ty0 && a <= ty1;
    const wid = x1 - x0;
    /* ① 새벽 숲 */
    if (hit(0, 1000)) {
      const g = ctx.createLinearGradient(0, 200, 0, 900);
      g.addColorStop(0, '#5DBDB4'); g.addColorStop(0.5, '#B5E3C8'); g.addColorStop(1, '#FFF0BF');
      ctx.fillStyle = g; ctx.fillRect(x0, 0, wid, 1000);
      [[300, .16], [235, .24], [165, .95]].forEach(([r, a]) => { ctx.fillStyle = `rgba(255,247,214,${a})`; ctx.beginPath(); ctx.arc(CX, 665, r, 0, TAU); ctx.fill(); });
      ridge(ctx, x0, x1, 740, 74, '#9AD3BC', 2, 1000);
      ridge(ctx, x0, x1, 800, 62, '#66B59B', 9, 1000);
      ridge(ctx, x0, x1, 866, 54, '#37907A', 23, 1000);
      /* 양옆 큰 나무와 늘어진 잎 */
      [[-1, 0], [1, W]].forEach(([d, ex]) => {
        const tg = ctx.createLinearGradient(ex - d * 46, 0, ex + d * 70, 0);
        tg.addColorStop(0, '#1C5B4F'); tg.addColorStop(1, '#0C3733');
        ctx.fillStyle = tg; ctx.beginPath(); ctx.moveTo(ex + d * 90, 0); ctx.lineTo(ex - d * 34, 0);
        ctx.bezierCurveTo(ex - d * 20, 350, ex - d * 26, 650, ex - d * 66, 960); ctx.lineTo(ex + d * 90, 960); ctx.fill();
        for (let m = ex + d * 190; d < 0 ? m > x0 - 90 : m < x1 + 90; m += d * 210) { ctx.fillStyle = '#134A43'; ctx.fillRect(m - 34, 0, 68, 960); }
        const o = (v) => ex + d * v;
        const A = (a) => d > 0 ? Math.PI - a : a;
        frond(ctx, o(20), 250, 330, A(0.15), 90, '#1F6F5C'); frond(ctx, o(20), 300, 300, A(0.62), 70, '#2C8A68');
        frond(ctx, o(30), 360, 250, A(1.02), 30, '#1A5F51'); frond(ctx, o(20), 200, 300, A(-0.32), 130, '#3E9F70');
        frond(ctx, o(30), 620, 190, A(0.35), 40, '#1A5F51');
        if (x0 < -40) { frond(ctx, o(150), 280, 300, A(0.5), 80, '#17594D'); frond(ctx, o(170), 300, 300, A(2.5), 80, '#1F6F5C'); frond(ctx, o(360), 240, 300, A(0.9), 60, '#1F6F5C'); frond(ctx, o(400), 260, 320, A(2.3), 60, '#17594D'); }
      });
      drawSign(ctx);
    }
    /* 출발 숲속 빈터 — 너구리가 떨어지는 공간(뒤로 물러난 어두운 숲) */
    if (hit(840, 1620)) {
      ridge(ctx, x0, x1, 926, 44, '#1F705D', 41, 1100);
      const g = ctx.createLinearGradient(0, 930, 0, 1620);
      g.addColorStop(0, '#1F705D'); g.addColorStop(0.5, '#13524A'); g.addColorStop(0.82, '#143A40'); g.addColorStop(1, C.plum);
      ctx.fillStyle = g; ctx.fillRect(x0, 944, wid, 680);
      for (let i = 0; i < 9; i++) plant(ctx, 20 + i * 104, 1180 + hash(i * 3) * 190, 150 + hash(i * 7) * 70, i % 2 ? 'rgba(62,155,108,.17)' : 'rgba(8,40,40,.24)', 7, 2.3);
      if (x0 < -20) [[-1, 0], [1, W]].forEach(([d, ex]) => {
        const sg = ctx.createLinearGradient(ex, 0, ex + d * 260, 0); sg.addColorStop(0, 'rgba(11,54,50,0)'); sg.addColorStop(1, 'rgba(11,54,50,.9)'); ctx.fillStyle = sg; ctx.fillRect(d < 0 ? x0 : ex, 944, d < 0 ? -x0 : x1 - ex, 500);
        for (let m = 0; m < 9; m++) plant(ctx, ex + d * (20 + m * 95), 1010 + (m % 3) * 150, 190, m % 2 ? '#14524A' : '#0F443E', 7, 2.6);
      });
    }
    /* ② 지층 동굴 */
    if (hit(1400, Z_CAVE + 60)) {
      const CA = DE.CAVE;
      if (ty1 > 1600) {
        const g = ctx.createLinearGradient(0, 1600, 0, Z_CAVE);
        g.addColorStop(0, C.plum); g.addColorStop(0.55, '#33203F'); g.addColorStop(0.86, '#272744'); g.addColorStop(1, '#10403C');
        ctx.fillStyle = g; ctx.fillRect(x0, 1600, wid, Z_CAVE - 1600 + 1);
      }
      /* 먼 벽의 은은한 결과 반짝이는 광물 */
      ctx.strokeStyle = 'rgba(214,170,255,.055)'; ctx.lineWidth = 14; ctx.lineCap = 'round';
      for (let yy = 1620; yy < Z_CAVE - 40; yy += 84) if (hit(yy - 20, yy + 20)) { ctx.beginPath(); for (let x = 0; x <= W; x += 40) { const y = yy + Math.sin(x * 0.014 + yy) * 15; if (!x) ctx.moveTo(x, y); else ctx.lineTo(x, y); } ctx.stroke(); }
      for (let i = 0; i < 150; i++) { const y = 1560 + hash(i * 4.1) * (Z_CAVE - 1600); if (hit(y - 5, y + 5)) { ctx.fillStyle = i % 3 ? 'rgba(255,220,180,.16)' : 'rgba(120,225,225,.30)'; ctx.beginPath(); ctx.arc(hash(i * 9.3) * W, y, 1.6 + hash(i) * 2.4, 0, TAU); ctx.fill(); } }
      if (x0 < -20 && ty0 < 2000) { drawEarth(ctx, [[x0 - 40, 1408], [0, 1408], [0, 2400], [x0 - 40, 2400]], 20, ty0, ty1); drawEarth(ctx, [[W, 1408], [x1 + 40, 1408], [x1 + 40, 2400], [W, 2400]], 20, ty0, ty1); }
      [CA.leftDirt, CA.rightDirt].forEach((p) => drawEarth(ctx, p, 20, ty0, ty1));
      /* 지붕 + 섬 두 덩어리 — 그 사이가 가운데 터널 */
      [[CA.roofL, CA.island1L], [CA.roofR, CA.island1R]].forEach(([roof, isl]) => drawEarth(ctx, roof.concat(isl.slice(2), [isl[0]]), 20, ty0, ty1));
      [CA.rightBand, CA.island2, CA.island3a, CA.island3b, CA.bottomGem].forEach((p) => drawEarth(ctx, p, 20, ty0, ty1));
      ctx.fillStyle = C.crust; ctx.fillRect(0, 2040, 4, Z_CAVE - 2040); ctx.fillRect(W - 4, 2030, 4, Z_CAVE - 2030);
      if (hit(2060, 2300)) drawFossil(ctx, 'dino', 244, 2180, 184, -0.04, drawSkeleton);
      if (hit(2140, 2340)) drawFossil(ctx, 'ammonite', 602, 2186, 108, 0.12, drawAmmonite);
      [[330, 3090, 1], [300, 3470, .8], [596, 2400, .8], [285, 2420, .7]].forEach(([x, y, s]) => { if (hit(y - 50, y + 50)) drawGem(ctx, x, y, s); });
      if (hit(1340, 1540)) {
        const e1 = x0 < -20 ? [[x0, 1408]] : [], e2 = x1 > W + 20 ? [[x1, 1408]] : [];
        grassEdge(ctx, e1.concat(CA.leftDirt.slice(0, 2)), 24);
        grassEdge(ctx, CA.rightDirt.slice(0, 2).reverse().concat(e2), 24);
        [CA.roofL, CA.roofR].forEach((p) => { grassEdge(ctx, p, 24); plant(ctx, p[1][0] + 10, p[1][1] - 6, 58, '#4FB072', 5, 1.7); });
        plant(ctx, 20, 1420, 90, '#318C60', 5, 1.5, -1.2); plant(ctx, W - 20, 1420, 90, '#318C60', 5, 1.5, -1.95);
      }
    }
    /* ③ 깊은 정글 핀볼 */
    if (hit(Z_CAVE - 20, Z_PIN + 420)) {
      const g = ctx.createLinearGradient(0, Z_CAVE, 0, CONV_Y);
      g.addColorStop(0, '#10403C'); g.addColorStop(0.35, '#0E4B45'); g.addColorStop(0.7, '#115A57'); g.addColorStop(1, '#17707A');
      ctx.fillStyle = g; ctx.fillRect(x0, Z_CAVE, wid, CONV_Y - Z_CAVE + 30);
      /* 나뭇잎 사이로 드는 빛줄기 */
      [[180, 90, .07], [430, 150, .055], [720, 70, .07]].forEach(([x, w, a]) => { const s = ctx.createLinearGradient(0, Z_CAVE, 0, Z_PIN); s.addColorStop(0, 'rgba(214,255,190,0)'); s.addColorStop(0.2, `rgba(214,255,190,${a * 1.5})`); s.addColorStop(1, 'rgba(214,255,190,0)'); ctx.fillStyle = s; ctx.beginPath(); ctx.moveTo(x, Z_CAVE); ctx.lineTo(x + w, Z_CAVE); ctx.lineTo(x + w * 1.7 - 190, Z_PIN + 60); ctx.lineTo(x - 260, Z_PIN + 60); ctx.fill(); });
      for (let i = 0; i < 12; i++) { const s = i % 2; plant(ctx, s ? W + 30 - hash(i) * 120 : -30 + hash(i) * 120, 4180 + i * 92, 260, i % 3 ? 'rgba(46,140,104,.22)' : 'rgba(6,38,38,.34)', 7, 2.1, s ? Math.PI : 0); }
      for (let i = 0; i < 5; i++) frond(ctx, 90 + i * 175, 4640 + hash(i * 4) * 260, 210, -1.9 + hash(i * 3) * 0.8, 50, 'rgba(46,140,104,.16)');
      /* 동굴 아래로 드리운 덩굴 잎 */
      for (let i = 0; i < 24; i++) { const x = -10 + i * 38, h = hash(i * 6.1); leaf(ctx, x, Z_CAVE - 14, 74 + h * 62, Math.PI / 2 + (h - 0.5) * 0.7, 17, h > 0.5 ? '#1B6152' : '#154F46', 'rgba(255,255,255,.07)'); }
    }
    /* ④ 협곡과 폭포 */
    if (hit(Z_PIN - 30, H + 40)) {
      const cl = [[x0 - 60, Z_PIN], [0, Z_PIN], [CH_L, CONV_Y], [CH_L, H + 60], [x0 - 60, H + 60]];
      const cr = [[x1 + 60, Z_PIN], [W, Z_PIN], [CH_R, CONV_Y], [CH_R, H + 60], [x1 + 60, H + 60]];
      if (x0 < -20) { [[0, -1], [W, 1]].forEach(([ex, d]) => { const g = ctx.createLinearGradient(ex, 0, ex + d * 240, 0); g.addColorStop(0, 'rgba(12,59,55,0)'); g.addColorStop(1, 'rgba(12,59,55,.9)'); ctx.fillStyle = g; ctx.fillRect(d < 0 ? x0 : ex, 4000, d < 0 ? -x0 : x1 - ex, Z_PIN - 4000); }); }
      drawEarth(ctx, cl, 16, ty0, ty1); drawEarth(ctx, cr, 16, ty0, ty1);
      grassEdge(ctx, (x0 < -20 ? [[x0, Z_PIN]] : []).concat([[0, Z_PIN], [CH_L, CONV_Y]]), 22);
      grassEdge(ctx, [[CH_R, CONV_Y], [W, Z_PIN]].concat(x0 < -20 ? [[x1, Z_PIN]] : []), 22);
      [[70, 5700, 1], [190, 5790, 1.25], [W - 70, 5690, 1], [W - 190, 5790, 1.25], [40, 5840, 1.3], [W - 40, 5840, 1.3]].forEach(([x, y, s], i) => { plant(ctx, x, y, 130 * s, i % 2 ? '#1F705D' : '#2C8A68', 9, 2.7); });
    }
  }
  function drawSign(ctx) {
    /* 덩굴에 매달린 나무 간판 */
    const x = CX, y = 520, w = 330, h = 104;
    ctx.strokeStyle = '#1C5B4F'; ctx.lineWidth = 8; ctx.lineCap = 'round';
    [-1, 1].forEach((d) => { ctx.beginPath(); ctx.moveTo(x + d * 150, 0); ctx.quadraticCurveTo(x + d * 104, 300, x + d * 126, y - 40); ctx.stroke(); for (let k = 0; k < 7; k++) leaf(ctx, x + d * (147 - k * 5), 150 + k * 44, 34, k % 2 ? 0.5 : Math.PI - 0.5, 9, '#2C8A68'); });
    ctx.save(); ctx.translate(x, y); ctx.rotate(-0.018);
    rr(ctx, -w / 2, -h / 2 + 9, w, h, 20); ctx.fillStyle = '#5B2A27'; ctx.fill();
    rr(ctx, -w / 2, -h / 2, w, h, 20); ctx.fillStyle = '#B85B3A'; ctx.fill();
    ctx.save(); ctx.clip(); ctx.strokeStyle = 'rgba(92,38,34,.28)'; ctx.lineWidth = 4;
    for (let i = -3; i <= 3; i++) { ctx.beginPath(); for (let q = -w / 2; q <= w / 2; q += 15) { const yy = i * 17 + Math.sin(q * 0.022 + i * 2) * 6; if (q === -w / 2) ctx.moveTo(q, yy); else ctx.lineTo(q, yy); } ctx.stroke(); } ctx.restore();
    ctx.font = '700 58px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#5B2A27'; ctx.fillText('정글 드롭', 0, 7); ctx.fillStyle = C.bone; ctx.fillText('정글 드롭', 0, 2);
    ctx.restore();
    plant(ctx, x - 158, y + 50, 62, '#3E9F70', 5, 1.8, -2.3); plant(ctx, x + 158, y + 50, 62, '#2C8A68', 5, 1.8, -0.85);
  }
  function drawGem(ctx, x, y, s) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    const f = (p, c) => { ctx.fillStyle = c; polyPath(ctx, p); ctx.fill(); };
    f([[-30, 14], [-22, -12], [-8, -20], [2, 16]], '#2A9CB0'); f([[-22, -12], [-8, -20], [-12, 15], [-30, 14]], '#5FD6DF');
    f([[-6, 18], [-2, -30], [14, -38], [24, -10], [18, 18]], '#2A9CB0'); f([[-6, 18], [-2, -30], [14, -38], [8, 18]], '#8DEBEA');
    f([[16, 20], [26, -6], [36, 4], [32, 20]], '#3DB7C8'); ctx.restore();
  }
  /* 화석 — 앱의 PNG(dino_fossil · ammonite_fossil)가 있으면 그대로, 없을 때만 벡터 그림 */
  function drawFossil(ctx, key, cx, cy, w, rot, fallback) {
    const img = D.imgs[key];
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot);
    if (img && img.complete && img.naturalWidth) {
      const h = w * (img.naturalHeight / img.naturalWidth);
      ctx.shadowColor = 'rgba(70,22,20,.55)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 6;
      ctx.drawImage(img, -w / 2, -h / 2, w, h);
    } else { [['rgba(92,32,30,.45)', 5], [C.bone, 0]].forEach(([c, o]) => { ctx.save(); ctx.translate(0, o); ctx.strokeStyle = ctx.fillStyle = c; fallback(ctx, w, o); ctx.restore(); }); }
    ctx.restore();
  }
  function drawSkeleton(ctx, w, sh) {
    ctx.save(); ctx.scale(w / 320, w / 320); ctx.lineCap = ctx.lineJoin = 'round';
    const sp = (t) => [-112 + t * 250, 18 - Math.sin(t * Math.PI * 0.95) * 52 + t * t * 40];
    for (let i = 0; i <= 26; i++) { const t = i / 26, p = sp(t); ctx.beginPath(); ctx.ellipse(p[0], p[1], 7.5 - t * 4.5, 8.5 - t * 5, 0, 0, TAU); ctx.fill(); }
    for (let i = 0; i < 9; i++) { const p = sp(0.17 + i * 0.043), l = 62 * Math.sin(0.7 + i * 0.25); ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.quadraticCurveTo(p[0] + 18, p[1] + l * 0.5, p[0] - 2, p[1] + l); ctx.stroke(); }
    const limb = (a) => { ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(a[0], a[1]); for (let i = 2; i < a.length; i += 2) ctx.lineTo(a[i], a[i + 1]); ctx.stroke(); const x = a[a.length - 2], y = a[a.length - 1]; ctx.lineWidth = 4.5; [-12, 0, 12].forEach((d) => { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 13 + Math.abs(d) * 0.3, y + 8 + d * 0.5); ctx.stroke(); }); };
    limb([38, -30, 22, 16, 44, 46, 30, 80]); limb([50, -28, 68, 12, 84, 42, 72, 76]); limb([-66, 0, -78, 34, -92, 40]);
    /* 두개골 */
    ctx.beginPath(); ctx.moveTo(-104, 2); ctx.bezierCurveTo(-106, -30, -136, -32, -156, -14); ctx.lineTo(-163, 4); ctx.lineTo(-120, 10); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-108, 12); ctx.lineTo(-156, 18); ctx.lineTo(-150, 28); ctx.lineTo(-110, 24); ctx.closePath(); ctx.fill();
    for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(-158 + i * 8, 4); ctx.lineTo(-154 + i * 8, 15); ctx.lineTo(-150 + i * 8, 5); ctx.fill(); }
    if (!sh) { ctx.fillStyle = '#8C4230'; ctx.beginPath(); ctx.ellipse(-123, -9, 6, 7, 0, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.ellipse(-145, -6, 4, 3, -0.4, 0, TAU); ctx.fill(); }
    ctx.restore();
  }
  function drawAmmonite(ctx, w, sh) {
    const R = w * 0.48; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill(); if (sh) return;
    const at = (a) => R * Math.pow(0.78, a / (Math.PI / 2) * 0.62);
    ctx.strokeStyle = '#A9573B'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath();
    for (let a = 0; a < Math.PI * 7; a += 0.14) { const r = at(a); if (!a) ctx.moveTo(r, 0); else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.stroke();
    ctx.lineWidth = 2.6; ctx.strokeStyle = 'rgba(169,87,59,.6)';
    for (let a = 0.2; a < Math.PI * 4; a += 0.3) { const r1 = at(a) - 3, r2 = at(a + TAU) + 3; ctx.beginPath(); ctx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1); ctx.lineTo(Math.cos(a + 0.12) * r2, Math.sin(a + 0.12) * r2); ctx.stroke(); }
  }

  /* ── 배경 타일 캐시 ── */
  const TILE_H = 583;
  const T = { key: '', tiles: {}, warm: 0 };
  function dropTiles() { T.key = ''; D.mapKey = ''; }
  function tileSetup() {
    const { cw, ch, dpr } = D.dims;
    const sc = Math.min(1.75, Math.max(0.3, Math.max(cw / W, ch / VIEW_H) * dpr));
    const mx = Math.max(0, Math.ceil((cw / Math.min(cw / W, ch / FINAL_H) - W) / 2) + 6);
    const key = sc.toFixed(3) + '|' + mx;
    if (key !== T.key) { T.key = key; T.tiles = {}; T.sc = sc; T.mx = mx; clearTimeout(T.warm); warmTiles(0, key); }
  }
  function getTile(i) {
    if (T.tiles[i]) return T.tiles[i];
    const y0 = i * TILE_H, wide = y0 < 1700 || y0 + TILE_H > 4700;
    const x0 = wide ? -T.mx : 0, x1 = W - x0, pad = 2;
    const cv = document.createElement('canvas');
    cv.width = Math.ceil((x1 - x0) * T.sc); cv.height = Math.ceil((TILE_H + pad) * T.sc);
    const c = cv.getContext('2d'); c.scale(T.sc, T.sc); c.translate(-x0, -y0);
    c.fillStyle = '#3A2230'; c.fillRect(x0, y0, x1 - x0, TILE_H + pad);
    paintStatic(c, x0, x1, y0, y0 + TILE_H + pad);
    return (T.tiles[i] = { cv, x0, y0, w: cv.width / T.sc, h: cv.height / T.sc });
  }
  /* 출발 전에 나머지 타일을 조금씩 미리 그려 둔다 */
  function warmTiles(i, key) {
    if (i * TILE_H >= H) return;
    T.warm = setTimeout(() => { if (key !== T.key) return; getTile(i); warmTiles(i + 1, key); }, 24);
  }

  function draw() {
    const ctx = D.ctx, { cw, ch, dpr } = D.dims;
    if (!ctx || cw < 2 || ch < 2) return;
    tileSetup();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = C.night; ctx.fillRect(0, 0, cw, ch);
    let z = D.cam.z, vx = D.cam.x, vy = D.cam.y;
    if (D.slow > 0.01 && D.slowPair) {
      /* 접전 — 카메라 계산은 그대로 두고 그릴 때만 결승선 쪽으로 당겨 보여 준다 */
      const k = D.slow, z2 = z * (1 + 0.6 * k), w2 = cw / z2, h2 = ch / z2;
      vx += ((D.slowPair[0].x + D.slowPair[1].x) / 2 - w2 / 2 - vx) * k;
      vy += (Math.min(H - h2, FINISH_Y - 50 - h2 / 2) - vy) * k; z = z2;
    }
    ctx.save();
    ctx.scale(z, z); ctx.translate(-vx, -vy);
    drawWorld(ctx, vx, vy, cw / z, ch / z);
    ctx.restore();
    if (D.slow > 0.01 && D.slowPair) drawDuel(ctx, cw, ch);
    drawScreenFx(ctx, cw, ch);
  }
  function drawDuel(ctx, cw, ch) {
    const k = D.slow, bar = Math.max(64, ch * 0.13) * k;
    ctx.fillStyle = C.night; ctx.fillRect(0, 0, cw, bar); ctx.fillRect(0, ch - bar, cw, bar + 1);
    ctx.save(); ctx.globalAlpha = k; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    const a = '접전!', b = `${D.slowPair[0].name} 대 ${D.slowPair[1].name}`, y = ch - bar / 2;
    let big = Math.min(50, cw * 0.1), w1, w2;
    const size = () => { ctx.font = `700 ${big}px ${FONT}`; w1 = ctx.measureText(a).width; ctx.font = `700 ${big * 0.62}px ${FONT}`; w2 = ctx.measureText(b).width; };
    size(); const all = w1 + big * 0.4 + w2; if (all > cw - 32) { big *= (cw - 32) / all; size(); }
    const x = (cw - w1 - big * 0.4 - w2) / 2;
    ctx.font = `700 ${big}px ${FONT}`; ctx.fillStyle = C.mango; ctx.fillText(a, x, y);
    ctx.font = `700 ${big * 0.62}px ${FONT}`; ctx.fillStyle = '#fff'; ctx.fillText(b, x + w1 + big * 0.4, y + 2);
    ctx.restore();
  }
  function drawWorld(ctx, vx, vy, vw, vh) {
    const y0 = vy - 4, y1 = vy + vh + 4, t = D.engine ? D.engine.time : 0;
    for (let i = Math.max(0, Math.floor(y0 / TILE_H)); i * TILE_H < Math.min(H, y1); i++) { const q = getTile(i); ctx.drawImage(q.cv, q.x0, q.y0, q.w, q.h); }
    if (y1 > WATER_Y - 60) drawWater(ctx, t);
    if (y0 < Z_PIN && y1 > Z_CAVE) drawFireflies(ctx, t);
    if (D.engine) {
      drawBlocksAndBumps(ctx, D.engine, y0, y1);
      if (y0 < 1200) drawStartVines(ctx, D.engine);
      drawBalls(ctx, D.engine);
    }
    drawFx(ctx);
  }
  function drawFireflies(ctx, t) {
    for (let i = 0; i < 22; i++) {
      const a = 0.35 + 0.35 * Math.sin(t * 2 + i * 2.3), x = hash(i * 3.3) * W + Math.sin(t * 0.7 + i) * 16, y = 4080 + hash(i * 5.9) * 960 + Math.cos(t * 0.9 + i * 2) * 12;
      ctx.fillStyle = `rgba(222,255,150,${(a * 0.25).toFixed(3)})`; ctx.beginPath(); ctx.arc(x, y, 9, 0, TAU); ctx.fill();
      ctx.fillStyle = `rgba(240,255,190,${a.toFixed(3)})`; ctx.beginPath(); ctx.arc(x, y, 2.6, 0, TAU); ctx.fill();
    }
  }
  /* 출발 전 너구리가 올라앉은 덩굴 — 시작하면 스르르 사라진다(그림만, 충돌 없음) */
  function drawStartVines(ctx, e) {
    const a = 1 - e.time / 0.35; if (a <= 0 || !e.n) return;
    const ys = e.n <= 14 ? [1010] : e.n <= 28 ? [975, 1052] : [950, 1020, 1090];
    ctx.save(); ctx.globalAlpha = a; ctx.lineCap = 'round';
    ys.forEach((y, k) => {
      const yy = y + 27;
      ctx.strokeStyle = '#0A3430'; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(0, yy + 3); ctx.lineTo(W, yy + 3); ctx.stroke();
      ctx.strokeStyle = '#58B676'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(0, yy); ctx.lineTo(W, yy); ctx.stroke();
      for (let i = 0; i < 7; i++) { leaf(ctx, 4 + i * 9, yy, 32, 0.9 - i * 0.06, 8, '#3E9F70'); leaf(ctx, W - 4 - i * 9, yy, 32, 2.24 + i * 0.06, 8, '#3E9F70'); }
    });
    ctx.restore();
  }

  /* ── 폭포 물(움직임) ── */
  function drawWater(ctx, t) {
    const xl0 = CH_L * (WATER_Y - Z_PIN) / (CONV_Y - Z_PIN) + 8, xr0 = W - xl0, L = CH_L + 8, R = CH_R - 8;
    const surf = (x) => WATER_Y + Math.sin(x * 0.03 + t * 2.4) * 6 + Math.sin(x * 0.071 - t * 1.7) * 3;
    ctx.save();
    ctx.beginPath(); ctx.moveTo(xl0, WATER_Y);
    for (let x = xl0; x <= xr0; x += 14) ctx.lineTo(x, surf(x));
    ctx.lineTo(xr0, WATER_Y); ctx.lineTo(R, CONV_Y); ctx.lineTo(R, H + 10); ctx.lineTo(L, H + 10); ctx.lineTo(L, CONV_Y); ctx.closePath();
    const g = ctx.createLinearGradient(0, WATER_Y, 0, H);
    g.addColorStop(0, '#8BE9E4'); g.addColorStop(0.3, '#43C3D6'); g.addColorStop(1, '#1785B0');
    ctx.fillStyle = g; ctx.fill(); ctx.clip();
    /* 아래로 흐르는 물줄기 */
    ctx.lineCap = 'round';
    for (let i = 0; i < 26; i++) {
      const u = (i + 0.5) / 26, len = 70 + hash(i * 3.1) * 130, sp = 150 + hash(i * 7.7) * 120;
      const y = WATER_Y + ((hash(i * 5.3) * 800 + t * sp) % 760) - 60;
      const at = (yy) => { const k = clamp((CONV_Y - yy) / (CONV_Y - WATER_Y), 0, 1); return (L + (R - L) * u) + ((xl0 + (xr0 - xl0) * u) - (L + (R - L) * u)) * k; };
      ctx.strokeStyle = i % 3 ? 'rgba(255,255,255,.20)' : 'rgba(10,90,130,.16)'; ctx.lineWidth = 4 + hash(i) * 6;
      ctx.beginPath(); ctx.moveTo(at(y), y); ctx.lineTo(at(y + len * 0.5), y + len * 0.5); ctx.lineTo(at(y + len), y + len); ctx.stroke();
    }
    /* 거품 */
    for (let i = 0; i < 14; i++) {
      const ph = (t * (0.16 + hash(i) * 0.16) + hash(i * 4.4)) % 1, r = 5 + hash(i * 2.9) * 12;
      const x = L + 24 + hash(i * 6.3) * (R - L - 48) + Math.sin(t * 2 + i) * 8, y = H - 20 - ph * (H - WATER_Y - 40);
      ctx.fillStyle = 'rgba(255,255,255,.16)'; ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 9; ctx.beginPath();
    for (let x = xl0; x <= xr0; x += 14) { if (x === xl0) ctx.moveTo(x, surf(x) + 3); else ctx.lineTo(x, surf(x) + 3); } ctx.stroke();
    ctx.restore();
    /* 결승선 — 체크무늬 리본과 깃발 기둥 */
    const n = 12, cw = (R - L) / n;
    for (let j = 0; j < 2; j++) for (let i = 0; i < n; i++) { ctx.fillStyle = (i + j) % 2 ? '#FFFFFF' : '#17323A'; ctx.fillRect(L + i * cw, FINISH_Y - 11 + j * 11, cw + 0.5, 11); }
    [[CH_L, -1], [CH_R, 1]].forEach(([x, d]) => {
      ctx.fillStyle = '#5B2A27'; rr(ctx, x - 7, FINISH_Y - 96, 14, 122, 7); ctx.fill(); ctx.fillStyle = C.bone; rr(ctx, x - 7, FINISH_Y - 96, 9, 122, 5); ctx.fill();
      ctx.fillStyle = C.coral; ctx.beginPath(); ctx.moveTo(x + d * 7, FINISH_Y - 90);
      ctx.quadraticCurveTo(x + d * 45, FINISH_Y - 96 + Math.sin(t * 4) * 7, x + d * 92, FINISH_Y - 84 + Math.sin(t * 4 + 1) * 6);
      ctx.lineTo(x + d * 92, FINISH_Y - 46 + Math.sin(t * 4 + 1) * 6); ctx.quadraticCurveTo(x + d * 45, FINISH_Y - 56 + Math.sin(t * 4) * 7, x + d * 7, FINISH_Y - 48); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = '700 27px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('결승', x + d * 48, FINISH_Y - 69 + Math.sin(t * 4) * 5);
    });
  }

  /* ── 회전 뼈다귀 · 토템·돌 · 버섯 · 원숭이 · 바나나 ── */
  function drawBlocksAndBumps(ctx, e, y0, y1) {
    const t = e.time, see = (y, r) => y + r > y0 && y - r < y1;
    e.course.spinners.forEach((s) => { if (see(s.y, 130)) drawBone(ctx, s, s.a0 + s.w * t); });
    e.course.boxes.forEach((b) => { if (see(b.y, 90)) drawBlock(ctx, b); });
    e.course.mushrooms.forEach((m) => { if (see(m.y, 110)) (m.kind === 'banana' ? drawBanana : m.kind === 'angry' ? drawMonkeyBumper : drawMushroom)(ctx, m, t); });
  }
  function drawBone(ctx, s, ang) {
    const L = s.len, r = s.r;
    const bone = (dx, dy, col) => {
      ctx.save(); ctx.translate(s.x + dx, s.y + dy); ctx.rotate(ang); ctx.fillStyle = col;
      rr(ctx, -L, -r * 0.72, L * 2, r * 1.44, 6); ctx.fill();
      [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(([a, b]) => { ctx.beginPath(); ctx.arc(a * (L + 1), b * r * 0.66, r * 0.82, 0, TAU); ctx.fill(); });
      ctx.restore();
    };
    bone(0, 8, 'rgba(10,8,24,.35)'); bone(0, 3, C.boneDk); bone(0, -1, C.bone);
    ctx.fillStyle = C.mangoDk; ctx.beginPath(); ctx.arc(s.x, s.y + 1.5, 9.5, 0, TAU); ctx.fill();
    ctx.fillStyle = C.mango; ctx.beginPath(); ctx.arc(s.x, s.y - 0.5, 9, 0, TAU); ctx.fill();
  }
  function drawBlock(ctx, b) {
    const h = b.hx, totem = b.kind === 'totem';
    ctx.save(); ctx.translate(b.x, b.y + 11); ctx.rotate(b.ang); rr(ctx, -h, -h, h * 2, h * 2, 16); ctx.fillStyle = 'rgba(3,24,26,.42)'; ctx.fill(); ctx.restore();
    ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.ang);
    rr(ctx, -h, -h, h * 2, h * 2, 15); ctx.fillStyle = totem ? '#C86A12' : '#2C5A68'; ctx.fill();
    rr(ctx, -h, -h, h * 2, h * 2 - 9, 15); ctx.fillStyle = totem ? C.mango : '#5E98A3'; ctx.fill();
    rr(ctx, -h + 8, -h + 8, h * 2 - 16, h * 2 - 25, 9); ctx.fillStyle = totem ? '#FFC655' : '#73AFB7'; ctx.fill();
    ctx.lineCap = ctx.lineJoin = 'round';
    if (totem) {
      /* 웃는 나무 토템 — 눈썹·눈·코·이빨 미소 */
      ctx.strokeStyle = '#8A3A18'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(-28, -18); ctx.quadraticCurveTo(-16, -28, -6, -17); ctx.moveTo(28, -18); ctx.quadraticCurveTo(16, -28, 6, -17); ctx.stroke();
      ctx.fillStyle = '#5B2418'; [-16, 16].forEach((x) => { ctx.beginPath(); ctx.ellipse(x, -6, 7, 8, 0, 0, TAU); ctx.fill(); });
      ctx.fillStyle = '#fff'; [-13.5, 18.5].forEach((x) => { ctx.beginPath(); ctx.arc(x, -9, 2.6, 0, TAU); ctx.fill(); });
      ctx.fillStyle = C.mangoDk; ctx.beginPath(); ctx.ellipse(0, 3, 6, 4.5, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-23, 9); ctx.lineTo(23, 9); ctx.quadraticCurveTo(19, 27, 0, 27); ctx.quadraticCurveTo(-19, 27, -23, 9); ctx.closePath(); ctx.fillStyle = '#7A2A1C'; ctx.fill();
      ctx.fillStyle = '#FFF6E0'; rr(ctx, -18, 9, 36, 7, 2); ctx.fill();
      leaf(ctx, 0, -h + 4, 30, -2.5, 8, '#4FB072'); leaf(ctx, 0, -h + 4, 34, -1.57, 9, '#2F9163'); leaf(ctx, 0, -h + 4, 30, -0.64, 8, '#4FB072');
    } else {
      /* 소용돌이를 새긴 돌 */
      const sw = (dy, c) => { ctx.strokeStyle = c; ctx.lineWidth = 7; ctx.beginPath(); for (let i = 0; i <= 34; i++) { const k = i / 34, a = k * Math.PI * 3.3 - 0.5, q = 3 + k * 22; const x = Math.cos(a) * q, y = Math.sin(a) * q - 4 + dy; if (!i) ctx.moveTo(x, y); else ctx.lineTo(x, y); } ctx.stroke(); };
      sw(2.5, '#A9DCDD'); sw(0, '#2C5A68');
      ctx.fillStyle = '#4FA56B'; ctx.beginPath(); ctx.moveTo(-h, -h + 16); ctx.arcTo(-h, -h, -h + 16, -h, 15); ctx.lineTo(-h + 46, -h); ctx.quadraticCurveTo(-h + 38, -h + 15, -h + 26, -h + 9); ctx.quadraticCurveTo(-h + 20, -h + 28, -h + 10, -h + 20); ctx.quadraticCurveTo(-h + 7, -h + 36, -h, -h + 33); ctx.fill();
    }
    ctx.restore();
  }
  function drawMushroom(ctx, m, t) {
    const pop = clamp(1 - (t - m.popT) / 0.3, 0, 1), sc = 1 + 0.16 * Math.sin(pop * Math.PI), r = m.r;
    ctx.save(); ctx.translate(m.x, m.y);
    ctx.fillStyle = `rgba(255,150,110,${(0.10 + pop * 0.3).toFixed(2)})`; ctx.beginPath(); ctx.arc(0, 0, r * 1.34, 0, TAU); ctx.fill();
    ctx.scale(sc, sc); ctx.rotate(pop * 0.12 * Math.sin(m.popDir || 0));
    ctx.fillStyle = 'rgba(3,24,26,.38)'; ctx.beginPath(); ctx.ellipse(0, r * 0.98, r * 0.7, r * 0.17, 0, 0, TAU); ctx.fill();
    /* 기둥 얼굴 */
    ctx.fillStyle = '#F0CFA2'; ctx.beginPath(); ctx.moveTo(-r * 0.5, 0); ctx.bezierCurveTo(-r * 0.55, r * 0.5, -r * 0.78, r * 0.98, 0, r * 0.98); ctx.bezierCurveTo(r * 0.78, r * 0.98, r * 0.55, r * 0.5, r * 0.5, 0); ctx.fill();
    ctx.fillStyle = C.bone; ctx.beginPath(); ctx.moveTo(-r * 0.5, 0); ctx.bezierCurveTo(-r * 0.55, r * 0.5, -r * 0.72, r * 0.9, -r * 0.05, r * 0.9); ctx.bezierCurveTo(r * 0.5, r * 0.9, r * 0.4, r * 0.5, r * 0.4, 0); ctx.fill();
    /* 갓 */
    const cap = () => { ctx.beginPath(); ctx.moveTo(-r * 1.04, r * 0.02); ctx.bezierCurveTo(-r * 1.02, -r * 0.72, -r * 0.55, -r * 1.06, 0, -r * 1.06); ctx.bezierCurveTo(r * 0.55, -r * 1.06, r * 1.02, -r * 0.72, r * 1.04, r * 0.02); ctx.bezierCurveTo(r * 1.0, r * 0.3, -r * 1.0, r * 0.3, -r * 1.04, r * 0.02); ctx.closePath(); };
    cap(); ctx.fillStyle = C.coral; ctx.fill();
    ctx.save(); cap(); ctx.clip();
    ctx.fillStyle = C.coralDk; ctx.beginPath(); ctx.moveTo(-r * 1.1, -r * 0.1); ctx.quadraticCurveTo(0, r * 0.32, r * 1.1, -r * 0.3); ctx.lineTo(r * 1.1, r * 0.5); ctx.lineTo(-r * 1.1, r * 0.5); ctx.fill();
    ctx.fillStyle = '#FFE9D2'; [[-0.5, -0.5, 0.2], [0.14, -0.78, 0.16], [0.6, -0.4, 0.17], [0.02, -0.3, 0.12], [-0.92, -0.14, 0.12]].forEach(([x, y, q]) => { ctx.beginPath(); ctx.ellipse(x * r, y * r, q * r, q * r * 0.82, x * 0.5, 0, TAU); ctx.fill(); });
    ctx.restore();
    /* 표정 */
    ctx.fillStyle = '#4A1F1C'; [-0.22, 0.22].forEach((x) => { ctx.beginPath(); ctx.ellipse(x * r, r * 0.44, r * 0.075, r * (pop > 0.3 ? 0.03 : 0.1), 0, 0, TAU); ctx.fill(); });
    ctx.fillStyle = 'rgba(242,84,61,.35)'; [-0.38, 0.38].forEach((x) => { ctx.beginPath(); ctx.arc(x * r, r * 0.57, r * 0.085, 0, TAU); ctx.fill(); });
    ctx.strokeStyle = '#4A1F1C'; ctx.lineWidth = 3.4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(0, r * 0.52, r * 0.1, 0.1 * Math.PI, 0.9 * Math.PI); ctx.stroke();
    ctx.restore();
  }
  function drawBanana(ctx, m, t) {
    const pop = clamp(1 - (t - m.popT) / 0.3, 0, 1);
    ctx.save(); ctx.translate(m.x, m.y);
    ctx.fillStyle = 'rgba(3,24,26,.3)'; ctx.beginPath(); ctx.ellipse(0, 24, 34, 7, 0, 0, TAU); ctx.fill();
    ctx.rotate(pop * 0.5 * Math.sin((m.popDir || 0) + 1)); ctx.scale(1 + 0.14 * Math.sin(pop * Math.PI), 1 - 0.1 * Math.sin(pop * Math.PI));
    const peel = (d, out, dn, c1, c2) => {
      ctx.fillStyle = c1; ctx.beginPath(); ctx.moveTo(0, -24); ctx.bezierCurveTo(d * out * 0.75, -22, d * out, 0, d * out * 1.05, dn); ctx.bezierCurveTo(d * out * 0.7, dn - 8, d * 10, 4, 0, 6); ctx.fill();
      ctx.fillStyle = c2; ctx.beginPath(); ctx.moveTo(0, -24); ctx.bezierCurveTo(d * out * 0.75, -22, d * out, 0, d * out * 1.05, dn); ctx.bezierCurveTo(d * out * 0.84, dn - 14, d * 14, -12, 0, -16); ctx.fill();
    };
    peel(-1, 34, 22, '#FFF0B8', '#FFC93C'); peel(1, 34, 22, '#FFF0B8', '#FFC93C');
    ctx.fillStyle = '#FFD75A'; ctx.beginPath(); ctx.moveTo(-11, -22); ctx.bezierCurveTo(-15, 0, -8, 20, 2, 30); ctx.bezierCurveTo(11, 18, 15, 0, 11, -22); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#E2A01E'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(0, -18); ctx.quadraticCurveTo(-3, 4, 2, 22); ctx.stroke();
    ctx.fillStyle = '#6B3D1E'; rr(ctx, -5, -36, 10, 15, 4); ctx.fill();
    ctx.restore();
  }
  function drawMonkeyBumper(ctx, m, t) {
    const pop = clamp(1 - (t - m.popT) / 0.32, 0, 1), sc = 1 + 0.14 * Math.sin(pop * Math.PI), r = m.r, img = D.imgs.monkey_cute;
    ctx.save(); ctx.translate(m.x, m.y);
    ctx.fillStyle = 'rgba(3,24,26,.34)'; ctx.beginPath(); ctx.arc(0, 9, r + 1, 0, TAU); ctx.fill();
    /* 잎으로 두른 둥근 받침 = 실제로 튕기는 크기 */
    for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; leaf(ctx, Math.cos(a) * (r - 14), Math.sin(a) * (r - 14), 30, a, 10, i % 2 ? '#2F9163' : '#4FB072'); }
    ctx.fillStyle = C.mango; ctx.beginPath(); ctx.arc(0, 0, r - 2, 0, TAU); ctx.fill();
    ctx.fillStyle = pop > 0 ? '#FFF0BF' : '#FFD27A'; ctx.beginPath(); ctx.arc(0, 0, r - 9, 0, TAU); ctx.fill();
    ctx.scale(sc, sc); ctx.rotate(Math.sin(t * 2.4 + m.x) * 0.04);
    if (img && img.complete && img.naturalWidth) {
      const dw = r * 2.5, dh = dw * (img.naturalHeight / img.naturalWidth);
      ctx.scale(m.x > W / 2 ? -1 : 1, 1); ctx.drawImage(img, -dw / 2, -dh * 0.54, dw, dh);
    } else drawMonkeyFace(ctx, r * 0.78);
    ctx.restore();
  }
  function drawMonkeyFace(ctx, r) {
    const e = (x, y, a, b, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x * r, y * r, a * r, b * r, 0, 0, TAU); ctx.fill(); };
    [-1, 1].forEach((d) => { e(d * 0.88, 0, 0.3, 0.32, '#7A4326'); e(d * 0.88, 0.02, 0.17, 0.19, '#F2BE8C'); });
    e(0, -0.02, 0.84, 0.82, '#8F5230'); e(0, -0.1, 0.8, 0.72, '#9C5C37');
    e(-0.28, -0.08, 0.34, 0.38, '#FFDDB0'); e(0.28, -0.08, 0.34, 0.38, '#FFDDB0'); e(0, 0.34, 0.56, 0.38, '#FFDDB0');
    [-1, 1].forEach((d) => { e(d * 0.27, -0.06, 0.12, 0.15, '#3A1B14'); e(d * 0.27 + 0.05, -0.12, 0.045, 0.05, '#fff'); e(d * 0.44, 0.24, 0.1, 0.07, 'rgba(242,84,61,.35)'); });
    e(0, 0.16, 0.09, 0.055, '#6B3420');
    ctx.fillStyle = '#8A2D22'; ctx.beginPath(); ctx.arc(0, 0.34 * r, 0.22 * r, 0, Math.PI); ctx.fill(); e(0, 0.5, 0.1, 0.05, '#F2836B');
    ctx.fillStyle = '#7A4326'; ctx.beginPath(); ctx.moveTo(-0.14 * r, -0.76 * r); ctx.quadraticCurveTo(-0.05 * r, -1.08 * r, 0.12 * r, -1.02 * r); ctx.quadraticCurveTo(0.02 * r, -0.94 * r, 0.16 * r, -0.76 * r); ctx.fill();
  }

  /* ── 너구리 + 이름표 ── */
  let vecRaccoon = null;
  function raccoonSprite() {
    if (vecRaccoon) return vecRaccoon;
    const S = 288, cv = document.createElement('canvas'); cv.width = cv.height = S;
    const c = cv.getContext('2d'); c.translate(S / 2, S / 2 + 6); c.scale(S / 72, S / 72);
    const e = (x, y, a, b, col, r) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, a, b, r || 0, 0, TAU); c.fill(); };
    [-1, 1].forEach((d) => { e(d * 18, -20, 9, 10.5, '#4A5160', d * 0.5); e(d * 18, -18.5, 5, 6.5, '#F4B9A4', d * 0.5); });
    e(0, 0.6, 28.5, 26, '#6C7585'); e(0, -1, 28, 24.5, '#8A94A3');
    c.fillStyle = '#4A5160'; c.beginPath(); c.moveTo(-4, -25); c.quadraticCurveTo(0, -12, 4, -25); c.fill();
    [-1, 1].forEach((d) => { e(d * 12.5, -3.5, 13, 9.5, '#FFFFFF', d * 0.35); e(d * 21, 8, 7, 8, '#FFFFFF', d * 0.3); e(d * 12.5, 1, 11.5, 8.6, '#39404E', d * 0.42); });
    e(0, 11.5, 11.5, 9, '#FFFFFF');
    [-1, 1].forEach((d) => { e(d * 11, 0, 4.9, 5.4, '#FFFFFF'); e(d * 10.6, 0.5, 3.6, 4.2, '#161B26'); e(d * 10.6 + 1.3, -1.2, 1.4, 1.5, '#FFFFFF'); e(d * 18.5, 11, 3.6, 2.4, 'rgba(242,120,100,.5)'); });
    e(0, 7, 3.9, 2.8, '#20242E'); e(-1.1, 6.2, 1.2, 0.7, 'rgba(255,255,255,.6)');
    c.fillStyle = '#B23B30'; c.beginPath(); c.arc(0, 12, 4.2, 0, Math.PI); c.fill();
    return (vecRaccoon = cv);
  }
  function drawBalls(ctx, e) {
    const bs = e.balls, size = 68;
    let lead = null;
    if (e.started) lead = e.order[0] || bs.reduce((a, b) => (b.y > a.y ? b : a), bs[0]);
    for (let i = 0; i < bs.length; i++) {
      const b = bs[i]; if (b.done) continue;
      const img = D.imgs[b.sprite];
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.fillStyle = 'rgba(4,16,24,.26)'; ctx.beginPath(); ctx.ellipse(0, b.r * 0.95, b.r * 0.85, b.r * 0.3, 0, 0, TAU); ctx.fill();
      if (b !== lead && b.finished) { ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, 38, 0, TAU); ctx.stroke(); }
      if (b === lead) { ctx.fillStyle = 'rgba(255,179,44,.28)'; ctx.beginPath(); ctx.arc(0, 0, 45, 0, TAU); ctx.fill(); ctx.strokeStyle = C.mango; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, 39, 0, TAU); ctx.stroke(); }
      const fin = b.finished ? 1 + 0.12 * Math.max(0, 1 - (e.time - b.finishT) * 3) : 1;
      ctx.scale(fin, fin);
      ctx.rotate(e.started ? b.ang : Math.sin(b.ang) * 0.16);
      ctx.drawImage(img && img.complete && img.naturalWidth ? img : raccoonSprite(), -size / 2, -size / 2, size, size);
      ctx.restore();
    }
    if (D.cam.z < 0.45) return;
    ctx.font = '700 18px ' + FONT;
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    const tag = (b, on) => {
      if (!b || b.done) return;
      const txt = String(b.name || ''); if (!txt) return;
      const tw = ctx.measureText(txt).width, bw = tw + 25, bh = 25, bx = b.x - bw / 2, by = b.y + b.r + 7;
      rr(ctx, bx, by, bw, bh, 12.5); ctx.fillStyle = on ? C.mango : 'rgba(7,38,36,.9)'; ctx.fill();
      ctx.fillStyle = on ? '#4A1F08' : b.color; ctx.beginPath(); ctx.arc(bx + 10.5, by + bh / 2, 3.6, 0, TAU); ctx.fill();
      ctx.fillStyle = on ? '#3A1804' : '#FFFFFF'; ctx.fillText(txt, bx + 17, by + bh / 2 + 1);
    };
    for (let i = 0; i < bs.length; i++) if (bs[i] !== lead) tag(bs[i], false);
    tag(lead, true);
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
        ctx.font = `700 ${p.size}px ${FONT}`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.lineJoin = 'round'; ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(7,38,36,.92)';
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
  const CONF_COLS = ['#FFB32C', '#F2543D', '#3E9B6C', '#45C4D8', '#9BD36A', '#FFF1D2', '#FFD75A'];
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

  /* ══════════ 왼쪽 전체맵(미니맵) — 본 화면과 같은 배경 그림을 작게 ══════════ */
  function drawMinimap() {
    const ctx = D.mapCtx; const { mw, mh, dpr } = D.dims;
    if (!ctx || mw < 10 || mh < 10) return;
    const sc = Math.min(mw / W, mh / H), ox = (mw - W * sc) / 2, oy = (mh - H * sc) / 2;
    const key = [mw, mh, dpr].join('|');
    if (D.mapKey !== key || !D.mapStatic) {
      const cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(W * sc * dpr)); cv.height = Math.max(1, Math.round(H * sc * dpr));
      const c = cv.getContext('2d'); c.scale(cv.width / W, cv.height / H); paintStatic(c, 0, W, 0, H);
      D.mapStatic = cv; D.mapKey = key;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, mw, mh);
    ctx.save(); rr(ctx, ox, oy, W * sc, H * sc, 10); ctx.clip();
    ctx.drawImage(D.mapStatic, ox, oy, W * sc, H * sc);
    const e = D.engine;
    ctx.save(); ctx.translate(ox, oy); ctx.scale(sc, sc);
    drawWater(ctx, e ? e.time : 0);
    const co = e ? e.course : (D.mapCourse || (D.mapCourse = DE.buildCourse())), t = e ? e.time : 0;
    for (const b of co.boxes) { ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.ang || 0); ctx.fillStyle = b.kind === 'totem' ? C.mango : '#8CC6CB'; rr(ctx, -b.hx, -b.hy, b.hx * 2, b.hy * 2, 16); ctx.fill(); ctx.restore(); }
    for (const m of co.mushrooms) { ctx.fillStyle = m.kind === 'bumper' ? C.coral : m.kind === 'banana' ? '#FFD75A' : C.mango; ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, TAU); ctx.fill(); }
    ctx.strokeStyle = C.bone; ctx.lineCap = 'round'; ctx.lineWidth = 30;
    for (const s of co.spinners) { const a = s.a0 + s.w * t; ctx.beginPath(); ctx.moveTo(s.x - Math.cos(a) * s.len, s.y - Math.sin(a) * s.len); ctx.lineTo(s.x + Math.cos(a) * s.len, s.y + Math.sin(a) * s.len); ctx.stroke(); }
    ctx.restore();
    if (e) {
      const X = (x) => ox + x * sc, Y = (y) => oy + y * sc;
      const vw = D.dims.cw / D.cam.z, vh = D.dims.ch / D.cam.z;
      const rx = Math.max(0, D.cam.x), ry = Math.max(0, D.cam.y), rw = Math.min(W, vw), rh = Math.min(H - ry, vh);
      /* 지금 보고 있는 곳만 밝게 */
      ctx.fillStyle = 'rgba(5,30,28,.38)'; ctx.fillRect(ox, oy, W * sc, ry * sc); ctx.fillRect(ox, Y(ry + rh), W * sc, Math.max(0, (H - ry - rh) * sc));
      for (const b of e.balls) {
        if (b.done) continue;
        ctx.beginPath(); ctx.arc(X(clamp(b.x, 0, W)), Y(clamp(b.y, 0, H - 20)), b.finished ? 3.6 : 3, 0, TAU);
        ctx.fillStyle = b.finished ? C.mango : b.color; ctx.fill(); ctx.strokeStyle = 'rgba(8,30,30,.8)'; ctx.lineWidth = 1; ctx.stroke();
      }
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; rr(ctx, X(rx) + 1, Y(ry) + 1, rw * sc - 2, rh * sc - 2, 5); ctx.stroke();
    }
    ctx.restore();
  }

  /* ══════════ 오른쪽 순위 리스트 ══════════ */
  function currentList() {
    const e = D.engine; if (!e) return [];
    if (D.status === 'idle') return e.balls.slice();     // 출발 전 — 출전 명단(무작위 자리 순)
    return e.standings();
  }
  function updateRanks(force) {
    const list = currentList(); const e = D.engine;
    const key = D.status + '|' + (e ? e.finishCount : 0) + '|' + list.map((b) => b.i).join(',');
    if (!force && key === D.lastRankKey) return;
    D.lastRankKey = key;
    els.rankList.innerHTML = list.map((b, k) => {
      const top = (D.status !== 'idle' && k < 3) ? ' top' + (k + 1) : '';
      const fin = (D.status !== 'idle' && b.finished) ? ' fin' : '';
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
          addText(ev.x, ev.y - 32, '뽕!', '#FF8A6E', 36);
          if (sndOk('bumper', 0.075)) CT.audio.bumper();
        } else if (k === 'totem' || k === 'block') {
          addRing(ev.x, ev.y, 8, 46, '#FFF4D0', 6, 0.28);
          if (ev.v > 210) addText(ev.x, ev.y - 24, '톡!', k === 'totem' ? '#FFC655' : '#A9DCDD', 28);
          if (ev.v > 160 && sndOk('block', 0.06)) { if (k === 'totem') CT.audio.blockTock(); else CT.audio.softTock(); }
        } else if (k === 'angry') {
          addRing(ev.x, ev.y, 12, 70, '#FF9E8A', 9, 0.38);
          addText(ev.x, ev.y - 30, '퍽!', '#FFC655', 34);
          if (sndOk('bumper', 0.075)) CT.audio.bumper();
        } else if (k === 'bone') {
          addRing(ev.x, ev.y, 8, 54, '#FFF3CF', 7, 0.3);
          if (ev.v > 150) addText(ev.x, ev.y - 24, '톡!', '#FFF1D2', 28);
          if (sndOk('block', 0.06)) CT.audio.blockTock();
        } else if (k === 'banana') {
          addRing(ev.x, ev.y, 8, 44, '#FFF3A0', 6, 0.28);
          addText(ev.x, ev.y - 24, '미끅!', '#FFD75A', 26);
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
        els.liveTxt.textContent = `1위 ${ev.ball.name}!`;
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
    D.engine.start(); resetSlowmo(); primeFanfare();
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
    updateSlowmo(dtReal);
    D.engine.stepFrame(dtReal * (D.speed + (SLOW_RATE - D.speed) * D.slow));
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
    const lk = D.engine.order.length ? '1위 ' + D.engine.order[0].name + '!' : '';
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
    D.status = 'done'; resetSlowmo();
    try { CT.audio.bgm.stop(); } catch (e) {}
    const win = D.engine.order[0];
    D.winner = win || null;
    updateFx(0); updateCamera(0.2);
    draw(); drawMinimap(); updateRanks(true);
    syncControls();
    els.liveTxt.textContent = win ? `1위 ${win.name}!` : '결승!';
    if (D.cb && D.cb.onStatus) D.cb.onStatus('done');
    clearTimeout(D.resultTimer);
    D.resultTimer = setTimeout(() => { if (D.status === 'done' && !D.resultOpen) showResult(true); }, 520);
  }
  function stopRun() {
    resetSlowmo(); stopFanfare();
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
      els.start.textContent = st === 'running' ? '달리는 중' : st === 'done' ? '경기 끝' : '시작하기';
    }
    if (els.arena) els.arena.dataset.status = st;                 /* 디자인용 상태 표시 */
    if (els.reset) els.reset.disabled = false;
    if (els.speed) els.speed.querySelectorAll('button').forEach((b) => b.classList.toggle('on', Number(b.dataset.dspeed) === D.speed));
  }

  /* ══════════ 접전 슬로모션 ══════════
     결승선 바로 앞에서 1·2등이 아주 가까우면 시간만 천천히 흐르게 한다. 힘이나 속도는 건드리지 않는다. */
  const SLOW_RATE = 0.28, DUEL_Y = FINISH_Y - 85, DUEL_GAP = 26, DUEL_MAX = 4;
  function updateSlowmo(dt) {
    const e = D.engine;
    if (!D.slowOn && !D.slowPair && e.n > 1 && e.finishCount === 0) {
      let a = null, b = null;
      for (const q of e.balls) { if (!a || q.y > a.y) { b = a; a = q; } else if (!b || q.y > b.y) b = q; }
      if (a.y > DUEL_Y && a.y - b.y < DUEL_GAP) {
        D.slowOn = true; D.slowT = 0; D.slowPair = [a, b];
        try { CT.audio.bgm.setTempo(0.55); } catch (err) {}
      }
    }
    if (D.slowOn) {
      D.slowT += dt;
      if (D.slowPair.every((q) => q.finished) || D.slowT > DUEL_MAX) { D.slowOn = false; try { CT.audio.bgm.setTempo(speedTempo(D.speed)); } catch (err) {} }
    }
    D.slow += ((D.slowOn ? 1 : 0) - D.slow) * (1 - Math.exp(-dt * (D.slowOn ? 12 : 5)));
  }
  function resetSlowmo() { D.slow = 0; D.slowOn = false; D.slowT = 0; D.slowPair = null; }

  /* ══════════ 빵빠레 (앱 공통 mp3) ══════════
     v1.6.0 r4 — 정글 드롭도 결과 발표 빵빠레를 앱 공통 mp3(assets/audio/race-fanfare.mp3 · CT.audio.fanfare())로 통일한다.
     (zip 안의 assets/drop/race_fanfare.mp3 구 음원은 쓰지 않는다 · 소리 ON/OFF · 이전 재생 정지 · 로드 실패 시 합성음 폴백은 CT.audio 가 처리) */
  function primeFanfare() { try { CT.audio.unlock(); } catch (e) {} }
  function playFanfare() { try { CT.audio.fanfare(); } catch (e) {} }
  function stopFanfare() { try { CT.audio.stopFanfare(); } catch (e) {} }

  /* ══════════ 결과 이미지 저장 ══════════ */
  function paintResult(list, usePng) {
    const cols = 4, rows = Math.ceil(list.length / cols), w = 1080, top = 400, rowH = 62, h = top + 320 + rows * rowH + 90;
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const c = cv.getContext('2d'), win = list[0];
    const fit = (txt, size, max) => { c.font = `700 ${size}px ${FONT}`; const m = c.measureText(txt).width; if (m > max) c.font = `700 ${Math.floor(size * max / m)}px ${FONT}`; };
    c.fillStyle = '#FBFDF4'; c.fillRect(0, 0, w, h);
    c.save(); c.beginPath(); c.rect(0, 0, w, top); c.clip(); c.fillStyle = C.mango; c.fillRect(0, 0, w, top);
    c.fillStyle = '#FFC655'; for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; c.beginPath(); c.moveTo(w / 2, top * 0.92); c.lineTo(w / 2 + Math.cos(a) * 1200, top * 0.92 + Math.sin(a) * 1200); c.lineTo(w / 2 + Math.cos(a + 0.131) * 1200, top * 0.92 + Math.sin(a + 0.131) * 1200); c.fill(); }
    [[30, -1.25], [30, -0.5], [w - 30, -1.89], [w - 30, -2.64]].forEach(([x, a], i) => leaf(c, x - (i < 2 ? 60 : -60), top + 30, 350, a, 70, i % 2 ? C.leaf : C.fern));
    const im = D.imgs[win.sprite];
    c.drawImage(usePng && im && im.complete && im.naturalWidth ? im : raccoonSprite(), w / 2 - 180, top - 356, 360, 360);
    c.restore();
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = '#B4420F'; c.font = `700 44px ${FONT}`; c.fillText('우승', w / 2, top + 66);
    c.fillStyle = C.canopy; fit(win.name, 150, w - 160); c.fillText(win.name, w / 2, top + 180);
    const cw = (w - 120) / cols;
    list.forEach((b, i) => {
      const x = 60 + (i % cols) * cw, y = top + 320 + Math.floor(i / cols) * rowH, bg = ['#FFB32C', '#C9DAD5', '#E79A66'][i];
      if (bg) { rr(c, x + 6, y - 23, 52, 46, 14); c.fillStyle = bg; c.fill(); }
      c.textAlign = 'center'; c.fillStyle = bg ? '#12352F' : '#5A7A71'; c.font = `700 26px ${FONT}`; c.fillText(String(i + 1), x + 32, y + 1);
      c.textAlign = 'left'; c.fillStyle = '#12352F'; fit(b.name, 32, cw - 84); c.fillText(b.name, x + 72, y + 1);
    });
    const d = new Date();
    c.textAlign = 'center'; c.fillStyle = '#5A7A71'; c.font = `700 26px ${FONT}`;
    c.fillText(`정글 드롭  ${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일`, w / 2, h - 52);
    return cv;
  }
  async function saveResultImage(btn) {
    const list = D.engine ? D.engine.standings() : []; if (!list.length) return;
    const toBlob = (cv) => new Promise((ok, no) => { try { cv.toBlob((b) => (b ? ok(b) : no(new Error('blob'))), 'image/png'); } catch (e) { no(e); } });
    btn.disabled = true;
    try {
      let blob;
      /* 파일을 더블클릭해 연 경우 브라우저가 PNG가 섞인 그림 저장을 막으므로, 그때는 벡터 너구리로 다시 그린다 */
      try { blob = await toBlob(paintResult(list, true)); } catch (e) { blob = await toBlob(paintResult(list, false)); }
      const d = new Date(), p2 = (n) => String(n).padStart(2, '0');
      const name = `정글드롭_${String(list[0].name).replace(/[\\/:*?"<>|\s]/g, '')}_${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}.png`;
      if (CT.saveFile) await CT.saveFile(blob, name);
      else {
        const a = document.createElement('a'), url = URL.createObjectURL(blob);
        a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 30000);
      }
      btn.textContent = '저장했어요';
    } catch (e) { btn.textContent = '이미지 저장'; CT.toast('이미지를 저장하지 못했어요. 다시 눌러 주세요'); }
    btn.disabled = false;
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
    if (D.status === 'idle') { CT.toast('시작하기를 누르면 순위가 정해져요'); return; }
    const list = e.standings();
    if (!list.length) return;
    const win = list[0];
    D.resultOpen = true;
    const rows = list.map((b, i) => `<li class="dr-rl${i < 3 ? ' r' + (i + 1) : ''}"><span class="n">${i + 1}</span><span class="nm">${CT.esc(b.name)}</span></li>`).join('');
    const lf = (c) => `<svg class="dr-res-leaf ${c}" viewBox="0 0 120 120" aria-hidden="true"><path d="M4 116C6 70 20 30 62 6c6 44-10 84-58 110z"/><path d="M4 116C26 76 62 54 116 60c-18 36-58 56-112 56z"/></svg>`;
    els.result.innerHTML = `<canvas class="res-fx" aria-hidden="true"></canvas>
      <div class="dr-res-card" role="dialog" aria-modal="true" aria-label="우승 결과">
        <button class="dr-res-close" type="button" data-drclose aria-label="닫기"></button>
        <div class="dr-res-stage">
          ${lf('l')}${lf('r')}
          <img class="dr-res-char" src="assets/drop/${win.sprite}.png" alt="">
        </div>
        <div class="dr-res-body">
          <div class="dr-res-kicker">${done ? '우승' : '현재 1위'}</div>
          <b class="dr-res-name">${CT.esc(win.name)}</b>
          ${done ? '' : '<div class="dr-res-sub">아직 달리는 중이에요. 결승이 끝나면 확정돼요.</div>'}
          <ol class="dr-res-list">${rows}</ol>
          <div class="dr-res-btns">
            <button class="btn ghost big" type="button" data-drclose>닫기</button>
            ${done ? '<button class="btn ghost big" type="button" data-drsave>이미지 저장</button>' : ''}
            ${done ? '<button class="btn primary big" type="button" data-dragain>다시 뽑기</button>' : ''}
          </div>
        </div>
      </div>`;
    const ch = els.result.querySelector('.dr-res-char');
    const useVec = () => { ch.onerror = null; try { ch.src = raccoonSprite().toDataURL(); } catch (err) {} };
    ch.onerror = useVec; if (ch.complete && ch.src && !ch.naturalWidth && D.imgs[win.sprite] && D.imgs[win.sprite].complete) useVec();
    els.result.hidden = false;
    els.result.querySelectorAll('[data-drclose]').forEach((b) => b.addEventListener('click', () => { CT.audio.tick(); hideResult(); if (D.status === 'idle') draw(); }));
    const save = els.result.querySelector('[data-drsave]');
    if (save) save.addEventListener('click', () => { CT.audio.tick(); saveResultImage(save); });
    const again = els.result.querySelector('[data-dragain]');
    if (again) again.addEventListener('click', () => { CT.audio.tick(); hideResult(true); restartWithFreshPool(); });
    if (done) {
      /* 🎺 최종 등수 팝업이 뜰 때 빵빠레가 딱 한 번만 — 중복·연속 재생 금지(fanfareDone) */
      if (!D.fanfareDone) { D.fanfareDone = true; playFanfare(); }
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
    if (CT.audio.onChange) CT.audio.onChange((on) => { if (!on) stopFanfare(); });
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
    onHide() { stopFanfare(); try { CT.audio.bgm.stop(); } catch (e) {} },
    showResult, hideResult,
    get state() { return D; },
    _engine: () => D.engine
  };
})();
