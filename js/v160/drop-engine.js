/* ═══ 수업 도우미 앱 · 🙋 개인 뽑기 — 정글 물리 드롭 2D 엔진 (v1.6.0 r2 + 좌·중·우 세 갈래 코스) ═══
   DOM 없이 순수 물리만 담당한다(그리기·소리·UI 는 drop-game.js / picker.js).
   · 강체 원형(학생 = 전원 너구리) + 캡슐 세그먼트(터널 벽·흙 섬·잔디 경사·폭포 수로)
     + 천천히 흔들리는 OBB 토템·돌 블록 + 원형 버섯/화난 원숭이 범퍼 + 바나나 껍질 + 빙글빙글 회전하는 뼈다귀 바
   · 고정 서브스텝(1/240초)으로 벽 뚫림 0 · 끼임 탈출 넛지 · 35초 안에 전원 결승 통과 보장
   · 월드(참고 영상 1134·전체맵 사진 그대로, 세로형 정글 코스):
       출발 잔디(야자수·화난 원숭이 범퍼 2·바나나·회전 뼈다귀 2·초록 지붕 쐐기) →
       흙 동굴(갈라지는 안개굴 터널 미로·티라노/암모나이트 섬·출구 회전 뼈다귀 3) →
       정글 핀볼(토템·돌 블록 2줄 + 버섯 범퍼 2줄 + 가운데 1개) → 폭포 V 깔때기 → 거품 폭포 수로 결승
   · 좌표는 월드 단위(px), y 가 아래로 증가한다. */
