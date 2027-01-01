/* ═══ 교실 도구 · 🙋 개인 뽑기 — 정글 물리 드롭 2D 엔진 (v1.2.0) ═══
   DOM 없이 순수 물리만 담당한다(그리기·소리·UI 는 drop-game.js / picker.js).
   · 강체 원형(학생) + 캡슐 세그먼트 벽/흙 경사로 + 회전하는 OBB 토템·돌 블록 + 원형 버섯 범퍼
   · 고정 서브스텝(1/240초)으로 벽 뚫림 0 · 끼임 탈출 넛지 · 30초 안에 전원 결승 통과 보장
   · 월드(세로형 정글 코스): 출발 잔디 → 지그재그 흙 동굴 → 정글 핀볼 → 폭포 깔때기 결승
   · 좌표는 월드 단위(px), y 가 아래로 증가한다. */
(function () {
  const CT = (window.CT = window.CT || {});

  const W = 860, H = 3700, CX = W / 2, R0 = 25;
  const Z_START = 400;     // 출발 잔디 구역 끝
  const Z_CAVE = 1540;     // 흙 동굴 구역 끝 · 정글 핀볼 시작
  const Z_PIN = 2560;      // 핀볼 구역 끝 · 폭포 깔때기 시작
  const WATER_Y = 2886;    // 폭포 수면
  const FINISH_Y = 3360;   // 결승선
  const GRAV = 2420;
  const VMAX = 1750;
  const VIEW_H = 860;      // 화면에 담는 최대 월드 높이(세로) — 폰처럼 좁은 화면에서 확대 기준
  const SUB = 1 / 240;     // 고정 서브스텝

  const PALETTE = ['#F6D9A8', '#B9D6EA', '#F3B7A6', '#C3DEC6', '#D6C7E8', '#F3E3A6', '#EFC7D3', '#B9DDD8'];

  /* 시드 난수(테스트 재현용) — 지정 없으면 Math.random */
  function seeded(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ───────── 코스(충돌체) 만들기 ───────── */
  function buildCourse() {
    const segs = [], boxes = [], mushrooms = [];
    const seg = (x1, y1, x2, y2, o) => {
      const s = Object.assign({ x1, y1, x2, y2, r: 14, e: 0.35, mu: 0.45, kind: 'ramp', collide: true }, o || {});
      s.minX = Math.min(x1, x2) - s.r; s.maxX = Math.max(x1, x2) + s.r;
      s.minY = Math.min(y1, y2) - s.r; s.maxY = Math.max(y1, y2) + s.r;
      segs.push(s); return s;
    };

    /* 양옆 바깥 벽 — 출발 ~ 깔때기 입구까지 */
    seg(2, 0, 2, Z_PIN, { r: 2, e: 0.32, mu: 0.5, kind: 'wall' });
    seg(W - 2, 0, W - 2, Z_PIN, { r: 2, e: 0.32, mu: 0.5, kind: 'wall' });

    /* 출발 → 가운데로 모으는 깔때기(깔때기 턱) */
    seg(0, 392, 255, 470, { r: 14, e: 0.10, mu: 0.5, kind: 'ramp' });
    seg(W, 392, W - 255, 470, { r: 14, e: 0.10, mu: 0.5, kind: 'ramp' });

    /* 지그재그 흙 동굴 — 좌·우 벽에 번갈아 붙은 4개의 큰 흙 경사로 */
    seg(0, 505, 575, 745, { r: 22, e: 0.10, mu: 0.55, kind: 'ramp' });
    seg(W, 790, 295, 1010, { r: 22, e: 0.10, mu: 0.55, kind: 'ramp' });
    seg(0, 1075, 575, 1305, { r: 22, e: 0.10, mu: 0.55, kind: 'ramp' });
    seg(W, 1350, 430, 1545, { r: 22, e: 0.10, mu: 0.55, kind: 'ramp' });

    /* 출발 가운데 마름모 분할 장애물 (동굴 입구) */
    boxes.push({ x: CX, y: 482, hx: 48, hy: 48, base: Math.PI / 4, ang: Math.PI / 4, amp: 0, spd: 0, phase: 0, dir: 1, e: 0.2, mu: 0.45, kind: 'ramp', r: Math.hypot(48, 48) });

    /* 정글 핀볼 — 회전하는 토템(노랑 웃는 얼굴) · 돌(파란 소용돌이) 블록 11개 */
    const blocks = [
      [134, 1880, 1], [332, 1880, -1], [528, 1880, 1], [726, 1880, -1],
      [233, 2035, -1], [430, 2035, 1], [627, 2035, -1],
      [134, 2185, -1], [332, 2185, 1], [528, 2185, -1], [726, 2185, 1]
    ];
    blocks.forEach(([x, y, dir], i) => {
      const totem = (i % 2 === 0);
      boxes.push({
        x, y, hx: 42, hy: 42, base: ((i % 3) - 1) * 0.2, ang: 0, amp: 0.42, spd: 0.82 + (i % 4) * 0.16,
        phase: i * 1.7, dir, e: totem ? 0.9 : 0.78, mu: 0.3, kind: totem ? 'totem' : 'block', r: 60
      });
    });

    /* 통통 튀는 빨간 버섯 범퍼 3개 */
    [[140, 2352, 46], [430, 2368, 50], [720, 2352, 46]].forEach(([x, y, r]) => {
      mushrooms.push({ x, y, r, e: 1.18, kick: 440, kind: 'bumper', popT: -9, popDir: 0 });
    });

    /* 폭포 깔때기 절벽 경사 → 좁은 폭포 수로 */
    seg(0, Z_PIN, 300, 2876, { r: 10, e: 0.05, mu: 0.45, kind: 'cliff' });
    seg(W, Z_PIN, 560, 2876, { r: 10, e: 0.05, mu: 0.45, kind: 'cliff' });
    seg(300, 2876, 300, H, { r: 8, e: 0.08, mu: 0.3, kind: 'channel' });
    seg(560, 2876, 560, H, { r: 8, e: 0.08, mu: 0.3, kind: 'channel' });

    return { segs, boxes, mushrooms };
  }

  /* ───────── 엔진 인스턴스 ───────── */
  function createEngine(pool, opts) {
    opts = opts || {};
    const rng = opts.rng || Math.random;
    const course = buildCourse();
    const n = pool.length;

    /* 출발 줄 — 1~14명 1줄 · 15~28명 2줄 · 29~40명 3줄, 자리는 무작위로 섞어 공정하게 */
    const rows = n <= 14 ? 1 : n <= 28 ? 2 : 3;
    const perRow = Math.ceil(n / Math.max(1, rows));
    const spacing = Math.min(64, 720 / Math.max(1, perRow - 1));
    const rowY = rows === 1 ? [214] : rows === 2 ? [180, 252] : [148, 220, 292];
    const slotOf = new Array(n);
    const perm = [];
    for (let i = 0; i < n; i++) perm.push(i);
    for (let i = n - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); const t = perm[i]; perm[i] = perm[j]; perm[j] = t; }
    perm.forEach((pIdx, slot) => { slotOf[pIdx] = slot; });

    const balls = pool.map((p, i) => {
      const slot = slotOf[i];
      const row = Math.floor(slot / perRow);
      const col = slot % perRow;
      const inRow = Math.min(perRow, n - row * perRow);
      const rowW = spacing * (inRow - 1);
      const sx = CX - rowW / 2 + col * spacing + (rng() * 2 - 1) * 3.2;
      const sy = rowY[row] + (rng() * 2 - 1) * 4;
      const r = 22 + rng() * 2.2;
      return {
        i, idx: p.idx, num: p.num != null ? p.num : i + 1, name: p.name,
        sprite: (i % 2 === 0) ? 'monkey' : 'raccoon',
        color: PALETTE[i % PALETTE.length],
        x: sx, y: sy, vx: (rng() * 2 - 1) * 38, vy: 0, r, m: r * r,
        ang: rng() * Math.PI * 2, av: 0,
        bestY: sy, progY: sy, progT: 0, stall: 0, nudges: 0, hitCd: 0, splashed: false,
        finished: false, rank: 0, finishT: 0, done: false, inWater: false
      };
    });

    const E = {
      n, balls, course, time: 0, started: false, allDone: false,
      finishCount: 0, order: [], events: [], fallbacks: 0, totalNudges: 0, nudgeLog: [],
      W, H, CX, Z_START, Z_CAVE, Z_PIN, WATER_Y, FINISH_Y
    };

    /* ── 충돌 해석 공통 ── */
    let CUR_DT = SUB;
    function resolve(ball, nx, ny, pen, e, mu, kind, hx, hy, surfVx, surfVy) {
      ball.x += nx * pen; ball.y += ny * pen;
      let rvx = ball.vx - (surfVx || 0), rvy = ball.vy - (surfVy || 0);
      const vn = rvx * nx + rvy * ny;
      const rest = (-vn > 70) ? e : 0;
      if (vn < 0) {
        const jn = -(1 + rest) * vn;
        rvx += nx * jn; rvy += ny * jn;
      }
      /* 접선 마찰 — 초당 계수(mu)로 시간 비례 감속: 굴러 내려가되 미끄러짐은 줄임 */
      const tx = -ny, ty = nx;
      const vt = rvx * tx + rvy * ty;
      const vt2 = vt * Math.exp(-(mu || 0) * CUR_DT);
      rvx += tx * (vt2 - vt); rvy += ty * (vt2 - vt);
      ball.vx = rvx + (surfVx || 0); ball.vy = rvy + (surfVy || 0);
      ball.av = ball.av * 0.7 + (vt2 / ball.r) * 0.3;

      if (kind === 'bumper' && -vn > 30) {
        /* 버섯 범퍼 — 최소 튕김 속도를 보장해 시원하게 ‘뽕!’ */
        const outN = -(ball.vx * nx + ball.vy * ny);
        if (outN < 450) { const add = 450 - outN; ball.vx += nx * add; ball.vy += ny * add; }
      }
      if (-vn > 140 && ball.hitCd <= 0) {
        ball.hitCd = 0.07;
        E.events.push({ type: 'hit', kind, x: hx, y: hy, v: -vn, ball });
      }
    }

    function collideSegs(ball) {
      const segs = course.segs, R = ball.r;
      for (let i = 0; i < segs.length; i++) {
        const s = segs[i];
        if (ball.x + R < s.minX || ball.x - R > s.maxX || ball.y + R < s.minY || ball.y - R > s.maxY) continue;
        const dx = s.x2 - s.x1, dy = s.y2 - s.y1;
        const L2 = dx * dx + dy * dy || 1;
        let t = ((ball.x - s.x1) * dx + (ball.y - s.y1) * dy) / L2;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const cx = s.x1 + dx * t, cy = s.y1 + dy * t;
        let nx = ball.x - cx, ny = ball.y - cy;
        let d = Math.hypot(nx, ny);
        const rad = R + s.r;
        if (d >= rad) continue;
        if (d < 1e-6) { nx = 0; ny = -1; d = 1; }
        nx /= d; ny /= d;
        resolve(ball, nx, ny, rad - d, s.e, s.mu, s.kind, cx, cy, 0, 0);
      }
    }

    function collideBoxes(ball) {
      const boxes = course.boxes, R = ball.r, t = E.time;
      for (let i = 0; i < boxes.length; i++) {
        const b = boxes[i];
        const dx = ball.x - b.x, dy = ball.y - b.y;
        const rr = R + b.r;
        if (dx * dx + dy * dy > rr * rr) continue;
        const ca = Math.cos(-b.ang), sa = Math.sin(-b.ang);
        const lx = dx * ca - dy * sa, ly = dx * sa + dy * ca;
        const qx = lx < -b.hx ? -b.hx : lx > b.hx ? b.hx : lx;
        const qy = ly < -b.hy ? -b.hy : ly > b.hy ? b.hy : ly;
        let ox = lx - qx, oy = ly - qy;
        let d = Math.hypot(ox, oy);
        let nlx, nly, pen;
        if (d < 1e-6) {
          /* 중심이 상자 안에 들어온 경우 — 가장 가까운 면으로 밀어낸다 */
          const px = b.hx - Math.abs(lx), py = b.hy - Math.abs(ly);
          if (px < py) { nlx = lx < 0 ? -1 : 1; nly = 0; pen = px + R; }
          else { nlx = 0; nly = ly < 0 ? -1 : 1; pen = py + R; }
        } else {
          if (d >= R) continue;
          nlx = ox / d; nly = oy / d; pen = R - d;
        }
        /* 로컬 → 월드 법선 */
        const ca2 = Math.cos(b.ang), sa2 = Math.sin(b.ang);
        const nx = nlx * ca2 - nly * sa2, ny = nlx * sa2 + nly * ca2;
        /* 회전하는 블록 표면 속도 */
        let svx = 0, svy = 0;
        if (b.amp) {
          const w = b.amp * b.spd * Math.cos(b.spd * t + b.phase) * b.dir;  // dAng/dt
          svx = -w * dy * 0.6; svy = w * dx * 0.6;
        }
        const hx = qx * ca2 - qy * sa2 + b.x, hy = qx * sa2 + qy * ca2 + b.y;
        resolve(ball, nx, ny, pen, b.e, b.mu, b.kind, hx, hy, svx, svy);
      }
    }

    function collideMushrooms(ball) {
      const ms = course.mushrooms, R = ball.r;
      for (let i = 0; i < ms.length; i++) {
        const m = ms[i];
        const dx = ball.x - m.x, dy = ball.y - m.y;
        const rad = R + m.r;
        const d2 = dx * dx + dy * dy;
        if (d2 >= rad * rad) continue;
        const d = Math.sqrt(d2) || 1;
        const nx = dx / d, ny = dy / d;
        resolve(ball, nx, ny, rad - d, m.e, 0.05, 'bumper', m.x + nx * m.r, m.y + ny * m.r, 0, 0);
        m.popT = E.time; m.popDir = Math.atan2(ny, nx);
      }
    }

    function collideBalls() {
      const bs = E.balls, N = bs.length;
      for (let i = 0; i < N; i++) {
        const a = bs[i]; if (a.done) continue;
        for (let j = i + 1; j < N; j++) {
          const b = bs[j]; if (b.done) continue;
          const dx = b.x - a.x, dy = b.y - a.y;
          const rr = a.r + b.r;
          if (dx > rr || dx < -rr || dy > rr || dy < -rr) continue;
          const d2 = dx * dx + dy * dy;
          if (d2 >= rr * rr) continue;
          const d = Math.sqrt(d2) || 0.001;
          const nx = dx / d, ny = dy / d, pen = rr - d;
          const ma = a.m, mb = b.m, sum = ma + mb;
          a.x -= nx * pen * (mb / sum); a.y -= ny * pen * (mb / sum);
          b.x += nx * pen * (ma / sum); b.y += ny * pen * (ma / sum);
          const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
          if (rel < 0) {
            const jn = -(1 + 0.22) * rel / (1 / ma + 1 / mb);
            a.vx -= (nx * jn) / ma; a.vy -= (ny * jn) / ma;
            b.vx += (nx * jn) / mb; b.vy += (ny * jn) / mb;
          }
        }
      }
    }

    function substep(dt) {
      E.time += dt; const t = E.time;
      const boxes = course.boxes;
      for (let i = 0; i < boxes.length; i++) {
        const b = boxes[i];
        if (b.amp) b.ang = b.base + b.amp * Math.sin(b.spd * t + b.phase) * b.dir;
      }
      /* 오래 걸리는 학생에게는 살짝 더 무거운 중력 — 절반 이상 결승하면 뒤처진 학생도 쏙쏙 내려와 30초 안에 전원 결승 */
      let extraG = t > 15 ? Math.min(2.2, (t - 15) * 0.10) : 0;
      if (E.n > 3 && E.finishCount >= Math.ceil(E.n * 0.5)) extraG = Math.max(extraG, 0.65);
      if (E.n > 3 && E.finishCount >= E.n - 2 && E.finishCount < E.n) extraG = Math.max(extraG, 1.1);
      const bs = E.balls;
      for (let i = 0; i < bs.length; i++) {
        const ball = bs[i]; if (ball.done) continue;
        ball.vy += GRAV * (1 + extraG) * dt;
        if (ball.y > WATER_Y) {
          if (!ball.inWater) { ball.inWater = true; if (!ball.splashed) { ball.splashed = true; E.events.push({ type: 'splash', x: ball.x, y: WATER_Y, ball }); } }
          ball.vy *= Math.exp(-1.95 * dt);
          ball.vx *= Math.exp(-1.1 * dt);
          ball.vx += (CX - ball.x) * 2.0 * dt;
        }
        const sp2 = ball.vx * ball.vx + ball.vy * ball.vy;
        if (sp2 > VMAX * VMAX) { const k = VMAX / Math.sqrt(sp2); ball.vx *= k; ball.vy *= k; }
        ball.x += ball.vx * dt; ball.y += ball.vy * dt;
        ball.ang += ball.av * dt;
        ball.av *= Math.exp(-0.35 * dt);
        if (ball.hitCd > 0) ball.hitCd -= dt;
        collideSegs(ball);
        collideBoxes(ball);
        collideMushrooms(ball);
      }
      collideBalls();

      for (let i = 0; i < bs.length; i++) {
        const ball = bs[i]; if (ball.done) continue;
        if (!ball.finished) {
          /* 끼임 감지 — 0.6초 창마다 8px 이상 내려갔는지 확인, 2번 연속 못 내려가면 탈출 넛지 */
          ball.progT += dt;
          if (ball.progT >= 0.6) {
            ball.progT = 0;
            if (ball.y - ball.progY < 8) ball.stall += 0.6;
            else { ball.progY = ball.y; ball.stall = 0; }
          }
          if (ball.stall >= 1.2 && ball.y < WATER_Y - 60) {
            ball.stall = 0; ball.progT = 0; ball.nudges++; E.totalNudges++;
            E.nudgeLog.push({ x: Math.round(ball.x), y: Math.round(ball.y) });
            ball.vy = Math.max(ball.vy, 40) + 340 + ball.nudges * 70;
            ball.vx += (rng() * 2 - 1) * 250;
            if (ball.nudges >= 2 || t > 18) ball.vx += (CX - ball.x) * 0.9;
          }
          if (t > 22 && ball.y < Z_PIN) { ball.vx += (CX - ball.x) * 1.4 * dt; ball.vy += 520 * dt; }
          if (t > 27) {
            /* 최후 안전장치 — 그래도 남았다면 폭포 수로로 내려보내 30초 안에 반드시 결승 */
            E.fallbacks++;
            ball.x = 360 + rng() * 140; ball.y = WATER_Y + 24 + rng() * 60;
            ball.vx = 0; ball.vy = 320; ball.bestY = ball.y; ball.progY = ball.y; ball.progT = 0; ball.stall = 0; ball.inWater = true; ball.splashed = true;
          }
          if (ball.y >= FINISH_Y) {
            ball.finished = true; ball.rank = ++E.finishCount; ball.finishT = t;
            E.order.push(ball);
            E.events.push({ type: 'finish', ball, rank: ball.rank });
            if (ball.rank === 1) E.events.push({ type: 'winner', ball });
          }
        } else if (ball.y > H - 34) {
          ball.done = true;
        }
      }
      if (E.finishCount >= E.n) E.allDone = true;
    }

    E.start = function () { if (!E.started) { E.started = true; } };
    E.stepFrame = function (dtTotal) {
      if (!E.started || E.allDone) return;
      let dt = dtTotal;
      if (dt > 0.12) dt = 0.12;
      const steps = Math.max(1, Math.ceil(dt / SUB));
      const h = dt / steps;
      CUR_DT = h;
      for (let s = 0; s < steps && !E.allDone; s++) substep(h);
    };
    E.takeEvents = function () { const ev = E.events; E.events = []; return ev; };
    /* 결과(결승 통과 순 + 아직 안 온 학생은 현재 높이 순) */
    E.standings = function () {
      const fin = E.order.slice();
      const rest = E.balls.filter((b) => !b.finished).sort((a, b) => b.y - a.y);
      return fin.concat(rest);
    };
    /* 테스트용 — 헤드리스로 끝까지 굴리고 요약 반환 */
    E.runHeadless = function (maxT) {
      maxT = maxT || 34;
      E.start();
      let guard = 0;
      while (!E.allDone && E.time < maxT && guard++ < 100000) E.stepFrame(1 / 60);
      return E.summary();
    };
    E.summary = function () {
      return {
        n: E.n, time: +E.time.toFixed(2), finished: E.finishCount, allDone: E.allDone,
        order: E.order.map((b) => b.idx), ranks: E.order.map((b) => ({ idx: b.idx, rank: b.rank, t: +b.finishT.toFixed(2) })),
        fallbacks: E.fallbacks, nudges: E.totalNudges,
        stuck: E.balls.filter((b) => !b.finished).map((b) => ({ idx: b.idx, x: +b.x.toFixed(1), y: +b.y.toFixed(1) }))
      };
    };

    return E;
  }

  CT.dropEngine = {
    W, H, CX, R: R0, Z_START, Z_CAVE, Z_PIN, WATER_Y, FINISH_Y, VIEW_H, SUB, GRAV, PALETTE,
    buildCourse, createEngine, seeded
  };
})();
