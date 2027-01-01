/* ═══ ⑤ 발표 뽑기 v1.1.0 r1 — 🙋 개인 뽑기 · 👥 모둠 뽑기(룰렛) · 🔢 모둠 순서(정면 달리기 + 스크롤 카메라) ═══
   · 달리기: 100m 월드 + 스크롤 카메라 — 선두권을 따라가며 10m마다 거리 표식·점선·양옆 잔디/연석·깃발/콘/타이어가 위로 쏙쏙 흐름
   · 레인: 위 → 아래 세로 평행(2~8) · 정면 스프라이트(assets/racers_front) · 머리 위 풍선 번호
   · 막판 85~100m: 카메라가 결승선 뷰에서 멈추고(결승선 82% 높이) 체커기 결승선을 하나씩 밟고 통과
   · 완주: 나무 그루터기 ‘순위’ 시상대 중앙 블러 팝업 + 빵빠레 + 색종이
   · 모둠 뽑기·개인 룰렛: 파스텔 쇼룸 룰렛 + 전구 림 + 리본 포인터 + GO! 버튼                    */
(function () {
  const CT = window.CT;
  const $ = CT.$;

  /* ── 100m 월드 · 스크롤 카메라 상수 ── */
  const RACE_M = 100;          // 트랙 전체 = 100m (10m 간격 거리 표식 10개)
  const CAM_WIN = 27;          // 화면(레인 높이)에 담기는 월드 길이(m) — 작을수록 스크롤이 빠름
  const CAM_PACK_Y = 0.52;     // 카메라 기준점이 화면에서 놓이는 높이 비율
  const CAM_LEAD_W = 0.56;     // 기준점 = 선두 0.56 + 꼴찌 0.44 → 선두권을 따라가며 뒤 선수도 화면 안에
  const CAM_RATE = 14;         // 카메라 추적 스무딩(1/s)
  const FIN_Y = 0.82;          // 결승선이 멈춰 서는 화면 높이 비율
  const WORLD_DMIN = -14;      // 월드 시작(출발선 뒤 대기 구간)
  const WORLD_DMAX = 108;      // 월드 끝(결승선 지나 완주 구간)
  const DASH_EVERY = 5;        // 거리 점선 간격(m)

  /* 룰렛 파스텔 팔레트 — 채도 낮고 따뜻하게 조화되는 8색 (버터·피치·세이지·스카이·라벤더·웜옐로·더스티로즈·민트) */
  const WHEEL_COLORS = ['#F6D9A8', '#F3B7A6', '#C3DEC6', '#B9D6EA', '#D6C7E8', '#F3E3A6', '#EFC7D3', '#B9DDD8'];
  const STUDENT_COLORS = ['#F6D9A8', '#B9D6EA', '#F3B7A6', '#C3DEC6', '#D6C7E8', '#F3E3A6', '#EFC7D3', '#B9DDD8'];
  const CONFETTI_COLORS = ['#F5A623', '#E05545', '#3FA65B', '#3D8BDB', '#E87BA4', '#FFD84D', '#8B5CD6', '#FFF6DC'];

  /* 나무 그루터기 시상대 배경 — 하늘·구름·초록 언덕·가을 나무·모래 운동장 (SVG) */
  const POD_BG = `<svg class="pod-bg" viewBox="0 0 900 520" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs>
      <linearGradient id="podSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9EDBFF"/><stop offset="0.55" stop-color="#DDF4FF"/><stop offset="1" stop-color="#EAFBFF"/></linearGradient>
      <linearGradient id="podGround" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FBE6AC"/><stop offset="1" stop-color="#EEC574"/></linearGradient>
      <linearGradient id="podHill1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#A8DE7F"/><stop offset="1" stop-color="#7BC65F"/></linearGradient>
      <linearGradient id="podHill2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#79C765"/><stop offset="1" stop-color="#57AE4F"/></linearGradient>
      <radialGradient id="podSun" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#FFF8D2"/><stop offset="0.65" stop-color="#FFF3B0" stop-opacity="0.9"/><stop offset="1" stop-color="#FFF3B0" stop-opacity="0"/></radialGradient>
    </defs>
    <rect width="900" height="520" fill="url(#podSky)"/>
    <circle cx="130" cy="92" r="78" fill="url(#podSun)"/>
    <g fill="#FFFFFF" opacity="0.92">
      <g transform="translate(250 78)"><ellipse rx="58" ry="22"/><ellipse cx="-34" cy="8" rx="34" ry="16"/><ellipse cx="36" cy="10" rx="38" ry="17"/><ellipse cx="4" cy="-14" rx="34" ry="20"/></g>
      <g transform="translate(700 62)"><ellipse rx="52" ry="20"/><ellipse cx="-30" cy="8" rx="30" ry="14"/><ellipse cx="32" cy="9" rx="34" ry="15"/><ellipse cx="2" cy="-12" rx="30" ry="17"/></g>
      <g transform="translate(560 128) scale(.72)" opacity=".8"><ellipse rx="52" ry="20"/><ellipse cx="-30" cy="8" rx="30" ry="14"/><ellipse cx="32" cy="9" rx="34" ry="15"/></g>
    </g>
    <path d="M0 248 Q110 176 230 232 T470 226 T710 232 T900 204 L900 520 L0 520 Z" fill="#B7E68F"/>
    <path d="M0 292 Q150 214 310 272 T620 262 T900 250 L900 520 L0 520 Z" fill="url(#podHill1)"/>
    <path d="M0 336 Q190 272 380 318 T720 300 T900 318 L900 520 L0 520 Z" fill="url(#podHill2)"/>
    <path d="M0 368 Q220 314 450 350 T900 356 L900 520 L0 520 Z" fill="url(#podGround)"/>
    <g>
      <rect x="44" y="300" width="14" height="52" rx="6" fill="#9A6A43"/>
      <circle cx="51" cy="276" r="40" fill="#4FA455"/><circle cx="24" cy="292" r="28" fill="#62B765"/><circle cx="80" cy="292" r="28" fill="#5EB061"/>
      <rect x="806" y="262" width="14" height="76" rx="6" fill="#9A6A43"/>
      <circle cx="812" cy="238" r="44" fill="#F29B4B"/><circle cx="778" cy="260" r="30" fill="#F7B760"/><circle cx="846" cy="258" r="30" fill="#EC8447"/>
      <rect x="866" y="308" width="10" height="46" rx="5" fill="#9A6A43"/>
      <circle cx="871" cy="292" r="30" fill="#8FD06C"/><circle cx="852" cy="306" r="20" fill="#A5DD7C"/>
    </g>
    <g fill="#FFF7DA" opacity="0.9">
      <circle cx="140" cy="430" r="3.2"/><circle cx="214" cy="470" r="2.6"/><circle cx="320" cy="436" r="3"/><circle cx="470" cy="478" r="2.8"/><circle cx="610" cy="438" r="3"/><circle cx="742" cy="462" r="2.6"/><circle cx="250" cy="402" r="2.2"/><circle cx="560" cy="410" r="2.2"/>
    </g>
    <g fill="#F7A8B8" opacity="0.85">
      <circle cx="180" cy="392" r="3"/><circle cx="388" cy="398" r="2.6"/><circle cx="660" cy="392" r="3"/><circle cx="790" cy="400" r="2.6"/>
    </g>
    <g fill="#8CCB66" opacity=".95">
      <circle cx="10" cy="498" r="34"/><circle cx="52" cy="514" r="28"/><circle cx="884" cy="504" r="36"/><circle cx="830" cy="522" r="30"/>
    </g>
  </svg>`;

  const S = {
    mode: 'order', theme: 'race', status: 'idle', // idle | countdown | running | spinning | done
    exclude: false, picked: [],
    personTheme: 'race', orderTheme: 'race',
    groups: null, racers: [], candidates: null, order: [], winner: null,
    token: 0, raf: 0, geo: null, liveKey: '', confettiRun: 0,
    parts: [], fxCtx: null, leaderIdx: -1, camD: 0, ppm: 1, boostLvl: 0, finView: false, raceT: 0,
    wheel: { items: [], rotation: 0 }
  };
  let els = {};

  /* ───────── 저장된 설정 ───────── */
  const prefs = CT.store.get('ct_pick_prefs_v1', null) || {};
  if (['race', 'car', 'wheel'].includes(prefs.personTheme)) S.personTheme = prefs.personTheme;
  else if (prefs.mode === 'person' && ['race', 'car', 'wheel'].includes(prefs.theme)) S.personTheme = prefs.theme;
  S.orderTheme = prefs.orderTheme === 'car' ? 'car' : 'race';
  let pm = prefs.mode;
  if (pm === 'group' || pm === 'order') pm = 'order';       // v1.0.1의 ‘group’ → 모둠 순서로 이어 감
  if (!['person', 'draw', 'order'].includes(pm)) pm = 'order';
  S.mode = pm;
  if (pm === 'draw') S.theme = 'wheel';
  else if (pm === 'order') S.theme = S.orderTheme;
  else S.theme = S.personTheme;
  S.exclude = !!CT.store.get('ct_pick_exclude_v1', false);
  S.picked = (CT.store.get('ct_picked_v1', []) || []).filter((i) => Number.isInteger(i));

  function savePrefs() {
    CT.store.set('ct_pick_prefs_v1', { mode: S.mode, theme: S.theme, personTheme: S.personTheme, orderTheme: S.orderTheme });
    CT.store.set('ct_pick_exclude_v1', S.exclude);
    CT.store.set('ct_picked_v1', S.picked);
  }
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const students = () => CT.getStudents();
  const isRaceTheme = (t) => t === 'race' || t === 'car';
  const themeKind = () => (S.theme === 'car' ? 'car' : 'animal');
  const charOf = (id) => CT.sprites.byId[id] || CT.sprites.animals[0];
  function pickChars(kind, n) {
    const list = CT.shuffle((kind === 'car' ? CT.sprites.cars : CT.sprites.animals).slice());
    return list.slice(0, n).map((c) => c.id);
  }

  /* ───────── 공용 UI ───────── */
  function badgeText() {
    if (S.mode === 'person') {
      return S.theme === 'wheel' ? `🎡 개인 룰렛 · ${students().length}명` : `🙋 개인 뽑기 · ${students().length}명`;
    }
    const n = CT.getGroups().count;
    if (S.mode === 'draw') return `🎡 모둠 뽑기 · ${n}개 모둠`;
    if (S.theme === 'car') return `🏎️ 모둠 순서 · ${n}개 모둠 · 레이싱`;
    return `🐾 모둠 순서 · ${n}개 모둠 · 동물 달리기`;
  }
  function goLabel() {
    if (S.theme === 'wheel') return S.status === 'spinning' ? '🎡 돌리는 중…' : '🎡 돌리기';
    return S.status === 'running' || S.status === 'countdown' ? '🏁 달리는 중…' : '🏁 출발!';
  }
  function updateButtons() {
    els.go.textContent = goLabel();
    els.go.disabled = S.status !== 'idle';
    els.again.disabled = S.status !== 'done';
    if (els.wheelHub) els.wheelHub.disabled = S.status !== 'idle' || S.theme !== 'wheel';
    syncGroupPick();
  }
  function syncTopButtons() {
    els.modes.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.pmode === S.mode));
    const draw = S.mode === 'draw';
    const order = S.mode === 'order';
    if (els.themes) els.themes.hidden = draw;
    if (els.themeTag) els.themeTag.hidden = !draw;
    els.themes.querySelectorAll('button').forEach((b) => {
      b.hidden = order && b.dataset.ptheme === 'wheel';
      b.classList.toggle('on', b.dataset.ptheme === S.theme);
    });
  }
  function syncExcludeBtn() {
    [els.exclude, els.excludeW].forEach((b) => {
      if (!b) return;
      b.hidden = S.mode !== 'person';
      b.classList.toggle('on', S.exclude);
      b.innerHTML = `이미 뽑힌 학생 제외 <b>${S.exclude ? 'ON' : 'OFF'}</b>`;
    });
  }
  function syncGroupPick() {
    if (!els.groupPick) return;
    const show = S.mode === 'order' && isRaceTheme(S.theme);
    els.groupPick.hidden = !show;
    if (!show) return;
    const n = CT.getGroups().count;
    els.groupPick.querySelectorAll('[data-gc]').forEach((b) => {
      const on = Number(b.dataset.gc) === n;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.disabled = S.status !== 'idle';
    });
    els.groupPick.classList.toggle('is-off', S.status !== 'idle');
  }
  function setSay(txt) { els.say.textContent = txt; }
  function setRanks(html) { els.ranks.innerHTML = html; }
  function rankChip(rank, label, cls) { return `<span class="rk-chip ${cls || ''}"><b>${rank}위</b>${CT.esc(label)}</span>`; }
  function nameOf(i, stus) { return CT.studentLabel(i, stus[i]); }

  function renderPickedUI() {
    if (S.mode !== 'person') return;
    const stus = students();
    if (S.theme === 'wheel') {
      const names = S.picked.filter((i) => i < stus.length).map((i) => `${i + 1} ${nameOf(i, stus)}`);
      els.wheelPicked.innerHTML = S.exclude && names.length
        ? `<span class="rk-empty">뽑힌 학생 ${names.length}명:</span>` + names.map((n) => `<span class="rk-chip">${CT.esc(n)}</span>`).join('') +
          ` <button class="rk-chip" data-reset-picked style="border-color:#F3C0B8;color:#C24A3C">↺ 지명 초기화</button>`
        : '';
    } else if (S.status === 'idle') {
      renderIdleRanks();
    }
  }
  function renderIdleRanks() {
    if (S.mode !== 'person' || !isRaceTheme(S.theme)) return;
    const stus = students();
    const cand = S.candidates || [];
    if (!cand.length) { setRanks(''); return; }
    const chips = cand.map((i) => `<span class="rk-chip">${i + 1} ${CT.esc(nameOf(i, stus))}</span>`).join('');
    let html = `<span class="rk-empty">이번 경기 ${cand.length}명:</span>${chips}`;
    if (S.exclude) {
      const pickedNames = S.picked.filter((i) => i < stus.length).map((i) => `${i + 1} ${nameOf(i, stus)}`);
      if (pickedNames.length) {
        const shown = pickedNames.slice(0, 6);
        html += ` <span class="rk-chip done-chip">뽑힘 ${pickedNames.length}명</span>` +
          shown.map((n) => `<span class="rk-chip">${CT.esc(n)}</span>`).join('') +
          (pickedNames.length > shown.length ? `<span class="rk-empty">외 ${pickedNames.length - shown.length}명</span>` : '') +
          ` <button class="rk-chip" data-reset-picked style="border-color:#F3C0B8;color:#C24A3C">↺ 지명 초기화</button>`;
      } else {
        html += ` <span class="rk-empty">· 아직 뽑힌 학생 없음</span>`;
      }
    }
    setRanks(html);
  }
  function resetPicked() {
    S.picked = []; savePrefs();
    CT.toast('지명한 학생을 모두 되돌렸어요');
    if (S.theme === 'wheel' && S.mode === 'person') {
      if (S.status === 'idle') { buildWheelItems(); applyWheelIdleView(); }
      renderPickedUI();
    } else if (S.mode === 'person' && isRaceTheme(S.theme)) {
      if (S.status === 'idle') resetToIdle(); else renderPickedUI();
    }
  }

  /* ═════════ 달리기 (정면 · 위→아래 세로 레인) ═════════ */
  function buildRacers() {
    S.groups = CT.getGroups();
    const kind = themeKind();
    const base = { p: 0, prevP: 0, T: 0, profile: null, finished: false, finishPos: 0, el: null, lastDust: 0, sprH: 0, sprW: 0, cx: 0, feetY: 0, d: 0, coast: 0, coastMax: 0 };
    if (S.mode === 'person') {
      const stus = students(); const n = stus.length;
      let pool = [];
      for (let i = 0; i < n; i++) if (!(S.exclude && S.picked.includes(i))) pool.push(i);
      if (!pool.length) {
        S.picked = []; savePrefs(); pool = [...Array(n).keys()];
        CT.toast('모두 뽑았어요! 지명 목록을 새로 시작할게요');
      }
      let cand;
      if (pool.length > 8) cand = CT.shuffle(pool).slice(0, 6).sort((a, b) => a - b); // 많으면 후보 6명이 달려요
      else cand = pool.slice().sort((a, b) => a - b);
      S.candidates = cand;
      const chars = pickChars(kind, cand.length);
      S.racers = cand.map((sIdx, i) => {
        const ch = charOf(chars[i]);
        const label = nameOf(sIdx, stus);
        const num = sIdx + 1;
        return Object.assign({}, base, { gIdx: i, sIdx, num, label, name: label, tag: `${num} ${label}`, charId: ch.id, chName: ch.name, tc: ch.tc, tt: ch.tt });
      });
    } else {
      S.candidates = null;
      const count = S.groups.count;
      const chars = pickChars(kind, count);
      S.racers = [];
      for (let i = 0; i < count; i++) {
        const grp = S.groups.list[i]; const ch = charOf(chars[i]);
        S.racers.push(Object.assign({}, base, { gIdx: i, num: i + 1, name: grp.name, tag: grp.name, charId: ch.id, chName: ch.name, tc: ch.tc, tt: ch.tt }));
      }
    }
  }

  function renderLanes() {
    if (!els.runners) return;
    els.runners.innerHTML = S.racers.map((r, i) => {
      const ch = charOf(r.charId);
      const tagTxt = S.mode === 'person' ? r.label : r.tag;
      return `<div class="runner" data-g="${i}" style="--tc:${ch.tc};--tt:${ch.tt};--anim:.2s;z-index:${2 + i}">
        <div class="runner-inner">
          <div class="runner-tag" style="--tc:${ch.tc}">
            <span class="rt-crown">👑</span>
            <span class="rt-balloon">${r.num}</span>
            <span class="rt-txt">${CT.esc(tagTxt)}</span>
          </div>
          <div class="runner-shadow"></div>
          <div class="runner-bounce">
            <div class="runner-lean">
              <div class="speedlines"><i></i><i></i><i></i></div>
              <div class="boost-fx"><i></i><i></i><i></i></div>
              <div class="sprite"><img src="${ch.img}" alt="${CT.esc(ch.name)}" draggable="false"></div>
            </div>
          </div>
          <div class="stumble-tag">주춤!</div>
        </div>
      </div>`;
    }).join('');
    S.racers.forEach((r, i) => { r.el = els.runners.querySelector(`.runner[data-g="${i}"]`); });
  }

  function positionFrame() {
    if (!els.raceArena || !els.arenaTop) return;
    const ar = els.raceArena.getBoundingClientRect();
    const tb = els.arenaTop.getBoundingClientRect();
    let y = Math.max(0, tb.bottom - ar.top - els.raceArena.clientTop) + 6;
    const gpShow = S.mode === 'order' && isRaceTheme(S.theme);
    if (els.groupPick) {
      els.groupPick.hidden = !gpShow;
      if (gpShow) { els.groupPick.style.top = Math.round(y) + 'px'; y += els.groupPick.offsetHeight + 6; }
    }
    els.track.style.top = Math.round(y) + 'px';
  }

  /* ───────── 100m 월드(배경 트랙) + 거리 표식 + 스크롤 카메라 ───────── */
  function worldHtml(g) {
    const { ppm, dMin } = g;
    const y = (d) => ((d - dMin) * ppm).toFixed(1);
    let h = `<div class="pk-wverge l"></div><div class="pk-wverge r"></div>`;
    /* 5m마다 가로 점선(10m마다 굵게) — 카메라와 함께 위로 흘러간다 */
    for (let d = DASH_EVERY; d < RACE_M; d += DASH_EVERY) {
      h += `<div class="pk-wline${d % 10 === 0 ? ' major' : ''}" style="top:${y(d)}px"></div>`;
    }
    /* 출발선 */
    h += `<div class="pk-wsline" style="top:${y(0)}px"></div>`;
    /* 체커기 결승선 + 양옆 체커 깃발 */
    const fh = Math.round(CT.clamp(ppm * 0.72, 14, 24));
    const finTop = ((RACE_M - dMin) * ppm - fh / 2).toFixed(1);
    h += `<div class="pk-wfflag l" style="top:${finTop}px"></div><div class="pk-wfflag r" style="top:${finTop}px"></div>`;
    h += `<div class="pk-wfinish" style="top:${finTop}px;height:${fh}px;--fch:${(fh / 2).toFixed(1)}px"></div>`;
    /* 양옆 연석·잔디 위 응원 깃발·콘·타이어·풀숲 (전부 스크롤되는 장식) */
    const cols = ['#F26D5B', '#F6B23E', '#4F95E8', '#5FB86A', '#E87BA4', '#8B5CD6'];
    for (let i = 0, d = 4; d <= 96; d += 13, i++) {
      h += `<i class="pk-wdeco flag ${i % 2 ? 'r' : 'l'}" style="top:${y(d)}px;--c:${cols[i % cols.length]}"></i>`;
    }
    for (let i = 0, d = 11; d <= 95; d += 16, i++) {
      h += `<i class="pk-wdeco cone ${i % 2 ? 'l' : 'r'}" style="top:${y(d)}px"></i>`;
    }
    if (S.theme === 'car') {
      for (let i = 0, d = 9; d <= 96; d += 15, i++) {
        h += `<i class="pk-wdeco tire ${i % 2 ? 'r' : 'l'}" style="top:${y(d)}px"></i>`;
      }
      h += `<i class="pk-wdeco tire l" style="top:${y(-7)}px"></i><i class="pk-wdeco cone r" style="top:${y(-4)}px"></i>`;
    } else {
      for (let i = 0, d = 2; d <= 98; d += 8, i++) {
        h += `<i class="pk-wdeco tuft ${i % 2 ? 'r' : 'l'}" style="top:${y(d + (i % 3) * 1.2)}px"></i>`;
        if (i % 3 === 1) h += `<i class="pk-wdeco flower ${i % 2 ? 'l' : 'r'}" style="top:${y(d + 4)}px;--fc:${cols[(i * 2) % cols.length]}"></i>`;
      }
      h += `<i class="pk-wdeco flag l" style="top:${y(-6)}px;--c:#5FB86A"></i><i class="pk-wdeco tuft r" style="top:${y(-8)}px"></i>`;
    }
    return h;
  }

  function rulerHtml(g) {
    const y = (d) => ((d - g.dMin) * g.ppm).toFixed(1);
    let r = '';
    for (let d = 0; d <= RACE_M; d += DASH_EVERY) r += `<i class="pk-rtick${d % 10 === 0 ? ' major' : ''}" style="top:${y(d)}px"></i>`;
    r += `<div class="pk-rstart" style="top:${y(0)}px">출발</div>`;
    for (let d = 10; d < RACE_M; d += 10) r += `<div class="pk-rmark" style="top:${y(d)}px">${d}m</div>`;
    r += `<div class="pk-rmark fin" style="top:${y(RACE_M)}px">100m</div>`;
    return r;
  }

  function buildWorld() {
    const g = S.geo; if (!g || !els.world || !els.rulerWorld) return;
    const h = ((g.dMax - g.dMin) * g.ppm).toFixed(1) + 'px';
    els.world.style.height = h; els.world.innerHTML = worldHtml(g);
    els.rulerWorld.style.height = h; els.rulerWorld.innerHTML = rulerHtml(g);
  }

  /* 월드 거리(m) → 레인 화면 y(px) */
  function screenY(d) { return (d - S.camD) * S.geo.ppm; }
  function syncWorld() {
    const g = S.geo; if (!g || !els.world) return;
    const ty = (-(S.camD - g.dMin) * g.ppm).toFixed(2) + 'px';
    els.world.style.transform = `translate3d(0, ${ty}, 0)`;
    els.rulerWorld.style.transform = `translate3d(0, ${ty}, 0)`;
  }
  function placeRunner(r, feetY) {
    r.feetY = feetY;
    if (!r.el) return;
    r.el.style.transform = `translate3d(${r.cx.toFixed(1)}px, ${feetY.toFixed(1)}px, 0)`;
  }

  function layoutRace() {
    if (!isRaceTheme(S.theme)) return;
    positionFrame();
    const tw = els.track.clientWidth, th = els.track.clientHeight;
    if (tw < 40 || th < 40) return;
    const n = S.racers.length;
    if (!n) { els.world.innerHTML = ''; els.rulerWorld.innerHTML = ''; return; }
    const rulerW = CT.clamp(Math.round(tw * 0.062), 34, 46);
    const vergeW = CT.clamp(Math.round(tw * 0.034), 10, 40);
    const lanesW = tw - rulerW, lanesH = th;
    els.track.classList.toggle('car', S.theme === 'car');
    els.track.style.setProperty('--rw', rulerW + 'px');
    els.lanes.style.setProperty('--vw', vergeW + 'px');
    const innerW = Math.max(60, lanesW - vergeW * 2);
    const laneW = innerW / n;
    els.lanes.style.setProperty('--lw', laneW.toFixed(2) + 'px');
    const fs = CT.clamp(laneW * 0.15, 8.5, 13.5);
    els.runners.style.setProperty('--tag-fs', fs.toFixed(1) + 'px');
    els.runners.style.setProperty('--tag-max', Math.max(20, laneW - 6).toFixed(1) + 'px');
    els.runners.classList.toggle('tight', laneW < 58);
    els.runners.classList.toggle('grp', S.mode !== 'person');
    const maxH = Math.min(lanesH * 0.21, 160);
    let maxSprH = 0;
    S.racers.forEach((r) => {
      const ch = charOf(r.charId);
      const fromLane = (laneW * 0.76) / ch.ar;
      r.sprH = Math.max(18, Math.min(fromLane, maxH));
      r.sprW = r.sprH * ch.ar;
      maxSprH = Math.max(maxSprH, r.sprH);
    });
    const tagH = fs * 1.95 + 8;
    const startY = Math.max(maxSprH + tagH + 16, lanesH * 0.32);
    const ppm = lanesH / CAM_WIN;                      // 1m = 몇 px
    const camD0 = -(startY / ppm);                     // 출발선(0m)이 startY에 오는 카메라 위치
    const camFin = RACE_M - (lanesH * FIN_Y) / ppm;    // 결승선(100m)이 82% 높이에 오는 카메라 위치
    const vb = Math.max(8, Math.round(ppm * 1.6));     // 연석/잔디 블록 높이(px)
    els.lanes.style.setProperty('--vb', vb + 'px');
    S.geo = {
      w: lanesW, h: lanesH, innerW, laneW, vergeW, rulerW, startY, ppm, win: CAM_WIN, dMin: WORLD_DMIN, dMax: WORLD_DMAX,
      camD0, camFin, finY: lanesH * FIN_Y, finishM: RACE_M, tr: { env: S.theme === 'car' ? 'asphalt' : 'clay', kind: themeKind() }
    };
    S.ppm = ppm;
    if (S.status === 'running') S.camD = CT.clamp(S.camD, camD0, camFin);
    else S.camD = S.status === 'done' ? camFin : camD0;
    if (S.status !== 'running') { S.finView = false; S.boostLvl = 0; els.track.classList.remove('fin-view'); if (els.speedFx) els.speedFx.style.opacity = '0'; }
    buildWorld();
    S.racers.forEach((r, i) => {
      r.cx = vergeW + laneW * (i + 0.5);
      if (r.el) {
        r.el.style.setProperty('--spr-h', r.sprH.toFixed(1) + 'px');
        r.el.style.setProperty('--w', r.sprW.toFixed(1) + 'px');
      }
    });
    syncWorld();
    S.racers.forEach((r) => placeRunner(r, screenY(r.d)));
    const cv = els.raceFx; const dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.max(1, Math.round(lanesW * dpr)); cv.height = Math.max(1, Math.round(lanesH * dpr));
    S.fxCtx = cv.getContext('2d'); S.fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function renderRaceIdleUI() {
    if (!isRaceTheme(S.theme)) return;
    if (S.mode === 'person') {
      const cand = S.candidates || [];
      const total = students().length;
      els.liveTxt.textContent = '누가 뽑힐까요?';
      if (cand.length && cand.length < total) setSay(`📣 출발! 을 누르면 후보 ${cand.length}명이 달려요. 1등이 오늘의 발표자!`);
      else if (cand.length) setSay(`📣 출발! 을 누르면 학생 ${cand.length}명이 모두 달려요. 1등이 오늘의 발표자!`);
      else setSay('📣 출발! 을 누르면 레이스가 시작돼요!');
      renderIdleRanks();
    } else {
      els.liveTxt.textContent = '출발을 기다리는 중!';
      setSay('📣 모둠 수를 고르고 🏁 출발! 을 눌러요!');
      setRanks(`<span class="rk-empty">${S.racers.length}개 모둠이 출발선에 섰어요 · 풍선 번호 = 모둠 번호</span>`);
    }
  }

  function applyThemeView() {
    const race = isRaceTheme(S.theme);
    els.raceArena.hidden = !race;
    els.wheelArena.hidden = race;
    if (race) {
      els.arenaBadge.textContent = badgeText();
      els.live.hidden = false;
      els.exclude.hidden = S.mode !== 'person';
      els.raceArena.classList.toggle('car', S.theme === 'car');
      syncGroupPick();
      buildRacers(); renderLanes();
      layoutRace();
      renderRaceIdleUI();
    } else {
      els.wheelBadge.textContent = badgeText();
      els.excludeW.hidden = S.mode !== 'person';
      buildWheelItems();
      applyWheelIdleView();
      setSay(S.mode === 'person' ? '📣 룰렛을 돌려 오늘의 발표자를 뽑아요!' : '📣 룰렛을 돌려 오늘의 발표 모둠을 뽑아요!');
      setRanks(S.mode === 'person' ? '' : '<span class="rk-empty">룰렛을 돌리면 1개 모둠이 뽑혀요</span>');
    }
    syncExcludeBtn(); syncGroupPick(); updateButtons();
  }

  /* ───────── 카운트다운 & 레이스 ───────── */
  function showCount(txt, go) {
    els.countdown.hidden = false;
    els.countdown.innerHTML = '';
    const sp = document.createElement('span');
    if (go) sp.className = 'go';
    sp.textContent = txt;
    els.countdown.appendChild(sp);
  }
  function hideCount() { els.countdown.hidden = true; els.countdown.innerHTML = ''; }

  function buildProfile(T) {
    const shapeR = Math.random();
    let shapeF;
    if (shapeR < 0.24) shapeF = (tau) => 1.10 - 0.17 * Math.min(1, tau / 0.75);
    else if (shapeR < 0.50) shapeF = (tau) => 0.90 + 0.20 * Math.pow(tau, 1.15);
    else if (shapeR < 0.72) shapeF = (tau) => 1 + 0.08 * Math.sin(tau * Math.PI);
    else shapeF = () => 1;
    const events = [];
    const nBoost = CT.randInt(1, 2);
    for (let i = 0; i < nBoost; i++) {
      const a = CT.rand(0.05 * T, 0.60 * T);
      events.push({ a, b: a + CT.rand(0.40, 0.72), amp: CT.rand(0.16, 0.42), kind: 'boost' });
    }
    const nStumble = Math.random() < 0.72 ? CT.randInt(1, 2) : 0;
    for (let i = 0; i < nStumble; i++) {
      const a = CT.rand(0.10 * T, 0.70 * T);
      events.push({ a, b: a + CT.rand(0.35, 0.62), amp: CT.rand(0.12, 0.32), kind: 'stumble' });
    }
    const sprAmp = CT.rand(0.08, 0.30), sprStart = CT.rand(0.62, 0.80);
    const dash = CT.rand(0.86, 1.20);
    const w = (t) => {
      const tau = t / T;
      let v = shapeF(tau);
      if (t < 0.55) v += (dash - 1) * 0.7;
      for (const e of events) if (t >= e.a && t <= e.b) v += (e.kind === 'boost' ? e.amp : -e.amp);
      if (tau > sprStart) v += sprAmp * ((tau - sprStart) / (1 - sprStart));
      return Math.max(0.1, v);
    };
    const STEPS = 120; const cum = [0];
    for (let i = 1; i <= STEPS; i++) cum.push(cum[i - 1] + w((i - 0.5) * T / STEPS));
    const total = cum[STEPS];
    return {
      T,
      pAt(t) {
        if (t <= 0) return 0; if (t >= T) return 1;
        const x = t / T * STEPS, i = Math.floor(x), f = x - i;
        return (cum[i] + (cum[i + 1] - cum[i]) * f) / total;
      },
      stateAt(t) {
        let boost = false, stumble = false;
        for (const e of events) if (t >= e.a && t <= e.b) { if (e.kind === 'boost') boost = true; else stumble = true; }
        const tau = t / T; let v = shapeF(tau);
        if (t < 0.55) v += (dash - 1) * 0.7;
        if (tau > sprStart) v += sprAmp * ((tau - sprStart) / (1 - sprStart));
        if (stumble) v *= 0.5; else if (boost) v *= 1.4;
        return { boost, stumble, factor: Math.max(0.15, v) };
      }
    };
  }
  function makeProfiles(n) {
    /* 100m 결승: 1위 ~6.1–6.4초, 차이는 0.06–0.13초씩 — 8명도 0.5초 안팎 간격으로 잇달아 결승선을 밟는다 */
    const ts = []; let t = CT.rand(6.1, 6.4);
    for (let i = 0; i < n; i++) { ts.push(t); t += CT.rand(0.06, 0.13); }
    const slots = CT.shuffle([...Array(n).keys()]);
    const profs = [];
    slots.forEach((ri, k) => { profs[ri] = buildProfile(ts[k]); });
    return profs;
  }

  async function startRace() {
    if (S.status !== 'idle') return;
    CT.audio.unlock();
    hideResult(); hideResultW(); clearConfetti();
    layoutRace();
    S.status = 'countdown'; updateButtons();
    const token = ++S.token;
    els.liveTxt.textContent = '선수 준비! 곧 출발합니다!';
    setSay('📣 선수 준비! 곧 출발합니다!');
    const steps = [['3', 640], ['2', 640], ['1', 640], ['출발!', 440]];
    for (const [txt, dur] of steps) {
      if (token !== S.token) return;
      showCount(txt, txt === '출발!');
      if (txt === '출발!') CT.audio.goGun(); else CT.audio.countBeep();
      await sleep(dur);
    }
    if (token !== S.token) return;
    hideCount();
    runRace(token);
  }

  function onFirstFinish(r) {
    S.winner = r;
    if (r.el) r.el.classList.add('win');
    confetti(els.fx, 170);
    CT.audio.fanfare();
    els.liveTxt.textContent = `1위 ${r.tag}!`;
    setSay(S.mode === 'person' ? `🎉 ${r.tag} 학생 1등! 오늘의 발표자예요!` : `🎉 ${r.tag} 1등! 오늘의 발표 모둠이에요!`);
  }

  /* ── 캔버스 입자(흙먼지·타이어 연기·불꽃 파편) ── */
  function resetFx() {
    S.parts = [];
    S.leaderIdx = -1;
    if (S.fxCtx && S.geo) S.fxCtx.clearRect(0, 0, S.geo.w, S.geo.h);
  }
  function emitDust(r, env, speed) {
    const cols = env === 'asphalt' ? ['#F4F6F9', '#E2E7EE', '#CFD6DF'] : ['#FFF1D8', '#F7DFBB', '#EFC999'];
    for (let k = 0; k < 2; k++) {
      S.parts.push({
        t: 'dust',
        x: r.cx + CT.rand(-r.sprW * 0.28, r.sprW * 0.28), y: r.feetY - CT.rand(0, 5),
        vx: CT.rand(-34, 34), vy: CT.rand(-52, -16) - Math.min(50, speed * 0.04),
        r: CT.rand(4, 8), gr: CT.rand(20, 36), life: 0, max: CT.rand(0.42, 0.72),
        col: cols[CT.randInt(0, 2)], a: CT.rand(0.5, 0.82)
      });
    }
  }
  function emitSparks(r) {
    for (let k = 0; k < 2; k++) {
      S.parts.push({
        t: 'spark',
        x: r.cx + CT.rand(-r.sprW * 0.28, r.sprW * 0.28), y: r.feetY - r.sprH * CT.rand(0.18, 0.55),
        vx: CT.rand(-80, 80), vy: CT.rand(-170, -60),
        r: CT.rand(2, 4.2), gr: -3, life: 0, max: CT.rand(0.25, 0.45),
        col: Math.random() < 0.5 ? '#FFE27A' : '#FFB040', a: 1
      });
    }
  }
  function drawFx(dt) {
    const c = S.fxCtx, g = S.geo; if (!c || !g) return;
    c.clearRect(0, 0, g.w, g.h);
    if (!S.parts.length) return;
    const alive = [];
    for (const p of S.parts) {
      p.life += dt;
      if (p.life >= p.max) continue;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vx *= (1 - 1.6 * dt); p.r = Math.max(0.5, p.r + p.gr * dt);
      const k = p.life / p.max;
      if (p.t === 'dust') {
        c.globalAlpha = p.a * (1 - k) * Math.min(1, k * 8 + 0.35);
        c.fillStyle = p.col;
        c.beginPath(); c.arc(p.x, p.y, p.r, 0, 6.283); c.fill();
      } else {
        c.globalAlpha = (1 - k) * 0.95;
        c.fillStyle = p.col;
        c.beginPath(); c.arc(p.x, p.y, p.r, 0, 6.283); c.fill();
      }
      alive.push(p);
    }
    c.globalAlpha = 1;
    S.parts = alive;
  }

  function runRace(token) {
    S.profiles = makeProfiles(S.racers.length);
    S.racers.forEach((r, i) => {
      r.profile = S.profiles[i]; r.T = r.profile.T; r.finished = false; r.finishPos = 0; r.p = 0; r.prevP = 0; r.lastDust = 0; r.d = 0; r.coast = 0; r.coastMax = 0;
      r.phase = CT.rand(0, 3);
      if (!r.el) return;
      r.el.classList.add('running');
      r.el.classList.remove('finished', 'win', 'boosting', 'slow', 'fast', 'leader');
      const bn = r.el.querySelector('.runner-bounce'); if (bn) bn.style.transform = '';
      const ln = r.el.querySelector('.runner-lean'); if (ln) ln.style.transform = '';
    });
    S.status = 'running'; S.order = []; S.finishCount = 0; S.liveKey = ''; S.leaderIdx = -1; S.raceT = 0;
    S.boostLvl = 0; S.finView = false; els.track.classList.remove('fin-view');
    resetFx(); updateButtons();
    const start = performance.now(); let last = start;
    const g0 = S.geo; if (!g0) return;
    S.camD = g0.camD0; syncWorld();
    const step = (now) => {
      if (token !== S.token) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000)); last = now;
      const t = (now - start) / 1000; S.raceT = t;
      let allDone = true;
      const ranked = [];
      /* ① 각 선수의 월드 거리 d(m) = p × 100m (+ 완주 후 감속 구간) */
      S.racers.forEach((r, i) => {
        const pr = r.profile;
        const tt = Math.min(t, r.T);
        r.prevP = r.p;
        r.p = pr.pAt(tt);
        const st = pr.stateAt(tt);
        r.st = st;
        if (t < r.T) allDone = false;
        else if (!r.finished) {
          r.finished = true; r.finishPos = ++S.finishCount;
          r.coastMax = r.finishPos === 1 ? 2.4 : 1.8;
          if (r.el) {
            r.el.classList.remove('running', 'boosting', 'slow', 'fast');
            r.el.classList.add('finished');
            const bn0 = r.el.querySelector('.runner-bounce'); if (bn0) bn0.style.transform = '';
            const ln0 = r.el.querySelector('.runner-lean'); if (ln0) ln0.style.transform = '';
          }
          S.order.push(r);
          if (r.finishPos === 1) onFirstFinish(r);
        }
        r.coast = r.finished ? r.coastMax * (1 - Math.exp(-(t - r.T) * 4.2)) : 0;
        r.d = r.p * RACE_M + r.coast;
        if (r.el && !r.finished) {
          r.phase += dt * (5.2 + Math.min(7.5, st.factor * 4.6));
          const cyc = r.phase;
          const bounceAmp = 2.3 + Math.min(8.5, st.factor * 4);
          r.lift = Math.abs(Math.sin(cyc)) * bounceAmp;
          const sq = Math.sin(cyc * 2) * Math.min(1.3, st.factor);
          r.sy = 1 + 0.055 * sq; r.sx = 1 - 0.042 * sq;
          r.tilt = Math.sin(cyc * 0.5) * (2.4 + Math.min(6, st.factor * 2.8));
          const bn = r.el.querySelector('.runner-bounce');
          if (bn) bn.style.transform = `translate3d(0, ${(-r.lift).toFixed(1)}px, 0) scale(${r.sx.toFixed(3)}, ${r.sy.toFixed(3)})`;
          const ln = r.el.querySelector('.runner-lean');
          if (ln) ln.style.transform = `rotate(${r.tilt.toFixed(1)}deg)`;
          r.el.style.setProperty('--anim', CT.clamp(0.34 - st.factor * 0.05, 0.12, 0.34).toFixed(3) + 's');
          r.el.classList.toggle('fast', st.factor > 1.05);
          r.el.classList.toggle('boosting', st.boost && t > 0.2);
          r.el.classList.toggle('slow', st.stumble);
        }
        ranked.push(r);
      });
      const g = S.geo || g0;
      const sorted = ranked.slice().sort((a, b) => (b.finished ? 1e6 - b.finishPos : b.p) - (a.finished ? 1e6 - a.finishPos : a.p));
      /* ② 스크롤 카메라 — 선두(0.56)~꼴찌(0.44) 기준점이 화면 52%에 오도록 따라가고, 결승선 뷰(camFin)에서 멈춘다 */
      const anchorD = CAM_LEAD_W * sorted[0].d + (1 - CAM_LEAD_W) * sorted[sorted.length - 1].d;
      const camTarget = Math.min(g.camFin, Math.max(g.camD0, anchorD - CAM_PACK_Y * CAM_WIN));
      S.camD += (camTarget - S.camD) * (1 - Math.exp(-dt * CAM_RATE));
      syncWorld();
      /* 막판 결승선 뷰에 들어서면 결승선 반짝임 */
      const nearFin = S.camD >= g.camFin - 0.12;
      if (nearFin !== S.finView) { S.finView = nearFin; els.track.classList.toggle('fin-view', nearFin); }
      /* 부스터! 스퍼트! — 달리는 선수 중 부스트가 터지면 카메라 스피드 라인을 살짝 올린다 */
      const turbo = ranked.some((r) => !r.finished && r.st && r.st.boost);
      S.boostLvl += ((turbo ? 1 : 0) - S.boostLvl) * (1 - Math.exp(-dt * 7));
      if (els.speedFx) els.speedFx.style.opacity = (S.boostLvl * 0.9).toFixed(2);
      S.racers.forEach((r) => {
        const prevFeet = r.feetY;
        const feetY = screenY(r.d);
        placeRunner(r, feetY);
        r.speed = Math.abs(feetY - prevFeet) / dt;
        if (r.el && !r.finished && t > 0.05 && now - r.lastDust > (r.st.boost ? 42 : 78)) {
          r.lastDust = now; emitDust(r, g.tr.env, r.speed);
          if (r.st.boost) emitSparks(r);
        }
      });
      const leader = sorted[0];
      const li = leader ? leader.gIdx : -1;
      if (li !== S.leaderIdx) {
        S.leaderIdx = li;
        S.racers.forEach((r) => { if (r.el) r.el.classList.toggle('leader', r.gIdx === li); });
      }
      const key = sorted.map((r) => r.gIdx).join(',');
      if (key !== S.liveKey && t > 0.12) {
        S.liveKey = key;
        const top = sorted[0];
        els.liveTxt.textContent = `1위 ${top.tag}!`;
        setSay(S.mode === 'person' ? `📣 ${top.tag} 학생이 1등으로 질주 중!` : `📣 ${top.tag}가 1등으로 질주 중! 다 같이 응원해요!`);
        setRanks(sorted.slice(0, 4).map((r, k) => rankChip(k + 1, r.tag, k === 0 ? 'r1' : '')).join(''));
      }
      drawFx(dt);
      if (allDone) { finishRace(token); return; }
      S.raf = requestAnimationFrame(step);
    };
    S.raf = requestAnimationFrame(step);
  }

  /* ───────── 결과 팝업 · 나무 그루터기 시상대 ───────── */
  function wireResultButtons(root) {
    root.querySelectorAll('[data-rclose]').forEach((b) => b.addEventListener('click', () => {
      root.hidden = true; CT.audio.tick();
    }));
    const again = root.querySelector('[data-ragain]');
    if (again) again.addEventListener('click', () => {
      CT.audio.tick();
      if (S.theme === 'wheel') {
        root.hidden = true; resetToIdle();
        if (S.mode === 'person') wheelPersonPick(); else wheelGroupPick();
        return;
      }
      root.hidden = true; resetToIdle(); startRace();
    });
  }

  function podiumHtml(order, winner) {
    const n = order.length;
    const cols = order.map((r, i) => {
      const ch = charOf(r.charId);
      const bcol = ch.tc || WHEEL_COLORS[i % WHEEL_COLORS.length];
      return `<div class="pod-col" data-rank="${i + 1}" data-char="${r.charId}" style="--bc:${bcol}">
        <div class="pod-unit">
          <div class="pod-balloon">${r.num}</div>
          <div class="pod-char"><img src="${ch.img}" alt="${CT.esc(ch.name)}" draggable="false"></div>
        </div>
        <div class="pod-stump"><span class="pod-rk">${i + 1}</span></div>
        <div class="pod-name">${CT.esc(r.tag)}</div>
      </div>`;
    }).join('');
    const winSub = S.mode === 'person'
      ? `🎉 오늘의 발표자 · ${CT.esc(winner.tag)}`
      : `🎉 1위 모둠 · ${CT.esc(winner.tag)} (${CT.esc(winner.chName)})`;
    return `<canvas class="res-fx" aria-hidden="true"></canvas>
    <div class="pod-card" role="dialog" aria-modal="true" aria-label="순위">
      ${POD_BG}
      <button class="pod-close" type="button" data-rclose aria-label="닫기">✕</button>
      <div class="pod-head">
        <div class="pod-title">순위</div>
        <div class="pod-win">${winSub}</div>
      </div>
      <div class="pod-scene"><div class="pod-cols" style="--n:${n}">${cols}</div></div>
      <div class="pod-btns">
        <button class="btn ghost big" type="button" data-rclose>✕ 닫기</button>
        <button class="btn primary big" type="button" data-ragain>🔄 다시하기</button>
      </div>
    </div>`;
  }

  function sizePodium() {
    const card = els.result.querySelector('.pod-card'); if (!card) return;
    const cols = Array.from(card.querySelectorAll('.pod-col')); if (!cols.length) return;
    const n = cols.length;
    const cs = card.querySelector('.pod-cols');
    const rowW = cs.clientWidth || (card.clientWidth - 32);
    const colW = rowW / n;
    let u = Math.min(colW * 0.92, 118);
    const maxByH = (window.innerHeight * 0.9 - 252) / 3.25;
    u = Math.max(28, Math.min(u, maxByH));
    card.style.setProperty('--u', u.toFixed(1) + 'px');
    const baseStump = Math.max(u * 1.05, 40);
    cols.forEach((c) => {
      const rank = Number(c.dataset.rank);
      const f = Math.max(0.5, 1 - (rank - 1) * 0.075);
      c.style.setProperty('--sh', (baseStump * f).toFixed(1) + 'px');
    });
  }

  function finishRace(token) {
    if (token !== S.token) return;
    S.status = 'done'; hideCount(); updateButtons();
    S.racers.forEach((r) => {
      if (!r.el) return;
      r.el.classList.remove('leader', 'boosting', 'fast', 'slow');
      if (r.finished) {
        const bn = r.el.querySelector('.runner-bounce'); if (bn) bn.style.transform = '';
        const ln = r.el.querySelector('.runner-lean'); if (ln) ln.style.transform = '';
      }
    });
    const order = S.order.slice();
    if (order.length < S.racers.length) {
      S.racers.filter((r) => !order.includes(r)).sort((a, b) => b.p - a.p).forEach((r) => order.push(r));
    }
    const winner = order[0];
    S.winner = winner; S.order = order;
    /* 결승선 뷰에 카메라를 고정한 채 완주한 선수들을 결승선 너머에 세운다 */
    if (S.geo) { S.camD = S.geo.camFin; syncWorld(); }
    S.boostLvl = 0; if (els.speedFx) els.speedFx.style.opacity = '0';
    S.racers.forEach((r) => {
      if (r.el && r.finished) placeRunner(r, screenY(r.d));
    });
    if (winner && winner.el) winner.el.classList.add('win', 'leader');
    if (S.mode === 'person' && winner && S.exclude && !S.picked.includes(winner.sIdx)) {
      S.picked.push(winner.sIdx); savePrefs();
    }
    els.result.innerHTML = podiumHtml(order, winner);
    els.result.hidden = false;
    wireResultButtons(els.result);
    sizePodium();
    requestAnimationFrame(() => {
      const fx = els.result.querySelector('.res-fx');
      if (fx) confetti(fx, 160);
    });
    els.liveTxt.textContent = `1위 ${winner.tag}!`;
    setSay(S.mode === 'person' ? `🎉 ${winner.tag} 학생 1등! 오늘의 발표자예요!` : `🎉 ${winner.tag} 1등! 오늘의 발표 모둠이에요!`);
    setRanks(order.map((r, i) => rankChip(i + 1, r.tag, i === 0 ? 'r1' : '')).join(''));
    S.raf = 0;
  }

  /* ═════════ 룰렛 (파스텔 쇼룸 룰렛) ═════════ */
  function buildWheelSVG(items) {
    const svg = els.wheelSvg; const n = items.length;
    if (!n) { svg.innerHTML = ''; return; }
    const seg = 360 / n, R = 168, RIM = 190;
    let html = `<defs>
      <linearGradient id="whGold" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#F8E8BC"/><stop offset="0.42" stop-color="#DEB973"/><stop offset="1" stop-color="#B48A45"/>
      </linearGradient>
      <radialGradient id="whRimIn" cx="50%" cy="44%" r="60%">
        <stop offset="0.72" stop-color="#FFFDF7"/><stop offset="0.9" stop-color="#FBF1DC"/><stop offset="1" stop-color="#F1E0BE"/>
      </radialGradient>
      <radialGradient id="whShade" cx="50%" cy="46%" r="58%">
        <stop offset="0.62" stop-color="#000000" stop-opacity="0"/><stop offset="0.86" stop-color="#7A4A14" stop-opacity="0.10"/><stop offset="1" stop-color="#7A4A14" stop-opacity="0.20"/>
      </radialGradient>
    </defs>
    <circle cx="0" cy="3" r="196" fill="#7A4A14" opacity="0.16"/>
    <circle cx="0" cy="0" r="194" fill="url(#whGold)"/>
    <circle cx="0" cy="0" r="187" fill="#FBF3E2"/>
    <circle cx="0" cy="0" r="182" fill="url(#whRimIn)"/>`;
    items.forEach((it, k) => {
      const a0 = (-90 - seg / 2 + k * seg) * Math.PI / 180, a1 = (-90 + seg / 2 + k * seg) * Math.PI / 180;
      const x0 = (R * Math.cos(a0)).toFixed(2), y0 = (R * Math.sin(a0)).toFixed(2);
      const x1 = (R * Math.cos(a1)).toFixed(2), y1 = (R * Math.sin(a1)).toFixed(2);
      html += `<path d="M0 0 L ${x0} ${y0} A ${R} ${R} 0 ${seg > 180 ? 1 : 0} 1 ${x1} ${y1} Z" fill="${it.color}" stroke="#FFFDF6" stroke-width="${n > 20 ? 1.6 : 2.6}" stroke-linejoin="round"/>`;
    });
    html += `<circle cx="0" cy="0" r="${R}" fill="url(#whShade)"/>`;
    html += `<circle cx="0" cy="0" r="${R}" fill="none" stroke="#FFFDF6" stroke-width="3.2"/>`;
    html += `<circle cx="0" cy="0" r="${RIM - 4}" fill="none" stroke="#EAD4A8" stroke-width="1.2"/>`;
    /* 전구 림 — 회전할 때 반짝반짝 */
    const bulbs = n <= 12 ? 20 : 28;
    for (let k = 0; k < bulbs; k++) {
      const a = (k * 360 / bulbs) * Math.PI / 180;
      const bx = (RIM * Math.cos(a)).toFixed(2), by = (RIM * Math.sin(a)).toFixed(2);
      html += `<circle class="wh-bulb" style="--i:${k}" cx="${bx}" cy="${by}" r="3.1" fill="#FFF8E2" stroke="#C99B52" stroke-width="1"/>`;
    }
    const fs = n <= 6 ? 24 : n <= 8 ? 21 : n <= 12 ? 16 : n <= 20 ? 12.8 : n <= 28 ? 10.4 : 8.8;
    const radial = n > 12;
    items.forEach((it, k) => {
      const mid = -90 + k * seg;
      const label = it.label.length > 7 ? it.label.slice(0, 7) : it.label;
      if (radial) {
        html += `<g transform="rotate(${mid})"><text x="0" y="${(-R * 0.64).toFixed(1)}" text-anchor="middle" dominant-baseline="middle" font-size="${fs}" font-weight="700" fill="#4A3524" transform="rotate(90)" font-family="MapoHanareum, sans-serif">${CT.esc(label)}</text></g>`;
      } else {
        html += `<g transform="rotate(${mid})"><text x="0" y="${(-R * 0.62).toFixed(1)}" text-anchor="middle" dominant-baseline="middle" font-size="${fs}" font-weight="700" fill="#4A3524" font-family="MapoHanareum, sans-serif">${CT.esc(label)}</text></g>`;
      }
    });
    /* 가운데 둥근 버튼 자리(HTML 버튼이 위에 올라감) */
    html += `<circle cx="0" cy="0" r="49" fill="#FFF6E0" stroke="#D9B06C" stroke-width="3"/>
      <circle cx="0" cy="0" r="44" fill="none" stroke="#F3E1BC" stroke-width="1.4"/>`;
    svg.innerHTML = html;
  }
  function wheelItemsForMode() {
    if (S.mode === 'person') {
      const stus = students();
      const out = [];
      for (let i = 0; i < stus.length; i++) {
        if (!(S.exclude && S.picked.includes(i))) out.push({ label: CT.studentLabel(i, stus[i]), color: STUDENT_COLORS[i % STUDENT_COLORS.length], idx: i });
      }
      return out;
    }
    const g = CT.getGroups();
    return g.list.slice(0, g.count).map((grp, i) => ({ label: grp.name, color: WHEEL_COLORS[i % WHEEL_COLORS.length], idx: i }));
  }
  function buildWheelItems() {
    S.wheel.items = wheelItemsForMode();
    buildWheelSVG(S.wheel.items);
  }
  function buildWheelPerson() {
    if (S.mode === 'person') { buildWheelItems(); applyWheelIdleView(); }
  }
  function applyWheelIdleView() {
    const base = S.mode === 'person' ? '누가 뽑힐까요?' : '룰렛을 돌려 모둠을 뽑아요!';
    if (S.status === 'idle') { els.wheelNow.textContent = base; els.wheelLiveTxt.textContent = base; }
    renderPickedUI();
  }

  function pointerTick(strong) {
    const p = els.wheelPointer; if (!p) return;
    p.classList.remove('tick'); void p.offsetWidth; p.classList.add('tick');
    if (!strong) CT.audio.wheelTick();
  }

  function spinWheel(targetIdx, duration) {
    return new Promise((resolve) => {
      const n = S.wheel.items.length; const seg = 360 / n;
      const target = ((360 - targetIdx * seg) % 360 + 360) % 360;
      const cur = ((S.wheel.rotation % 360) + 360) % 360;
      const jitter = CT.rand(-0.30, 0.30) * seg; // 아슬아슬 — 경계 근처에서 멈출 수도!
      const delta = ((target + jitter - cur) % 360 + 360) % 360;
      const R0 = S.wheel.rotation;
      const total = 360 * (4 + Math.floor(duration / 700)) + delta;
      const final = R0 + total;
      S.wheel.rotation = final;
      const svg = els.wheelSvg;
      els.wheelWrap.classList.add('spinning');
      const start = performance.now();
      let lastIdx = Math.floor((R0 + seg / 2) / seg);
      let lastTick = 0;
      const easeOut = (x) => 1 - Math.pow(1 - x, 4.2);
      const step = (now) => {
        const x = Math.min(1, (now - start) / duration);
        const rot = R0 + total * easeOut(x);
        svg.style.transform = `rotate(${rot}deg)`;
        const idx = Math.floor((rot + seg / 2) / seg);
        if (idx !== lastIdx) {
          lastIdx = idx;
          if (now - lastTick > 48) { lastTick = now; pointerTick(false); }
        }
        if (x < 1) requestAnimationFrame(step);
        else {
          svg.style.transform = `rotate(${final}deg)`;
          els.wheelWrap.classList.remove('spinning');
          pointerTick(true);
          resolve();
        }
      };
      requestAnimationFrame(step);
    });
  }

  function showWheelResult(hero, rows, titleTxt) {
    els.resultW.innerHTML = `<canvas class="res-fx" aria-hidden="true"></canvas>
      <div class="pk-result-card" role="dialog" aria-modal="true" aria-label="룰렛 결과">
        <div class="pk-result-top"><span class="pk-result-title">${titleTxt}</span><button class="pk-result-close" type="button" data-rclose aria-label="닫기">✕</button></div>
        <div class="pk-result-hero"><span class="prh-txt">${hero}</span></div>
        <div class="pk-result-rows">${rows || ''}</div>
        <div class="pk-result-btns"><button class="btn ghost big" type="button" data-rclose>✕ 닫기</button><button class="btn primary big" type="button" data-ragain>🔄 다시 돌리기</button></div>
      </div>`;
    els.resultW.hidden = false;
    wireResultButtons(els.resultW);
    requestAnimationFrame(() => {
      const fx = els.resultW.querySelector('.res-fx');
      if (fx) confetti(fx, 150);
    });
  }

  async function wheelGroupPick() {
    if (S.status !== 'idle') return;
    CT.audio.unlock();
    buildWheelItems();
    if (!S.wheel.items.length) return;
    const token = ++S.token;
    S.status = 'spinning'; updateButtons(); hideResultW(); clearConfetti();
    setSay('📣 룰렛이 빙글빙글 돌아가요…');
    els.wheelLiveTxt.textContent = '룰렛이 돌아가는 중…';
    els.wheelNow.textContent = '빙글빙글…';
    const target = Math.floor(Math.random() * S.wheel.items.length);
    await spinWheel(target, 3600);
    if (token !== S.token) return;
    const w = S.wheel.items[target];
    S.status = 'done'; S.winner = { label: w.label, idx: w.idx };
    CT.audio.wheelResolve();
    els.wheelNow.textContent = `🎉 ${w.label}!`;
    els.wheelLiveTxt.textContent = `🎉 ${w.label}!`;
    setSay(`📣 오늘의 발표 모둠은 ${w.label}! 박수 짝짝!`);
    setRanks(rankChip(1, w.label, 'r1'));
    showWheelResult(`🎉 ${CT.esc(w.label)}!`, `<div class="pk-rank-row r1"><span class="rk">1위</span><span class="rk-name">${CT.esc(w.label)}</span></div>`, '🎡 모둠 뽑기 결과');
    updateButtons(); CT.audio.fanfare();
  }

  async function wheelPersonPick() {
    if (S.status !== 'idle') return;
    CT.audio.unlock();
    let items = wheelItemsForMode();
    if (!items.length) {
      S.picked = []; savePrefs(); buildWheelItems(); items = S.wheel.items;
      CT.toast('모두 뽑았어요! 지명 목록을 새로 시작할게요'); renderPickedUI();
    }
    S.wheel.items = items; buildWheelSVG(items);
    const token = ++S.token;
    S.status = 'spinning'; updateButtons(); hideResultW(); clearConfetti();
    setSay('📣 룰렛이 빙글빙글 돌아가요…');
    els.wheelLiveTxt.textContent = '룰렛이 돌아가는 중…';
    els.wheelNow.textContent = '빙글빙글…';
    const target = Math.floor(Math.random() * items.length);
    await spinWheel(target, 3300);
    if (token !== S.token) return;
    const w = items[target]; const name = w.label;
    S.status = 'done'; S.winner = { label: name, idx: w.idx };
    CT.audio.wheelResolve();
    if (S.exclude && !S.picked.includes(w.idx)) S.picked.push(w.idx);
    savePrefs();
    els.wheelNow.textContent = `🎉 ${name}!`;
    els.wheelLiveTxt.textContent = `🎉 ${name}!`;
    setSay(`📣 오늘의 발표자는 ${name} 학생이에요! 박수 짝짝!`);
    showWheelResult(`🎉 ${CT.esc(name)}!`, `<div class="pk-rank-row r1"><span class="rk">발표자</span><span class="rk-name">${w.idx + 1}번 ${CT.esc(name)}</span></div>`, '🎡 개인 뽑기 결과');
    renderPickedUI(); updateButtons(); CT.audio.fanfare();
  }

  function wheelAction() {
    if (S.status !== 'idle') return;
    if (S.mode === 'person') return wheelPersonPick();
    return wheelGroupPick();
  }

  /* ───────── 결과/이펙트 비우기 ───────── */
  function hideResult() { els.result.hidden = true; els.result.innerHTML = ''; }
  function hideResultW() { els.resultW.hidden = true; els.resultW.innerHTML = ''; }
  function clearConfetti() {
    S.confettiRun++;
    [els.fx, els.fxW].forEach((cv) => { if (!cv) return; const c = cv.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height); });
  }
  function confetti(canvas, count) {
    const arena = canvas.parentElement; if (!arena) return;
    const r = arena.getBoundingClientRect();
    if (r.width < 10) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr);
    const ctx = canvas.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const run = ++S.confettiRun;
    const W = r.width, H = r.height;
    const parts = [];
    for (let i = 0; i < count; i++) {
      const fromTop = Math.random() < 0.7;
      parts.push({
        x: fromTop ? CT.rand(0, W) : W * CT.rand(0.62, 0.92), y: fromTop ? CT.rand(-30, -4) : H * CT.rand(0.15, 0.45),
        vx: fromTop ? CT.rand(-26, 26) : CT.rand(-260, -60), vy: fromTop ? CT.rand(60, 190) : CT.rand(-300, -90),
        g: CT.rand(220, 340), rot: CT.rand(0, 6.28), vr: CT.rand(-8, 8),
        w: CT.rand(5, 10), h: CT.rand(7, 14), color: CONFETTI_COLORS[CT.randInt(0, CONFETTI_COLORS.length - 1)],
        life: 0, max: CT.rand(1.9, 3.0), shape: Math.random() < 0.28 ? 'circle' : 'rect'
      });
    }
    let last = performance.now();
    const tick = (now) => {
      if (run !== S.confettiRun) return;
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      ctx.clearRect(0, 0, W, H);
      let alive = 0;
      parts.forEach((p) => {
        if (p.life > p.max) return;
        p.life += dt; alive++;
        p.vy += p.g * dt; p.vx *= (1 - 0.8 * dt); p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
        const a = CT.clamp((p.max - p.life) / 0.5, 0, 1);
        ctx.save(); ctx.globalAlpha = a; ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.color;
        if (p.shape === 'circle') { ctx.beginPath(); ctx.arc(0, 0, p.w * 0.55, 0, 6.283); ctx.fill(); }
        else { ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); }
        ctx.restore();
      });
      if (alive > 0) requestAnimationFrame(tick);
      else ctx.clearRect(0, 0, W, H);
    };
    requestAnimationFrame(tick);
  }

  /* ───────── 리셋·전환 ───────── */
  function resetToIdle() {
    S.token++;
    cancelAnimationFrame(S.raf);
    hideCount(); hideResult(); hideResultW(); clearConfetti();
    els.wheelWrap.classList.remove('spinning');
    els.wheelNow.textContent = '';
    els.wheelPicked.innerHTML = '';
    S.status = 'idle'; S.order = []; S.winner = null; S.liveKey = ''; S.leaderIdx = -1; S.parts = [];
    S.boostLvl = 0; S.finView = false; els.track.classList.remove('fin-view'); if (els.speedFx) els.speedFx.style.opacity = '0';
    applyThemeView();
  }

  function switchSetting(kind, val) {
    if (kind === 'mode' && val === S.mode) return;
    if (kind === 'theme' && val === S.theme) return;
    S.token++; cancelAnimationFrame(S.raf);
    if (kind === 'mode') {
      if (S.mode === 'person') S.personTheme = S.theme;
      if (S.mode === 'order' && isRaceTheme(S.theme)) S.orderTheme = S.theme;
      S.mode = val;
      if (val === 'draw') S.theme = 'wheel';
      else if (val === 'order') S.theme = S.orderTheme || 'race';
      else S.theme = S.personTheme || 'race';
    } else {
      if (S.mode === 'order' && val === 'wheel') return;
      if (S.mode === 'draw') return;
      S.theme = val;
      if (S.mode === 'person') S.personTheme = val;
      if (S.mode === 'order' && isRaceTheme(val)) S.orderTheme = val;
    }
    savePrefs(); syncTopButtons();
    resetToIdle();
    CT.audio.tick();
  }

  function bind() {
    els.modes.addEventListener('click', (e) => { const b = e.target.closest('[data-pmode]'); if (b) switchSetting('mode', b.dataset.pmode); });
    els.themes.addEventListener('click', (e) => { const b = e.target.closest('[data-ptheme]'); if (b) switchSetting('theme', b.dataset.ptheme); });
    els.sound.addEventListener('click', () => CT.audio.setEnabled(!CT.audio.enabled));
    els.go.addEventListener('click', () => {
      if (S.status !== 'idle') return;
      if (isRaceTheme(S.theme)) startRace(); else wheelAction();
    });
    els.wheelHub.addEventListener('click', () => { if (S.status === 'idle') wheelAction(); });
    els.again.addEventListener('click', () => { CT.audio.tick(); resetToIdle(); });
    [els.exclude, els.excludeW].forEach((b) => b && b.addEventListener('click', () => {
      S.exclude = !S.exclude; savePrefs(); syncExcludeBtn(); CT.audio.tick();
      if (isRaceTheme(S.theme)) {
        if (S.status === 'idle') resetToIdle(); else renderPickedUI();
      } else {
        if (S.mode === 'person' && S.status === 'idle') { buildWheelItems(); applyWheelIdleView(); }
        renderPickedUI();
      }
    }));
    els.ranks.addEventListener('click', (e) => { if (e.target.closest('[data-reset-picked]')) resetPicked(); });
    els.wheelPicked.addEventListener('click', (e) => { if (e.target.closest('[data-reset-picked]')) resetPicked(); });
    els.groupPick.addEventListener('click', (e) => {
      const b = e.target.closest('[data-gc]'); if (!b || S.status !== 'idle') return;
      const n = Number(b.dataset.gc); const g = CT.getGroups();
      if (g.count === n) { CT.audio.tick(); return; }
      g.count = n; CT.saveGroups(g); CT.audio.pop();
      resetToIdle();
    });
    if (window.ResizeObserver) {
      let raf = 0;
      new ResizeObserver(() => {
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(() => { if (isRaceTheme(S.theme)) layoutRace(); if (!els.result.hidden) sizePodium(); });
      }).observe(els.raceArena);
    }
    window.addEventListener('resize', CT.debounce(() => {
      if (isRaceTheme(S.theme)) layoutRace();
      if (!els.result.hidden) sizePodium();
    }, 100));
  }

  function init() {
    els = {
      modes: $('#pkModes'), themes: $('#pkThemes'), themeTag: $('#pkThemeTag'), sound: $('#pkSound'), stage: $('#pkStage'),
      raceArena: $('#pkRaceArena'), wheelArena: $('#pkWheelArena'), arenaTop: $('#pkArenaTop'), arenaBadge: $('#pkArenaBadge'), wheelBadge: $('#pkWheelBadge'),
      exclude: $('#pkExclude'), excludeW: $('#pkExcludeW'), live: $('#pkLive'), liveTxt: $('#pkLiveTxt'), wheelLiveTxt: $('#pkWheelLiveTxt'),
      groupPick: $('#pkGroupPick'), track: $('#pkTrack'), lanes: $('#pkLanes'), runners: $('#pkRunners'), world: $('#pkWorld'), rulerWorld: $('#pkRulerWorld'), ruler: $('#pkRuler'), speedFx: $('#pkSpeedFx'),
      raceFx: $('#pkRaceFx'), countdown: $('#pkCountdown'), fx: $('#pkFx'), fxW: $('#pkFxW'),
      result: $('#pkResult'), resultW: $('#pkResultW'), say: $('#pkSay'), ranks: $('#pkRanks'), go: $('#pkGo'), again: $('#pkAgain'),
      wheelWrap: $('#wheelWrap'), wheelSvg: $('#wheelSvg'), wheelPointer: $('#wheelPointer'), wheelHub: $('#wheelHubBtn'), wheelNow: $('#wheelNow'), wheelPicked: $('#wheelPicked')
    };
    const n = students().length; S.picked = S.picked.filter((i) => i < n && i >= 0);
    syncTopButtons(); syncExcludeBtn(); bind();
    S.status = 'idle';
    resetToIdle();
  }

  CT.picker = {
    init,
    onShow: () => { if (isRaceTheme(S.theme)) layoutRace(); },
    onRosterChange: () => {
      const n = students().length; S.picked = S.picked.filter((i) => i < n && i >= 0); savePrefs();
      if (S.status === 'idle') resetToIdle();
    },
    get debug() { return S; }
  };
})();