(function () {
  const CT = (window.CT = window.CT || {});

  const W = 860, H = 5830, CX = W / 2, R0 = 25;
  const Z_START = 1505;    // 출발 잔디 끝 · 흙 동굴 터널 입구
  const Z_CAVE = 4006;     // 흙 동굴(터널 미로·출구 뼈다귀) 끝 · 정글 핀볼 시작
  const Z_PIN = 5087;      // 핀볼 구역 끝 · 폭포 깔때기 시작
  const WATER_Y = 5240;    // 폭포 수면 (V 깔때기 안쪽)
  const CONV_Y = 5480;     // V 깔때기가 폭포 수로 폭(300~560)으로 좁혀지는 곳
  const CH_L = 300, CH_R = 560;
  const FINISH_Y = 5720;   // 결승선
  const GRAV = 2420;
  const VMAX = 1750;

  /* ───────── 코스 튜닝값 (참고 영상 1134 · 전체맵 사진 실측 비율) ─────────
     핀볼: 한 변 ≈88px 블록(반 44) 5개·4개를 190px 간격 2줄로 엇갈리게,
     버섯 범퍼 2줄×2개 + 가운데 1개(r5: 두 줄 사이 정중앙 430·4857 에 빨간 버섯 범퍼 1개 추가 — 좌우 대칭 유지),
     회전 뼈다귀(출발 2·동굴 출구 4 — v1.6.0 r2 에서 왼쪽 통로 뼈다귀 추가), 화난 원숭이 범퍼 2, 바나나 껍질 1.
     v1.6.0 r2 좌우 밸런스 보정: 출구 뼈다귀 회전 방향·돌블록 1줄 기울기 대칭·아래 다이아몬드 섬 468·오른쪽 흙띠 +70px. */
  const TUNE = {
    blk: 44, sway: 0.05, eTotem: 0.8, eBlock: 0.72, blkMu: 0.10,
    rows: [
      { y: 4346, xs: [10, 226, 434, 638, 850], totem: [0, 1, 0, 1, 0], tilt: [0.16, -0.16, 0, 0.16, -0.16] },
      { y: 4536, xs: [120, 330, 536, 746], totem: [1, 0, 1, 0], tilt: [0.2, 0.2, -0.2, -0.2] }
    ],
    bumps: [[198, 4793, 50], [662, 4793, 50], [430, 4857, 50], [163, 4922, 50], [697, 4922, 50]],
    bumpE: 1.12, bumpKick: 560,
    /* 회전 뼈다귀 바 — [x, y, 반길이, 회전각속도(rad/s), 시작각] */
    bones: [
      [205, 1290, 92, -1.9, 0.36], [655, 1290, 92, 1.9, -0.36],
      [100, 3684, 68, 2.2, 0.2], [190, 3785, 92, -2.0, 0.2], [430, 3768, 87, 1.5, 1.1], [673, 3785, 92, 2.0, -0.3]
    ],
    boneR: 15, boneE: 0.62, boneKick: 430,
    /* 화난 원숭이 범퍼 2 (출발 잔디 좌우 벽) · 바나나 껍질 1 (가운데) */
    angry: [[34, 1118, 56], [826, 1118, 56]], angryE: 1.05, angryKick: 470,
    banana: [430, 1146, 34], bananaSlip: 330,
    /* 동굴 터널 벽 — 흙벽에 스치며 미끄-얼 천천히 내려오도록 마찰·공기저항 */
    tunR: 10, tunE: 0.14, tunMu: 1.4, caveDrag: 2.2,
    funnelMu: 5.0,
    /* v1.5.0: 물에 빠진 뒤에는 물살을 타고 후루룩 — 기존보다 약 1.8배 빠르게 결승까지 흘러간다 */
    waterG: 0.08, waterCap: 320, waterDrag: 1.86, waterFlow: 112, waterLateral: 1.0,
    nudgePop: 320, nudgeVx: 340, nudgePull: 0.5,
    /* v1.3.0 약한 간격 탄성(rubber-banding) — 1등이 5등 그룹에서 rbGap 이상 앞서면 선두만 미세하게 끌어당겨
       선두 그룹이 한 화면에 함께 잡히도록 한다. 누가 선두여도 동일하게 적용돼 공정하고, 결승 구간(폭포)에서는 끈다. */
    rbGap: 150, rbK: 0.0022, rbMax: 0.8, rbPull: 0.45, rbPullMax: 300, rbCapMin: 520, rbCapSpan: 500
  };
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

  /* ───────── 동굴 터널 지형(전체맵 사진 그대로) ─────────
     흙(연한 갈색)을 파낸 짙은 터널 — 흙 덩어리(섬)들을 닫힌 다각형으로 두고 그 테두리가 터널 벽이다.
     · island1  : 맨 위 가운데 큰 섬(티라노 뼈 화석 + 암모나이트) — 좌우 두 줄기 터널이 감싸 내려간다
     · island2  : 중단 X 교차 뒤의 큰 지그재그 흙띠 (좌 벽 터널과 가운데 터널을 가른다)
     · island3a/3b : 오른쪽 작은 다이아몬드 섬 2개
     · rightBand : 오른쪽 벽에 붙은 굽이치는 흙띠
     · bottomGem : 출구 직전 작은 다이아몬드 섬
     좌·우 바깥 벽(x=0, x=W)은 모든 구간에서 벽돌 흙벽이다. */
  const CAVE = {
    /* 지붕 꼭대기 2개 — 왼쪽·가운데·오른쪽 세 터널로 고르게 가른다 */
    roofL: [[252, 1505], [280, 1395], [300, 1395], [352, 1505]],
    roofR: [[508, 1505], [560, 1395], [580, 1395], [608, 1505]],
    island1L: [[252, 1505], [352, 1505], [362, 1600], [378, 1690], [389, 1780], [392, 1870], [385, 1960], [370, 2050], [354, 2140], [339, 2230], [332, 2320], [335, 2410], [346, 2500], [362, 2590], [372, 2665], [346, 2690], [322, 2650], [295, 2560], [254, 2473], [214, 2401], [174, 2328], [145, 2255], [145, 2120], [180, 2062], [205, 1950], [205, 1850], [252, 1747]],
    island1R: [[508, 1505], [608, 1505], [608, 1747], [645, 1850], [645, 1950], [668, 2062], [694, 2120], [694, 2255], [666, 2328], [626, 2401], [585, 2473], [545, 2546], [520, 2640], [504, 2680], [488, 2650], [498, 2590], [482, 2500], [471, 2410], [468, 2320], [475, 2230], [490, 2140], [506, 2050], [521, 1960], [528, 1870], [525, 1780], [514, 1690], [498, 1600]],
    island2: [[244, 2822], [266, 2836], [283, 2861], [307, 2909], [335, 2957], [363, 3006], [388, 3054], [436, 3151],
      [412, 3199], [384, 3248], [367, 3272], [355, 3296], [331, 3345], [347, 3393], [350, 3442], [404, 3490],
      [432, 3538], [424, 3587], [396, 3635], [360, 3700],
      [323, 3635], [299, 3587], [271, 3538], [246, 3490], [190, 3442], [194, 3393], [174, 3345], [198, 3296],
      [210, 3272], [226, 3248], [250, 3199], [279, 3151], [234, 3054], [206, 3006], [178, 2957], [182, 2909],
      [206, 2861], [222, 2836]],
    island3a: [[572, 2855], [620, 2945], [572, 3038], [524, 2945]],
    island3b: [[600, 3125], [655, 3290], [600, 3455], [545, 3290]],
    rightBand: [[860, 2280], [852, 2340], [856, 2473], [833, 2546], [777, 2643], [736, 2715], [760, 2788], [789, 2836], [801, 2861], [829, 2909], [841, 2957], [841, 3272], [845, 3393], [817, 3442], [788, 3490], [760, 3538], [704, 3587], [797, 3635], [825, 3684], [849, 3732], [856, 3790], [860, 3782]],
    bottomGem: [[468, 3870], [502, 3920], [468, 3970], [434, 3920]],
    /* 터널 입구 옆 바깥 흙벽 — 두 줄기 터널이 바깥으로 꺾이며 벽 쪽에 남는 흙 */
    leftDirt: [[0, 1408], [100, 1505], [100, 1747], [90, 1771], [77, 1795], [65, 1820], [65, 1941], [44, 1965], [24, 1989], [16, 2013], [4, 2037], [0, 2045]],
    rightDirt: [[860, 1408], [760, 1505], [760, 1747], [762, 1771], [766, 1795], [771, 1820], [775, 1844], [775, 1941], [795, 1965], [812, 1989], [856, 2013], [860, 2030]]
  };

  /* ───────── 코스(충돌체) 만들기 ───────── */
  function buildCourse(tune) {
    const T = Object.assign({}, TUNE, tune || {});
    const segs = [], boxes = [], mushrooms = [], spinners = [];
    const seg = (x1, y1, x2, y2, o) => {
      const s = Object.assign({ x1, y1, x2, y2, r: 14, e: 0.35, mu: 0.45, kind: 'ramp', collide: true }, o || {});
      s.minX = Math.min(x1, x2) - s.r; s.maxX = Math.max(x1, x2) + s.r;
      s.minY = Math.min(y1, y2) - s.r; s.maxY = Math.max(y1, y2) + s.r;
      segs.push(s); return s;
    };
    const polyWall = (pts, o) => {
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length];
        seg(a[0], a[1], b[0], b[1], o);
      }
    };

    /* 양옆 바깥 벽 — 출발 ~ 결승까지 */
    seg(2, 0, 2, H, { r: 2, e: 0.28, mu: 0.45, kind: 'wall' });
    seg(W - 2, 0, W - 2, H, { r: 2, e: 0.28, mu: 0.45, kind: 'wall' });

    /* ① 출발 잔디 아래 초록 지붕 쐐기(▲) — 원숭이들을 좌·우 두 터널로 확실히 가른다
       가운데 뾰족한 지붕 + 좌우 바깥 어깨 경사로 터널 입구 두 곳(113~295 · 541~723)으로 모은다 */
    seg(0, 1408, CAVE.leftDirt[1][0], Z_START, { r: 12, e: 0.06, mu: 0.4, kind: 'ramp' });
    seg(W, 1408, CAVE.rightDirt[1][0], Z_START, { r: 12, e: 0.06, mu: 0.4, kind: 'ramp' });
    [CAVE.roofL, CAVE.roofR].forEach((p) => { for (let i = 0; i < 3; i++) seg(p[i][0], p[i][1], p[i + 1][0], p[i + 1][1], { r: 12, e: 0.06, mu: 0.4, kind: 'roof' }); });

    /* ② 흙 동굴 — 터널 입구 좌우 벽 + 바깥 흙벽 + 섬·흙띠 테두리가 곧 터널 벽 */
    const TW = { r: T.tunR, e: T.tunE, mu: T.tunMu, kind: 'tunnel' };
    const lineWall = (pts) => { for (let i = 0; i < pts.length - 1; i++) seg(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], TW); };
    lineWall(CAVE.leftDirt);
    lineWall(CAVE.rightDirt);
    polyWall(CAVE.island1L, TW);
    polyWall(CAVE.island1R, TW);
    polyWall(CAVE.island2, TW);
    polyWall(CAVE.island3a, TW);
    polyWall(CAVE.island3b, TW);
    polyWall(CAVE.rightBand, TW);
    polyWall(CAVE.bottomGem, TW);

    /* ③ 빙글빙글 회전하는 뼈다귀 바 (출발 2 · 동굴 출구 3) — 실제 각속도로 돌며 너구리를 톡! 쳐 낸다 */
    T.bones.forEach(([x, y, len, w, a0]) => {
      spinners.push({ x, y, len, r: T.boneR, w, a0, ang: a0, e: T.boneE, kick: T.boneKick, kind: 'bone' });
    });

    /* ④ 출발 잔디 — 좌우 벽의 빨간 화난 원숭이 범퍼 2 + 가운데 노란 바나나 껍질 */
    T.angry.forEach(([x, y, r]) => {
      mushrooms.push({ x, y, r, e: T.angryE, kick: T.angryKick, kind: 'angry', popT: -9, popDir: 0 });
    });
    mushrooms.push({ x: T.banana[0], y: T.banana[1], r: T.banana[2], e: 0.4, kick: 0, slip: T.bananaSlip, kind: 'banana', popT: -9, popDir: 0 });

    /* ⑤ 정글 핀볼 — 큰 토템(노랑 웃는 얼굴)·돌(파란 소용돌이) 블록 2줄 (엇갈린 5 + 4) */
    T.rows.forEach((row, ri) => row.xs.forEach((x, i) => {
      const totem = !!row.totem[i];
      boxes.push({
        x, y: row.y, hx: T.blk, hy: T.blk, base: row.tilt[i], ang: row.tilt[i], amp: T.sway, spd: 0.8 + ((i + ri) % 3) * 0.22,
        phase: ri * 1.9 + i * 1.3, dir: (i % 2 ? -1 : 1), e: totem ? T.eTotem : T.eBlock, mu: T.blkMu,
        kind: totem ? 'totem' : 'block', r: Math.hypot(T.blk, T.blk) + T.blk * 0.25
      });
    }));

    /* ⑥ 통통 튀는 빨간 버섯 범퍼 — 2줄 × 2개 엇갈린 배치 + 두 줄 사이 정중앙 1개(r5) */
    T.bumps.forEach(([x, y, r]) => {
      mushrooms.push({ x, y, r, e: T.bumpE, kick: T.bumpKick, kind: 'bumper', popT: -9, popDir: 0 });
    });

    /* ⑦ 폭포 V 깔때기 절벽 경사 → 좁은 거품 폭포 수로 (잔디를 타고 미끄-얼 내려오게 마찰 크게) */
    seg(0, Z_PIN, CH_L, CONV_Y, { r: 10, e: 0.04, mu: T.funnelMu, kind: 'cliff' });
    seg(W, Z_PIN, CH_R, CONV_Y, { r: 10, e: 0.04, mu: T.funnelMu, kind: 'cliff' });
    seg(CH_L, CONV_Y, CH_L, H, { r: 8, e: 0.08, mu: 0.3, kind: 'channel' });
    seg(CH_R, CONV_Y, CH_R, H, { r: 8, e: 0.08, mu: 0.3, kind: 'channel' });

    return { segs, boxes, mushrooms, spinners, tune: T };
  }

  /* ───────── 엔진 인스턴스 ───────── */
  function createEngine(pool, opts) {
    opts = opts || {};
    const rng = opts.rng || Math.random;
    const T = Object.assign({}, TUNE, opts.tune || {});
    const course = buildCourse(opts.tune);
    const n = pool.length;

    /* 출발 줄 — 1~14명 1줄 · 15~28명 2줄 · 29~40명 3줄, 자리는 무작위로 섞어 공정하게 */
    const rows = n <= 14 ? 1 : n <= 28 ? 2 : 3;
    const perRow = Math.ceil(n / Math.max(1, rows));
    /* 인원이 적어도 좌·중·우로 넓게 벌려 선다 */
    const spacing = Math.min(240, 720 / Math.max(1, perRow - 1));
    const rowY = rows === 1 ? [1010] : rows === 2 ? [975, 1052] : [950, 1020, 1090];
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
        sprite: 'raccoon',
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
      W, H, CX, Z_START, Z_CAVE, Z_PIN, WATER_Y, CONV_Y, FINISH_Y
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
      /* 물속에서는 터널·절벽 마찰을 약하게 → 물이 부력으로 떠받쳐 천천히 흘러 내려간다 */
      const muEff = (mu || 0) * (kind === 'cliff' && ball.y > WATER_Y ? 0.05 : 1);
      const vt2 = vt * Math.exp(-muEff * CUR_DT);
      rvx += tx * (vt2 - vt); rvy += ty * (vt2 - vt);
      ball.vx = rvx + (surfVx || 0); ball.vy = rvy + (surfVy || 0);
      ball.av = ball.av * 0.7 + (vt2 / ball.r) * 0.3;

      if ((kind === 'bumper' || kind === 'angry' || kind === 'bone') && -vn > 30) {
        /* 범퍼·화난 원숭이·뼈다귀 — 바깥으로 튕겨 나가는 최소 속도를 보장해 시원하게 ‘톡/뽕!’ */
        const outN = ball.vx * nx + ball.vy * ny;      // 바깥 법선 방향 속도(양수 = 멀어지는 중)
        const kick = kind === 'bone' ? (T.boneKick || 430) : (kind === 'angry' ? (T.angryKick || 470) : (T.bumpKick || 620));
        if (outN < kick) { const add = kick - outN; ball.vx += nx * add; ball.vy += ny * add; }
      }
      if (kind === 'banana' && -vn > 20) {
        /* 바나나 껍질 — 미끄-얼 옆으로 톡! 밀려난다 */
        const dir = Math.abs(nx) > 0.25 ? Math.sign(nx) : (rng() < 0.5 ? -1 : 1);
        ball.vx += dir * 240 + (rng() * 2 - 1) * 90;
        ball.vy = Math.min(ball.vy, 260);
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

    function collideSpinners(ball) {
      const sp = course.spinners, R = ball.r, t = E.time;
      for (let i = 0; i < sp.length; i++) {
        const s = sp[i];
        const ang = s.a0 + s.w * t;
        s.ang = ang;
        const ux = Math.cos(ang), uy = Math.sin(ang);
        const dx = ball.x - s.x, dy = ball.y - s.y;
        /* 팔(캡슐) 위 가장 가까운 점 */
        let u = dx * ux + dy * uy;
        if (u > s.len) u = s.len; else if (u < -s.len) u = -s.len;
        const cx = s.x + ux * u, cy = s.y + uy * u;
        let nx = ball.x - cx, ny = ball.y - cy;
        let d = Math.hypot(nx, ny);
        const rad = R + s.r;
        if (d >= rad) continue;
        if (d < 1e-6) { nx = -uy; ny = ux; d = 1; }
        nx /= d; ny /= d;
        /* 회전하는 표면 속도 = ω × r  (r = 접촉점 − 중심) */
        const svx = -s.w * (cy - s.y), svy = s.w * (cx - s.x);
        resolve(ball, nx, ny, rad - d, s.e, 0.1, 'bone', cx, cy, svx, svy);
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
        resolve(ball, nx, ny, rad - d, m.e, 0.05, m.kind, m.x + nx * m.r, m.y + ny * m.r, 0, 0);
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
      /* 오래 걸리는 학생에게는 살짝 더 무거운 중력 — 절반 이상 결승하면 뒤처진 학생도 쏙쏙 내려와 35초 안에 전원 결승 */
      let extraG = t > 17 ? Math.min(2.2, (t - 17) * 0.10) : 0;
      if (E.n > 3 && E.finishCount >= Math.ceil(E.n * 0.5)) extraG = Math.max(extraG, 0.65);
      if (E.n > 3 && E.finishCount >= E.n - 2 && E.finishCount < E.n) extraG = Math.max(extraG, 1.1);
      const bs = E.balls;
      /* 선두 그룹 간격(1등~5등) — 탄성 계산용. y 가 클수록 앞선다(아래로 내려갈수록 선두). 5명 이상 달리는 중에만 */
      let rbLeader = null, rbGap = 0;
      if (E.n >= 5 && T.rbGap != null) {
        const top = [];   // 내림차순 상위 5명의 y (top[0] = 1등)
        for (let i = 0; i < bs.length; i++) {
          const b = bs[i]; if (b.finished || b.done) continue;
          const y = b.y;
          if (top.length < 5) { top.push(y); top.sort((a, b2) => b2 - a); }
          else if (y > top[4]) { top[4] = y; top.sort((a, b2) => b2 - a); }
        }
        if (top.length === 5) {
          rbGap = top[0] - top[4];
          if (rbGap > T.rbGap) {
            for (let i = 0; i < bs.length; i++) {
              const b = bs[i]; if (!b.finished && !b.done && b.y >= top[0] - 0.5) { rbLeader = b; break; }
            }
          }
        }
      }
      for (let i = 0; i < bs.length; i++) {
        const ball = bs[i]; if (ball.done) continue;
        const wet = ball.y > WATER_Y;
        /* 물속에서는 부력으로 중력이 거의 사라지고, 입수 충격도 물이 흡수해 영상처럼 보글보글 천천히 가라앉는다 */
        ball.vy += GRAV * (1 + extraG) * dt * (wet ? T.waterG : 1);
        if (wet) {
          if (!ball.inWater) {
            ball.inWater = true; ball.vy = Math.min(ball.vy, T.waterCap);
            if (ball.vy < 190) ball.vy = 190;                 /* v1.5.0: 물에 빠지는 순간부터 물살을 타고 경쾌하게 */
            if (!ball.splashed) { ball.splashed = true; E.events.push({ type: 'splash', x: ball.x, y: WATER_Y, ball }); }
          }
          /* v1.5.0: 아래로 흐르는 물살(waterFlow)을 더해 기존보다 확실히 빠르게 후루룩 내려간다 */
          ball.vy += (T.waterFlow || 0) * dt;
          ball.vy *= Math.exp(-(T.waterDrag || 1.78) * dt);
          ball.vx *= Math.exp(-(T.waterLateral || 1.0) * dt);
          /* 물살이 수로 가운데로 부드럽게 모아 준다 */
          ball.vx += (CX - ball.x) * 2.0 * dt;
        }
        /* 흙 동굴 터널 안 — 갓 파낸 흙벽에 몸이 스치며 천천히 미끄러져 내려온다(영상 속도감) */
        if (!wet && ball.y > Z_START && ball.y < Z_CAVE) ball.vy *= Math.exp(-(T.caveDrag || 0) * dt);
        /* 약한 간격 탄성 — 1등만 살짝 끌어당겨 혼자 멀리 도망가지 못하게 (폭포 깔때기 전까지) */
        if (ball === rbLeader && !wet && ball.y < Z_PIN) {
          const ex = rbGap - T.rbGap;
          const f = Math.exp(-Math.min(T.rbMax, ex * T.rbK) * dt);
          ball.vx *= f; ball.vy *= f;
          ball.vy -= Math.min(T.rbPullMax, ex * T.rbPull) * dt;
          const cap = VMAX - (VMAX - T.rbCapMin) * Math.min(1, ex / T.rbCapSpan);
          if (ball.vy > cap) ball.vy = cap;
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
        collideSpinners(ball);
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
            /* 끼임 탈출 — 터널 모서리·블록 사이에 낀 너구리를 위로 톡! 튕겨 옆으로 굴려 보낸다 */
            ball.vy = -(T.nudgePop + ball.nudges * 55) + (rng() * 2 - 1) * 50;
            ball.vx += (rng() * 2 - 1) * T.nudgeVx + (CX - ball.x) * T.nudgePull * (ball.nudges >= 1 ? 1 : 0.4);
            if (ball.nudges >= 2 || t > 20) ball.vx += (CX - ball.x) * 0.6;
          }
          if (t > 24 && ball.y < Z_PIN) { ball.vx += (CX - ball.x) * 1.4 * dt; ball.vy += 520 * dt; }
          if (t > 31) {
            /* 최후 안전장치 — 그래도 남았다면 폭포 수로로 내려보내 35초 안에 반드시 결승 */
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
      maxT = maxT || 36;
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
    W, H, CX, R: R0, Z_START, Z_CAVE, Z_PIN, WATER_Y, CONV_Y, CH_L, CH_R, FINISH_Y, VIEW_H, SUB, GRAV, PALETTE, TUNE, CAVE,
    buildCourse, createEngine, seeded
  };
})();
