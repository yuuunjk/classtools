/* ═══ ⑤ 발표 뽑기 v1.2.0 — 🙋 개인 뽑기(정글 드롭 물리 게임) · 👥 모둠 뽑기(룰렛) · 🔢 모둠 순서(정면 달리기 + 스크롤 카메라 + 3막 드라마) ═══
   · v1.2.0 개인 뽑기: 참고 영상 그대로 — 2D 물리 낙하 장애물 게임(정글 드롭)! 왼쪽 전체맵 · 가운데 정글 코스 · 오른쪽 순위
   · 달리기: 100m 월드 + 스크롤 카메라 — 선두권을 따라가며 10m마다 거리 표식·점선·양옆 잔디/연석·깃발/콘/타이어가 위로 쏙쏙 흐름
   · 레인: 위 → 아래 세로 평행(2~8) · 정면 스프라이트(assets/racers_front) · 머리 위 풍선 번호
   · 막판 85~100m: 카메라가 결승선 뷰에서 멈추고(결승선 82% 높이) 체커기 결승선을 하나씩 밟고 통과
   · 완주: 나무 그루터기 ‘순위’ 시상대 중앙 블러 팝업 + 빵빠레 + 색종이
   · r2: 시나리오 3종(🔥 대역전 35% · ⚡ 엎치락뒤치락 35% · 👑 와이어 투 와이어 30%) 무작위 — LIVE 역전 팝·휙! 소리·막판 스퍼트 배지·⚡ 대역전 말풍선
   · r2: 일러스트 트랙 질감·양옆 풍경·결승 리본, 룰렛 라벨 정중앙 정렬·모둠수 원탭·확대
   · r3: 방사형(24조각) 룰렛 라벨 회전 중심을 제자리(0, y)로 수정 — 전 조각 이름 1개씩·겹침 0·거꾸로 0 */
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
    mode: 'draw', theme: 'wheel', status: 'idle', // idle | countdown | running | spinning | done
    exclude: false, picked: [], gExclude: false, gPicked: [],
    personGame: 'wheel',                // 개인 뽑기 3종 — wheel(✨ 이름 카드) | drop(정글 드롭) | udang(우당탕탕 달리기)
    prevGame: 'wheel',                  // 우당탕탕 달리기에서 ‘← 원래 화면으로’ 돌아갈 게임
    groups: null, racers: [], candidates: null, order: [], winner: null,
    token: 0, raf: 0, geo: null, liveKey: '', confettiRun: 0,
    parts: [], fxCtx: null, leaderIdx: -1, camD: 0, ppm: 1, boostLvl: 0, finView: false, raceT: 0,
    scenario: '', variant: '', lastWhooshT: -9, liveFlashUntil: 0, overtakeTimer: 0,
    wheel: { items: [], rotation: 0 },
    card: { items: [], winner: null }
  };
  let els = {};

  /* ───────── 저장된 설정 ───────── */
  const prefs = CT.store.get('ct_pick_prefs_v1', null) || {};
  let pm = prefs.mode;
  if (pm === 'group' || pm === 'order') pm = 'draw';        // v1.0.1의 ‘group’ · v1.3 모둠 순서 → 통합 모둠 뽑기
  if (!['person', 'draw'].includes(pm)) pm = 'draw';
  S.mode = pm;
  const pg0 = CT.store.get('ct_pick_pgame_v1', 'wheel');
  S.personGame = ['wheel', 'drop', 'udang'].includes(pg0) ? pg0 : 'wheel';
  if (S.personGame === 'udang') S.personGame = 'wheel';   // 다시 열면 게임은 이름 카드부터
  S.prevGame = S.personGame === 'wheel' ? 'wheel' : S.personGame;
  /* v1.4.0: 개인 뽑기 3종(✨ 이름 카드 · 🐒 정글 드롭 · 🏃 우당탕탕 달리기) / 모둠 뽑기 안에 3종(🎡 룰렛 · 🐾 동물 달리기 · 🏎️ 레이싱) */
  let gt = prefs.theme;
  if (prefs.mode === 'order' && (gt === 'wheel' || !gt)) gt = prefs.orderTheme;
  if (!['wheel', 'race', 'car'].includes(gt)) gt = 'wheel';
  S.theme = gt;
  S.filter = ['all', 'M', 'F', 'odd', 'even'].includes(prefs.filter) ? prefs.filter : 'all';
  S.exclude = !!CT.store.get('ct_pick_exclude_v1', false);
  S.picked = (CT.store.get('ct_picked_v1', []) || []).filter((i) => Number.isInteger(i));
  /* v1.6.0 r2: 룰렛 모둠 뽑기의 ‘뽑힌 모둠 제외’ — 기본 OFF, 뽑힌 모둠 번호(0부터)를 기억한다 */
  S.gExclude = !!CT.store.get('ct_pick_gexclude_v1', false);
  S.gPicked = (CT.store.get('ct_picked_groups_v1', []) || []).filter((i) => Number.isInteger(i) && i >= 0);

  function savePrefs() {
    CT.store.set('ct_pick_prefs_v1', { mode: S.mode, theme: S.theme, filter: S.filter });
    CT.store.set('ct_pick_pgame_v1', S.personGame === 'udang' ? (S.prevGame || 'wheel') : S.personGame);
    CT.store.set('ct_pick_exclude_v1', S.exclude);
    CT.store.set('ct_picked_v1', S.picked);
    CT.store.set('ct_pick_gexclude_v1', S.gExclude);
    CT.store.set('ct_picked_groups_v1', S.gPicked);
  }

  /* ───────── 🏃 우당탕탕 달리기 — 사용자가 새로 짠 게임을 앱 안에 그대로 내장(v1.6.0) ─────────
     외부 주소(nolijarang-race…) 없이 같은 출처의 race/index.html 을 iframe 으로 띄운다.
     같은 출처라 지금 고른 필터(전체/남/여/홀수/짝수)의 학생 번호·성별·이름을 게임 명단에 바로 넣어 준다.
     (트랙 위 달리는 라벨은 ‘번호’만, 오른쪽 아래 실시간 순위 명단은 ‘번호 + 이름’으로 보여 준다 —
      명단은 ClassRace.setRoster / postMessage 로 받는다.)
     ‘← 원래 화면으로’를 누르면 iframe 을 내려 원래 화면(이름 카드·정글 드롭)으로 돌아간다. */
  const UDANG_SRC = 'race/index.html';
  function udangLoad() {
    if (!els.udFrame) return;
    if (els.udFrame.getAttribute('src') !== UDANG_SRC) els.udFrame.setAttribute('src', UDANG_SRC);
    udangInject();
  }
  function udangUnload() {
    if (!els.udFrame) return;
    if (els.udFrame.getAttribute('src') !== 'about:blank') els.udFrame.setAttribute('src', 'about:blank');
  }
  /* 지금 필터의 학생 → 달리기 명단 [{number, gender, name}] — 이름이 비어 있으면 게임이 번호만으로 표시 */
  function udangRoster() {
    const gens = CT.getGenders();
    const stus = students();
    return personalPool(true).map((i) => ({
      number: i + 1,
      gender: gens[i] || null,
      name: String(stus[i] == null ? '' : stus[i]).trim()
    }));
  }
  function udangInject() {
    if (!els.udFrame) return;
    const items = udangRoster();
    let win = null; try { win = els.udFrame.contentWindow; } catch (e) {}
    if (win && els.udFrame.getAttribute('src') !== 'about:blank') {
      try {
        if (win.ClassRace && typeof win.ClassRace.setRoster === 'function') win.ClassRace.setRoster(items);
        else win.postMessage({ type: 'CLASSTOOLS_ROSTER', students: items }, location.origin);
      } catch (e) {}
    }
    if (els.udInfo) {
      const n = items.length;
      els.udInfo.textContent = n === 0 ? '이 조건에 맞는 학생이 없어요 — 필터나 성별을 확인해 주세요'
        : n < 2 ? `${FILTER_LABEL[S.filter]} ${n}명 — 달리기를 하려면 2명 이상이 필요해요`
        : `🏃 ${FILTER_LABEL[S.filter]} ${n}명이 달리기 명단에 자동으로 들어갔어요`;
    }
  }
  /* 우당탕탕 달리기 — 지금 필터의 학생 이름을 줄바꿈으로 복사 */
  function udangNames() {
    const stus = students();
    return personalPool(true).map((i) => CT.studentLabel(i, stus[i]));
  }
  function syncUdCopy() {
    const btn = els.udCopy; if (!btn) return;
    const n = udangNames().length;
    btn.textContent = `📋 ${FILTER_LABEL[S.filter]} 명단 복사 (${n}명)`;
  }
  function copyUdangNames() {
    const names = udangNames();
    if (!names.length) { CT.toast('이 조건에 맞는 학생이 없어요 — 필터나 성별 설정을 확인해 주세요'); return; }
    const text = names.join('\n');
    const done = () => { CT.audio.pop(); CT.toast(`${FILTER_LABEL[S.filter]} ${names.length}명 이름을 복사했어요`); };
    const fallback = () => {
      try {
        const ta = document.createElement('textarea');
        ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.focus(); ta.select();
        document.execCommand('copy'); ta.remove(); done();
      } catch (e) { CT.toast('복사가 안 됐어요. 직접 선택해서 복사해 주세요'); }
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done).catch(fallback);
    else fallback();
  }
  /* 개인 뽑기 대상 필터 — 전체 · 남 · 여 · 홀수(번호) · 짝수(번호) */
  function personalPool(ignoreExclude) {
    const stus = students(); const gens = CT.getGenders();
    const out = [];
    for (let i = 0; i < stus.length; i++) {
      const num = i + 1, g = gens[i];
      if (S.filter === 'M' && g !== 'M') continue;
      if (S.filter === 'F' && g !== 'F') continue;
      if (S.filter === 'odd' && num % 2 === 0) continue;
      if (S.filter === 'even' && num % 2 === 1) continue;
      if (!ignoreExclude && S.exclude && S.picked.includes(i)) continue;
      out.push(i);
    }
    return out;
  }
  const FILTER_LABEL = { all: '전체', M: '남', F: '여', odd: '홀수 번호', even: '짝수 번호' };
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
      const n = personalPool().length;
      const map = { wheel: ['✨', '이름 카드'], drop: ['🐒', '정글 드롭'], udang: ['🏃', '우당탕탕 달리기'] };
      const g = map[S.personGame] || map.wheel;
      return `${g[0]} 개인 뽑기 · ${g[1]} · ${S.filter === 'all' ? '' : FILTER_LABEL[S.filter] + ' '}${n}명`;
    }
    const n = CT.getGroups().count;
    if (S.theme === 'wheel') return `🎡 모둠 룰렛 · ${n}개 모둠`;
    if (S.theme === 'car') return `🏎️ 모둠 레이싱 · ${n}개 모둠`;
    return `🐾 동물 달리기 · ${n}개 모둠`;
  }
  function goLabel() {
    if (S.mode === 'draw') {
      if (S.theme === 'wheel') return S.status === 'spinning' ? '🎡 돌리는 중…' : '🎡 돌리기';
      return S.status === 'running' || S.status === 'countdown' ? '🏁 달리는 중…' : '🏁 출발!';
    }
    if (S.personGame === 'wheel') return S.status === 'running' ? '✨ 섞는 중…' : '✨ 카드 뽑기';
    return S.status === 'running' || S.status === 'countdown' ? '🏁 달리는 중…' : '🏁 출발!';
  }
  function updateButtons() {
    if (els.go) { els.go.textContent = goLabel(); els.go.disabled = S.status !== 'idle'; }
    if (els.again) els.again.disabled = S.status !== 'done';
    if (els.wheelHub) els.wheelHub.disabled = S.status !== 'idle' || S.mode !== 'draw' || S.theme !== 'wheel';
    if (els.cdDraw) els.cdDraw.disabled = S.status === 'running' || S.status === 'countdown' || S.status === 'spinning';
    if (els.cdAgain) els.cdAgain.disabled = S.status !== 'done';
    syncGroupPick();
  }
  function syncFilterBtns() {
    if (!els.filter) return;
    els.filter.querySelectorAll('button').forEach((b) => {
      const on = b.dataset.pfilter === S.filter;
      b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    /* v1.6.0 r4: 진행 중에도 필터를 누를 수 있다 — 누르면 진행 중 경기를 즉시 중지·리셋하고 그 필터로 바꾼다 */
    els.filter.classList.remove('is-off');
  }
  function syncTopButtons() {
    els.modes.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.pmode === S.mode));
    const person = S.mode === 'person';
    if (els.filter) els.filter.hidden = !person;
    renderGames();
    syncFilterBtns();
  }
  /* 뽑기 방식 선택기 — 개인: 이름 카드 · 정글 드롭 · 우당탕탕 달리기 / 모둠: 룰렛 · 동물 달리기 · 레이싱 */
  function gameList() {
    if (S.mode === 'person') return [
      { id: 'wheel', label: '✨ 이름 카드' },
      { id: 'drop', label: '🐒 정글 드롭' },
      { id: 'udang', label: '🏃 우당탕탕 달리기' }
    ];
    return [
      { id: 'wheel', label: '🎡 룰렛' },
      { id: 'race', label: '🐾 동물 달리기' },
      { id: 'car', label: '🏎️ 레이싱' }
    ];
  }
  function renderGames() {
    if (!els.games) return;
    const key = S.mode === 'person' ? 'person' : 'group';
    if (els.games.dataset.mode !== key) {
      els.games.dataset.mode = key;
      els.games.innerHTML = gameList().map((g) => `<button type="button" data-gid="${g.id}">${g.label}</button>`).join('');
    }
    const cur = S.mode === 'person' ? S.personGame : S.theme;
    els.games.querySelectorAll('[data-gid]').forEach((b) => {
      const on = b.dataset.gid === cur;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }
  function syncExcludeBtn() {
    [els.exclude, els.drExclude, els.cdExclude].forEach((b) => {
      if (!b) return;
      b.hidden = S.mode !== 'person';
      b.classList.toggle('on', S.exclude);
      b.innerHTML = `이미 뽑힌 학생 제외 <b>${S.exclude ? 'ON' : 'OFF'}</b>`;
    });
    syncGExcludeBtn();
    syncDropPicked();
  }
  /* 뽑힌 모둠 제외 — 모둠 룰렛에서만 보인다 (개인 뽑기의 ‘이미 뽑힌 학생 제외’와 같은 톤) */
  const isGroupWheel = () => S.mode === 'draw' && S.theme === 'wheel';
  function syncGExcludeBtn() {
    const b = els.excludeW; if (!b) return;
    b.hidden = !isGroupWheel();
    b.classList.toggle('on', S.gExclude);
    b.innerHTML = `뽑힌 모둠 제외 <b>${S.gExclude ? 'ON' : 'OFF'}</b>`;
  }
  /* 모둠 룰렛 출전 모둠(0부터) — 뽑힌 모둠 제외 ON이면 이미 뽑힌 모둠은 건너뛴다 */
  function groupPool(ignoreExclude) {
    const g = CT.getGroups(); const out = [];
    for (let i = 0; i < g.count; i++) {
      if (!ignoreExclude && S.gExclude && S.gPicked.includes(i)) continue;
      out.push(i);
    }
    return out;
  }
  function pruneGroupPicked() {
    const count = CT.getGroups().count;
    const next = S.gPicked.filter((i) => i < count);
    if (next.length !== S.gPicked.length) { S.gPicked = next; savePrefs(); }
  }
  function renderGroupPickedUI() {
    if (!els.wheelPicked) return;
    if (!isGroupWheel()) return;
    const g = CT.getGroups();
    const names = S.gPicked.filter((i) => i < g.count).map((i) => g.list[i].name);
    if (!(S.gExclude && names.length)) { els.wheelPicked.innerHTML = ''; return; }
    els.wheelPicked.innerHTML = `<span class="rk-empty">뽑힌 모둠 ${names.length}개:</span>` +
      names.map((n) => `<span class="rk-chip">${CT.esc(n)}</span>`).join('') +
      ` <button class="rk-chip" data-greset-picked style="border-color:#F3C0B8;color:#C24A3C">↺ 지명 초기화</button>`;
  }
  function resetGroupPicked(silent) {
    S.gPicked = []; savePrefs();
    if (!silent) CT.toast('뽑은 모둠을 모두 되돌렸어요');
    if (S.status === 'idle') { resetToIdle(); return; }
    syncGExcludeBtn(); renderGroupPickedUI(); updateButtons();
  }
  /* 정글 드롭 출전 학생(필터 적용) + 지명 초기화 칩 */
  function dropPoolItems() {
    const stus = students();
    return personalPool().map((i) => ({ idx: i, num: i + 1, name: CT.studentLabel(i, stus[i]) }));
  }
  function syncDropPicked() {
    const n = S.picked.length;
    const show = S.mode === 'person' && S.exclude && n > 0;
    [els.dropPickedReset, els.cdPickedReset].forEach((btn) => {
      if (!btn) return;
      btn.hidden = !show;
      btn.textContent = `↺ 지명 ${n}명 초기화`;
    });
  }
  function syncDropPool() {
    if (!CT.dropGame) return;
    let pool = dropPoolItems();
    if (!pool.length && S.exclude && personalPool(true).length) {
      S.picked = []; savePrefs();
      CT.toast('모두 뽑았어요! 지명 목록을 새로 시작할게요');
      pool = dropPoolItems();
    }
    CT.dropGame.setPool(pool, badgeText());
    syncDropPicked();
  }
  function syncGroupPick() {
    const n = CT.getGroups().count;
    const bars = [];
    if (els.groupPick) {
      const showRace = S.mode === 'draw' && isRaceTheme(S.theme);
      els.groupPick.hidden = !showRace;
      if (showRace) bars.push(els.groupPick);
    }
    if (els.groupPickW) {
      const showWheel = S.mode === 'draw' && S.theme === 'wheel';
      els.groupPickW.hidden = !showWheel;
      if (showWheel) bars.push(els.groupPickW);
    }
    bars.forEach((bar) => {
      bar.querySelectorAll('[data-gc]').forEach((b) => {
        const on = Number(b.dataset.gc) === n;
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
        b.disabled = S.status !== 'idle';
      });
      bar.classList.toggle('is-off', S.status !== 'idle');
    });
  }
  function setGroupCount(n) {
    if (S.status !== 'idle') return;
    const g = CT.getGroups();
    if (g.count === n) { CT.audio.tick(); return; }
    g.count = n; CT.saveGroups(g); CT.audio.pop();
    pruneGroupPicked();
    resetToIdle();
  }
  function setSay(txt) { els.say.textContent = txt; }
  function setRanks(html) { els.ranks.innerHTML = html; }
  function rankChip(rank, label, cls) { return `<span class="rk-chip ${cls || ''}"><b>${rank}위</b>${CT.esc(label)}</span>`; }
  function nameOf(i, stus) { return CT.studentLabel(i, stus[i]); }

  function renderPickedUI() {
    if (S.mode !== 'person' || !els.wheelPicked) return;
    const stus = students();
    const names = S.picked.filter((i) => i < stus.length).map((i) => `${i + 1} ${nameOf(i, stus)}`);
    els.wheelPicked.innerHTML = S.exclude && names.length
      ? `<span class="rk-empty">뽑힌 학생 ${names.length}명:</span>` + names.map((n) => `<span class="rk-chip">${CT.esc(n)}</span>`).join('') +
        ` <button class="rk-chip" data-reset-picked style="border-color:#F3C0B8;color:#C24A3C">↺ 지명 초기화</button>`
      : '';
  }
  function resetPicked() {
    S.picked = []; savePrefs();
    CT.toast('지명한 학생을 모두 되돌렸어요');
    if (S.status === 'idle') { resetToIdle(); return; }
    syncExcludeBtn();
    if (els.drBadge) els.drBadge.textContent = badgeText();
    syncDropPicked(); renderPickedUI();
  }

  /* ═════════ 달리기 (정면 · 위→아래 세로 레인) ═════════ */
  function buildRacers() {
    S.groups = CT.getGroups();
    const kind = themeKind();
    const base = { p: 0, prevP: 0, T: 0, profile: null, finished: false, finishPos: 0, el: null, lastDust: 0, sprH: 0, sprW: 0, cx: 0, feetY: 0, d: 0, coast: 0, coastMax: 0 };
    S.candidates = null;
    const count = S.groups.count;
    const chars = pickChars(kind, count);
    S.racers = [];
    for (let i = 0; i < count; i++) {
      const grp = S.groups.list[i]; const ch = charOf(chars[i]);
      S.racers.push(Object.assign({}, base, { gIdx: i, num: i + 1, name: grp.name, tag: grp.name, charId: ch.id, chName: ch.name, tc: ch.tc, tt: ch.tt }));
    }
  }

  function renderLanes() {
    if (!els.runners) return;
    els.runners.innerHTML = S.racers.map((r, i) => {
      const ch = charOf(r.charId);
      const tagTxt = r.tag;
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
          <div class="runner-badge" aria-hidden="true"></div>
          <div class="runner-pop" aria-hidden="true"><span>⚡ 대역전!</span></div>
        </div>
      </div>`;
    }).join('');
    S.racers.forEach((r, i) => { r.el = els.runners.querySelector(`.runner[data-g="${i}"]`); });
  }

  function positionFrame() {
    if (!els.raceArena || !els.arenaTop) return;
    const ar = els.raceArena.getBoundingClientRect();
    const tb = els.arenaTop.getBoundingClientRect();
    let y = Math.max(0, tb.bottom - ar.top - els.raceArena.clientTop) + 10;
    const gpShow = S.mode === 'draw' && isRaceTheme(S.theme);
    if (els.groupPick) {
      els.groupPick.hidden = !gpShow;
      if (gpShow) { els.groupPick.style.top = Math.round(y) + 'px'; y += els.groupPick.offsetHeight + 10; }
    }
    els.track.style.top = Math.round(y) + 'px';
  }

  /* ───────── 100m 월드(배경 트랙) + 거리 표식 + 스크롤 카메라 ───────── */
  /* ───────── 100m 월드(배경 트랙) + 거리 표식 + 스크롤 카메라 ───────── */
  function worldHtml(g) {
    const { ppm, dMin } = g;
    const y = (d) => ((d - dMin) * ppm).toFixed(1);
    const isCar = S.theme === 'car';
    let h = `<div class="pk-wverge l"></div><div class="pk-wverge r"></div>`;
    /* 5m마다 가로 점선(10m마다 굵게) — 카메라와 함께 위로 흘러간다 */
    for (let d = DASH_EVERY; d < RACE_M; d += DASH_EVERY) {
      h += `<div class="pk-wline${d % 10 === 0 ? ' major' : ''}" style="top:${y(d)}px"></div>`;
    }
    /* 출발선 */
    h += `<div class="pk-wsline" style="top:${y(0)}px"></div>`;
    /* 체커기 결승선 — 입체 광택 체커 리본 + 양옆 체커 깃발 */
    const fh = Math.round(CT.clamp(ppm * 2.3, 28, 64));
    const finTop = ((RACE_M - dMin) * ppm - fh / 2).toFixed(1);
    h += `<div class="pk-wfflag l" style="top:${finTop}px"></div><div class="pk-wfflag r" style="top:${finTop}px"></div>`;
    h += `<div class="pk-wfinish" style="top:${finTop}px;height:${fh}px"><i class="pk-wribbon"></i><i class="pk-wfinline"></i></div>`;
    /* 양옆 풍경 — 월드와 함께 위로 흐른다 (일러스트 스프라이트) */
    const deco = (cls, side, d, extra) => `<i class="pk-wdeco ${cls} ${side}" style="top:${y(d)}px${extra || ''}"></i>`;
    if (isCar) {
      const cols = ['#F26D5B', '#F6B23E', '#4F95E8', '#5FB86A', '#E87BA4', '#8B5CD6'];
      [4, 20, 35, 49, 63, 77, 90].forEach((d, i) => { h += deco('banner', i % 2 ? 'r' : 'l', d); });
      [11, 27, 44, 61, 78, 95].forEach((d, i) => { h += deco('tire', i % 2 ? 'l' : 'r', d); });
      [7, 14, 24, 32, 41, 52, 59, 68, 74, 83, 88, 97, 2, -5, -9].forEach((d, i) => { h += deco('cone', i % 2 ? 'r' : 'l', d); });
      [17, 40, 58, 71, 86, 93, -2].forEach((d, i) => { h += deco('flag', i % 2 ? 'r' : 'l', d, `;--c:${cols[i % cols.length]}`); });
    } else {
      [6, 27, 48, 69, 90].forEach((d, i) => { h += deco('tree', i % 2 ? 'r' : 'l', d); });
      [2, 15, 28, 41, 54, 67, 80, 93].forEach((d, i) => { h += deco('bush', i % 2 ? 'r' : 'l', d); });
      [4, 10, 16, 22, 28, 34, 40, 46, 52, 58, 64, 70, 76, 82, 88, 94, 99].forEach((d, i) => { h += deco('flowers', i % 2 ? 'l' : 'r', d); });
      [9, 25, 41, 57, 73, 89].forEach((d, i) => { h += deco('bunting', i % 2 ? 'r' : 'l', d); });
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
    const vergeW = CT.clamp(Math.round(tw * 0.058), 18, 78);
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
    els.runners.style.setProperty('--lw', laneW.toFixed(2) + 'px');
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
    els.runners.style.setProperty('--tag-h', tagH.toFixed(1) + 'px');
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
    els.liveTxt.textContent = '출발을 기다리는 중!';
    setSay('📣 모둠 수를 고르고 🏁 출발! 을 눌러요!');
    setRanks(`<span class="rk-empty">${S.racers.length}개 모둠이 출발선에 섰어요 · 풍선 번호 = 모둠 번호</span>`);
  }

  function applyThemeView() {
    const person = S.mode === 'person';
    const pg = person ? S.personGame : '';
    const isCard = person && pg === 'wheel';
    const isDrop = person && pg === 'drop';
    const isUdang = person && pg === 'udang';
    const race = S.mode === 'draw' && isRaceTheme(S.theme);
    const wheel = S.mode === 'draw' && S.theme === 'wheel';
    els.raceArena.hidden = !race;
    els.dropArena.hidden = !isDrop;
    if (els.cardArena) els.cardArena.hidden = !isCard;
    if (els.udangArena) els.udangArena.hidden = !isUdang;
    els.wheelArena.hidden = !wheel;
    if (els.bottom) els.bottom.hidden = isDrop || isUdang || isCard;
    if (els.filter) els.filter.hidden = !person;
    if (isUdang) {
      syncTopButtons(); syncExcludeBtn(); updateButtons();
      syncUdCopy(); udangLoad();
      return;
    }
    udangUnload();
    if (isDrop) {
      syncTopButtons(); syncExcludeBtn(); updateButtons();
      syncDropPool();
      if (CT.dropGame) CT.dropGame.onShow();
      return;
    }
    if (isCard) {
      syncTopButtons(); syncExcludeBtn(); updateButtons();
      cardBuild(); cardIdleUI();
      syncDropPicked();
      return;
    }
    if (race) {
      els.live.hidden = false;
      els.raceArena.classList.toggle('car', S.theme === 'car');
      syncGroupPick();
      buildRacers(); renderLanes();
      layoutRace();
      renderRaceIdleUI();
    } else {
      /* 룰렛 — 모둠 뽑기 */
      pruneGroupPicked();
      buildWheelItems();
      applyWheelIdleView();
      setSay('📣 룰렛을 돌려 오늘의 발표 모둠을 뽑아요!');
      setRanks('<span class="rk-empty">룰렛을 돌리면 1개 모둠이 뽑혀요</span>');
    }
    syncExcludeBtn(); syncGroupPick(); syncTopButtons(); updateButtons();
  }

  /* ═════════ ✨ 개인 뽑기 — 이름 카드 (v1.4.0) ═════════ */
  function cardPool() {
    const stus = students();
    return personalPool().map((i) => ({ idx: i, num: i + 1, name: CT.studentLabel(i, stus[i]) }));
  }
  /* 카드 수와 무대 비율에 맞춰 열 수를 정한다 — 카드가 지나치게 세로로 길거나 가로로 넓지 않게 */
  function cardColsFor(n, w, h) {
    if (n <= 4) return Math.max(1, n);
    const W = Math.max(60, Math.min(w, 1120)), H = Math.max(60, h);
    let best = null;
    for (let c = 1; c <= Math.min(10, n); c++) {
      const r = Math.ceil(n / c);
      const cw = W / c, ch = H / r;
      const score = Math.abs(Math.log((ch / cw) / 0.9)) + ((c * r - n) / (c * r)) * 2.5;
      if (!best || score < best.score) best = { c, score };
    }
    return best ? best.c : Math.min(6, n);
  }
  function cardLayout() {
    if (!els.cdGrid) return;
    const n = S.card.items.length;
    if (!n) return;
    const w = els.cdGrid.clientWidth || els.cdStage.clientWidth, h = els.cdGrid.clientHeight || els.cdStage.clientHeight;
    if (w < 10 || h < 10) return;
    const cols = cardColsFor(n, w, h);
    const rows = Math.max(1, Math.ceil(n / cols));
    els.cdGrid.style.setProperty('--cdc', String(cols));
    els.cdGrid.style.setProperty('--cdr', String(rows));
    const gap = w < 540 ? 7 : 11;
    const cw = (Math.min(w, 1120) - gap * (cols - 1)) / cols;
    const ch = (h - gap * (rows - 1)) / rows;
    const fs = CT.clamp(Math.min(cw * 0.34, ch * 0.36), 12, 46);
    els.cdGrid.style.setProperty('--cdf', fs.toFixed(1) + 'px');
    /* v1.5.0: 맨 아래 줄·맨 끝 열 카드가 당첨돼 확대돼도 컨테이너 밖으로 잘리지 않도록
       가장자리 카드는 안쪽(가운데)을 기준으로 커지게 transform-origin 을 잡는다. */
    const cards = els.cdGrid.querySelectorAll('.cd-card');
    for (let k = 0; k < cards.length; k++) {
      const col = k % cols, row = Math.floor(k / cols);
      const ox = cols === 1 ? '50%' : col === 0 ? '0%' : (col === cols - 1 ? '100%' : '50%');
      const oy = rows === 1 ? '50%' : row === 0 ? '0%' : (row === rows - 1 ? '100%' : '50%');
      cards[k].style.transformOrigin = ox + ' ' + oy;
    }
  }
  /* 카드 뒷면 — 초등학생 눈높이의 귀여운 파스텔 카드 뒷면 (v1.4.0 r2: 화투 이모지 제거)
     크림·연하늘·버터 파스텔 바탕 + 점선 스티치 + 반짝이·하트·별과 분홍 물음표 배지 */
  const CARD_BACK_ART = '<svg viewBox="0 0 100 100" aria-hidden="true">' +
    '<circle cx="50" cy="50" r="31" fill="#FFFFFF" stroke="#FFD46E" stroke-width="3.4"/>' +
    '<circle cx="50" cy="50" r="23.5" fill="#FFF6D2"/>' +
    '<path d="M39.5 43 C39.5 27.5 60.5 27.5 60.5 43.5 C60.5 51.5 50 51 50 57.5" fill="none" stroke="#F2749F" stroke-width="7.2" stroke-linecap="round" stroke-linejoin="round"/>' +
    '<circle cx="50" cy="68" r="4.2" fill="#F2749F"/>' +
    '<path d="M18.5 17.5 l2.5 5 5 2.5 -5 2.5 -2.5 5 -2.5 -5 -5 -2.5 5 -2.5z" fill="#FFC94D"/>' +
    '<path d="M82 14.5 l1.7 3.4 3.4 1.7 -3.4 1.7 -1.7 3.4 -1.7 -3.4 -3.4 -1.7 3.4 -1.7z" fill="#7EC5F5"/>' +
    '<path d="M85 71 c-2.7-2.4-7-0.8-7 2.7 0 3.4 7 7 7 7 s7-3.6 7-7 c0-3.5-4.3-5.1-7-2.7z" fill="#FF9CC2"/>' +
    '<path d="M16.5 66 l1.9 3.7 3.7 1.9 -3.7 1.9 -1.9 3.7 -1.9 -3.7 -3.7 -1.9 3.7 -1.9z" fill="#FFD46E"/>' +
    '</svg>';
  function cardBuild() {
    if (!els.cdGrid) return;
    S.card.items = cardPool();
    S.card.winner = null;
    if (!S.card.items.length) {
      els.cdGrid.innerHTML = '<div class="cd-empty">🙋 이 조건에 맞는 학생이 없어요</div>';
      return;
    }
    els.cdGrid.style.setProperty('--cdc', String(cardColsFor(S.card.items.length, els.cdGrid.clientWidth || 1120, els.cdGrid.clientHeight || 600)));
    els.cdGrid.innerHTML = S.card.items.map((it, k) => {
      const col = STUDENT_COLORS[k % STUDENT_COLORS.length];
      return `<div class="cd-card" data-k="${k}" style="--cc:${col}">\n        <div class="cd-card-in">\n          <div class="cd-face cd-back"><span class="cd-back-art">${CARD_BACK_ART}</span></div>\n          <div class="cd-face cd-front"><span class="cd-crown">👑</span><b class="cd-num">${it.num}</b><span class="cd-name">${CT.esc(it.name)}</span></div>\n        </div>\n      </div>`;
    }).join('');
    requestAnimationFrame(cardLayout);
  }
  function cardIdleUI() {
    const ok = S.card.items.length > 0;
    if (els.cdLiveTxt) els.cdLiveTxt.textContent = ok ? '카드를 뽑아 볼까요?' : '조건에 맞는 학생이 없어요';
    if (els.cdSay) els.cdSay.textContent = ok ? '📣 카드 뽑기 를 누르면 이름 카드가 샤샤샥 섞이고 한 장이 짠 뒤집혀요!' : '🙋 이 조건에 맞는 학생이 없어요 — 필터나 성별 설정을 확인해 주세요!';
    els.cdSay && els.cdSay.classList.remove('on');
  }
  function cardSyncFront(k, it) {
    const el = els.cdGrid.querySelector(`.cd-card[data-k="${k}"]`); if (!el) return null;
    const nm = el.querySelector('.cd-num'), nf = el.querySelector('.cd-name');
    if (nm) nm.textContent = it.num; if (nf) nf.textContent = it.name;
    return el;
  }
  async function cardDraw() {
    if (S.status !== 'idle' || S.mode !== 'person' || S.personGame !== 'wheel') return;
    CT.audio.unlock();
    let items = cardPool();
    if (!items.length) {
      if (!personalPool(true).length) {
        CT.toast(S.filter === 'M' || S.filter === 'F' ? '성별이 정해진 학생이 없어요 — ⚙️ 설정에서 남/여를 정해 주세요' : '이 조건에 맞는 학생이 없어요');
        return;
      }
      S.picked = []; savePrefs();
      CT.toast('모두 뽑았어요! 지명 목록을 새로 시작할게요');
      syncExcludeBtn();
      items = cardPool();
    }
    if (!items.length) return;
    S.card.items = items;
    cardBuild();
    cardLayout();
    const token = ++S.token;
    S.status = 'running'; updateButtons(); hideResultW(); clearConfetti();
    if (els.cdSay) { els.cdSay.classList.remove('on'); els.cdSay.textContent = '📣 이름 카드를 샤샤샥 섞는 중…'; }
    if (els.cdLiveTxt) els.cdLiveTxt.textContent = '카드를 섞는 중…';
    const cards = Array.from(els.cdGrid.querySelectorAll('.cd-card'));
    const n = items.length;
    cards.forEach((c) => c.classList.add('shake'));
    const shuffleMs = 1500;
    const t0 = performance.now();
    let tickN = 0;
    while (token === S.token) {
      if (performance.now() - t0 >= shuffleMs) break;
      tickN++;
      const showN = Math.max(1, Math.round(n * 0.4));
      const picks = CT.shuffle(cards.map((_, i) => i)).slice(0, showN);
      picks.forEach((k) => {
        const c = cards[k]; const it = items[CT.randInt(0, n - 1)];
        const nm = c.querySelector('.cd-num'), nf = c.querySelector('.cd-name');
        if (nm) nm.textContent = it.num; if (nf) nf.textContent = it.name;
        c.classList.add('peek');
      });
      if (tickN % 2 === 1) { try { CT.audio.wheelTick(); } catch (e) {} }
      await sleep(tickN < 8 ? 95 : 130);
      if (token !== S.token) return;
      picks.forEach((k) => cards[k].classList.remove('peek'));
    }
    if (token !== S.token) return;
    cards.forEach((c) => c.classList.remove('shake'));
    await sleep(230);
    if (token !== S.token) return;
    const winK = CT.randInt(0, n - 1);
    const w = items[winK];
    const winEl = cards[winK];
    if (winEl) {
      const nm = winEl.querySelector('.cd-num'), nf = winEl.querySelector('.cd-name');
      if (nm) nm.textContent = w.num; if (nf) nf.textContent = w.name;
      cards.forEach((c, k) => { if (k !== winK) c.classList.add('dim'); });
      winEl.classList.add('flip', 'win');
    }
    S.status = 'done'; S.card.winner = w; S.winner = { label: w.name, idx: w.idx };
    if (S.exclude && !S.picked.includes(w.idx)) { S.picked.push(w.idx); savePrefs(); }
    try { CT.audio.wheelResolve(); CT.audio.fanfare(); } catch (e) {}
    if (els.cdLiveTxt) els.cdLiveTxt.textContent = `🎉 ${w.num}번 ${w.name}!`;
    if (els.cdSay) { els.cdSay.classList.add('on'); els.cdSay.textContent = `📣 오늘의 발표자는 ${w.num}번 ${w.name} 학생이에요! 박수 짝짝!`; }
    setSay(`📣 오늘의 발표자는 ${w.num}번 ${w.name} 학생이에요! 박수 짝짝!`);
    setRanks(rankChip(1, `${w.num}번 ${w.name}`, 'r1'));
    syncExcludeBtn(); syncDropPicked(); updateButtons();
    if (els.fxCard) confetti(els.fxCard, 150);
  }
  function cardClearTimers() {
    S.card.busy = 0;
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

  /* __DRAMA_BEGIN__ */
  var RACE_DRAMA = (function () {
    const SCN = { A: 0.35, B: 0.35, C: 0.30 };

    let forcedScenario = null;
    function pickScenario(r) {
      if (typeof FORCE_SCN !== 'undefined' && FORCE_SCN) return FORCE_SCN;
      if (forcedScenario) return forcedScenario;
      if (r < SCN.A) return 'A';
      if (r < SCN.A + SCN.B) return 'B';
      return 'C';
    }

    /* Catmull-Rom(일반화 Hermite) 보간 — 부드러운 C1 곡선 */
    function interpCurve(pts, t) {
      const n = pts.length;
      if (t <= pts[0][0]) return pts[0][1];
      if (t >= pts[n - 1][0]) return pts[n - 1][1];
      let i = 0;
      while (i < n - 2 && t > pts[i + 1][0]) i++;
      const p0 = pts[i], p1 = pts[i + 1];
      const pPrev = i > 0 ? pts[i - 1] : null, pNext = i + 2 < n ? pts[i + 2] : null;
      const dt = p1[0] - p0[0];
      const m0 = pPrev ? (p1[1] - pPrev[1]) / (p1[0] - pPrev[0]) : (p1[1] - p0[1]) / dt;
      const m1 = pNext ? (pNext[1] - p0[1]) / (pNext[0] - p0[0]) : (p1[1] - p0[1]) / dt;
      const s = (t - p0[0]) / dt, s2 = s * s, s3 = s2 * s;
      const h00 = 2 * s3 - 3 * s2 + 1, h10 = s3 - 2 * s2 + s, h01 = -2 * s3 + 3 * s2, h11 = s3 - s2;
      return h00 * p0[1] + h10 * dt * m0 + h01 * p1[1] + h11 * dt * m1;
    }

    /* 공용 전진 곡선 F(t): 스타트 대시 → 중반 완급 → 막판 가속 (6.9초에 100m) */
    const VF_KEYS = [[0, 16.2], [0.5, 15.5], [1.0, 14.9], [1.8, 14.5], [2.6, 14.5], [3.4, 14.3], [4.2, 14.4], [5.0, 14.9], [5.6, 15.3], [6.2, 15.6], [6.9, 15.4], [7.5, 15.0], [8.6, 14.8], [9.0, 14.8]];
    const F_TBL_DT = 0.01, F_TBL = [0];
    (function () {
      for (let i = 1; i * F_TBL_DT <= 9.0001; i++) F_TBL.push(F_TBL[i - 1] + interpCurve(VF_KEYS, (i - 0.5) * F_TBL_DT) * F_TBL_DT);
      const ref = F_TBL[Math.round(6.9 / F_TBL_DT)];
      const k = 100 / ref;
      for (let i = 0; i < F_TBL.length; i++) F_TBL[i] *= k;
    })();
    function FAt(t) {
      if (t <= 0) return 0;
      const x = t / F_TBL_DT, i = Math.floor(x);
      if (i >= F_TBL.length - 1) return F_TBL[F_TBL.length - 1] + (t - (F_TBL.length - 1) * F_TBL_DT) * 14.8;
      return F_TBL[i] + (F_TBL[i + 1] - F_TBL[i]) * (x - i);
    }

    /* ───── 시나리오별 '선두와의 간격(m)' 곡선 [t, gap] — gap=0 이면 선두, 두 곡선이 교차하는 순간이 역전! ───── */
    const GAPS = {
      /* A. 🔥 대역전 드라마형 — 초반 2~3명 혼전, 중반 대혼전, 막판 다크호스 대역전 + 반전의 반전 */
      A: {
        W:  [[0,0.2],[0.4,1.0],[0.9,1.8],[1.5,2.5],[2.2,3.2],[3.0,3.6],[3.8,3.9],[4.6,4.0],[5.05,3.95],[5.35,3.35],[5.6,2.55],[5.85,1.6],[6.0,1.0],[6.1,0.25],[6.2,0.0],[6.34,0.0],[6.44,0.22],[6.52,0.4],[6.6,0.26],[6.68,0.04],[6.76,0.0],[6.94,0.0],[7.25,0.3],[8.6,0.4]],
        R2: [[0,0.7],[0.4,1.3],[0.9,1.7],[1.5,1.85],[2.0,1.5],[2.3,0.9],[2.45,0.22],[2.6,0.0],[2.95,0.0],[3.15,0.1],[3.25,0.3],[3.5,0.5],[3.75,0.62],[3.95,0.3],[4.1,0.0],[4.45,0.0],[4.62,0.2],[4.72,0.36],[4.95,0.45],[5.15,0.2],[5.3,0.0],[5.8,0.0],[6.0,0.06],[6.1,0.25],[6.26,0.42],[6.4,0.34],[6.46,0.06],[6.52,0.0],[6.6,0.0],[6.66,0.18],[6.72,0.34],[6.9,0.55],[7.0,0.62],[8.6,0.9]],
        R3: [[0,0.35],[0.4,0.6],[0.8,0.72],[1.0,0.62],[1.1,0.25],[1.25,0.0],[1.55,0.0],[1.72,0.2],[1.9,0.75],[2.3,1.15],[2.75,1.1],[3.05,0.75],[3.3,0.26],[3.45,0.0],[3.75,0.0],[3.93,0.3],[4.2,0.62],[4.5,0.82],[4.68,0.4],[4.78,0.04],[4.95,0.0],[5.08,0.16],[5.2,0.32],[5.45,0.58],[5.75,0.68],[6.05,0.5],[6.4,0.38],[6.75,0.5],[7.0,0.68],[7.3,1.0],[8.6,1.4]],
        P:  [[0,0.0],[0.3,0.0],[0.7,0.0],[0.95,0.08],[1.06,0.34],[1.3,0.68],[1.55,0.72],[1.72,0.42],[1.8,0.04],[1.95,0.0],[2.3,0.0],[2.45,0.2],[2.7,0.62],[3.1,1.15],[3.6,1.75],[4.2,2.3],[5.0,2.7],[5.8,2.9],[6.8,3.0],[7.35,3.1],[8.6,3.4]]
      },
      /* B. ⚡ 엎치락뒤치락 접전형 — 선두가 4~6회 바뀌고 결승선에서 초박빙 포토 피니시 */
      B: {
        W:  [[0,0.7],[0.4,0.95],[0.8,1.05],[1.2,1.1],[1.6,0.95],[1.95,0.62],[2.15,0.3],[2.25,0.06],[2.35,0.0],[2.9,0.0],[3.02,0.15],[3.12,0.32],[3.45,0.42],[3.8,0.36],[4.0,0.16],[4.1,0.02],[4.2,0.0],[4.85,0.0],[4.98,0.14],[5.08,0.28],[5.4,0.34],[5.9,0.36],[6.2,0.42],[6.36,0.3],[6.46,0.1],[6.55,0.0],[6.72,0.0],[6.95,0.0],[8.6,0.0]],
        R2: [[0,0.75],[0.4,1.0],[0.8,1.1],[1.2,1.0],[1.8,0.85],[2.3,0.72],[2.8,0.5],[3.0,0.24],[3.1,0.06],[3.2,0.0],[3.8,0.0],[3.98,0.16],[4.08,0.3],[4.4,0.36],[4.85,0.3],[4.98,0.12],[5.1,0.0],[5.5,0.0],[6.0,0.0],[6.3,0.08],[6.42,0.26],[6.55,0.42],[6.9,0.55],[7.05,0.6],[8.6,0.95]],
        R3: [[0,0.5],[0.4,0.62],[0.8,0.58],[1.0,0.32],[1.08,0.06],[1.2,0.0],[1.7,0.0],[2.1,0.25],[2.3,0.5],[2.8,0.62],[3.3,0.55],[3.9,0.42],[4.5,0.38],[5.0,0.42],[5.5,0.5],[6.0,0.58],[6.4,0.62],[6.9,0.72],[7.25,0.95],[8.6,1.4]],
        P:  [[0,0.0],[0.4,0.0],[0.8,0.0],[1.0,0.05],[1.1,0.3],[1.4,0.65],[1.8,0.9],[2.2,1.05],[2.8,1.3],[3.5,1.8],[4.2,2.3],[5.0,2.6],[6.0,2.85],[6.9,3.0],[7.6,3.1],[8.6,3.3]]
      },
      /* C. 👑 초반 1등 → 중반 엎치락뒤치락 → 막판 역전 우승 — 초반 치고 나간 1위가 독주하지 않고
         중반(25~80% 구간)에 두 번(라이벌 2명에게) 1위를 내줬다가 막판에 다시 1등을 되찾아 골인한다. */
      C: {
        W:  [[0,0.0],[1.45,0.0],[1.62,0.16],[1.8,0.34],[2.35,0.36],[2.55,0.2],[2.75,0.0],[3.8,0.0],[3.98,0.16],[4.15,0.3],[4.85,0.32],[5.05,0.16],[5.25,0.0],[6.4,0.0],[6.9,0.0],[7.3,0.0],[8.6,0.0]],
        R2: [[0,0.55],[0.6,0.52],[1.1,0.4],[1.4,0.16],[1.6,0.03],[1.75,0.0],[2.35,0.0],[2.55,0.14],[2.75,0.3],[3.6,0.32],[3.8,0.3],[4.0,0.34],[4.25,0.42],[4.9,0.44],[5.1,0.42],[5.3,0.5],[5.9,0.52],[6.5,0.55],[6.9,0.55],[7.3,0.56],[8.6,0.85]],
        R3: [[0,0.45],[0.5,0.5],[1.2,0.5],[2.0,0.45],[2.8,0.4],[3.5,0.42],[3.8,0.24],[4.0,0.0],[4.85,0.0],[5.05,0.12],[5.25,0.22],[6.0,0.24],[6.5,0.3],[7.05,0.45],[7.5,0.65],[8.6,1.1]],
        P:  [[0,0.55],[0.4,0.6],[0.9,0.7],[1.4,0.9],[2.1,1.3],[2.9,1.75],[3.8,2.05],[4.8,2.3],[5.8,2.45],[6.8,2.55],[7.5,2.8],[8.6,3.1]]
      }
    };
    /* B 변형 4회용 (W가 4.05초 이후 선두 유지, R2가 바짝 추격) */
    GAPS.B4 = {
      W: GAPS.B.W.slice(0, 16).concat([[4.85,0.0],[4.98,0.0],[5.08,0.0],[5.4,0.0],[5.9,0.0],[6.2,0.0],[6.4,0.0],[6.6,0.0],[6.9,0.0],[8.6,0.0]]),
      R2: [[0,0.75],[0.4,1.0],[0.8,1.1],[1.2,1.0],[1.8,0.85],[2.3,0.72],[2.8,0.5],[3.0,0.24],[3.1,0.06],[3.2,0.0],[3.8,0.0],[3.98,0.16],[4.08,0.3],[4.4,0.36],[4.85,0.36],[4.98,0.38],[5.1,0.36],[5.5,0.36],[6.0,0.42],[6.3,0.5],[6.42,0.5],[6.55,0.5],[6.9,0.5],[7.05,0.52],[8.6,0.85]],
      R3: GAPS.B.R3, P: GAPS.B.P
    };
    /* B 변형 5회용 (P가 선두 없이 뒤에서 시작) */
    GAPS.B5 = {
      W: GAPS.B.W, R2: GAPS.B.R2,
      R3: [[0,0.05],[0.25,0.18],[0.5,0.4],[0.8,0.55],[1.0,0.32],[1.08,0.06],[1.2,0.0],[1.7,0.0],[2.1,0.25],[2.3,0.5],[2.8,0.62],[3.3,0.55],[3.9,0.42],[4.5,0.38],[5.0,0.42],[5.5,0.5],[6.0,0.58],[6.4,0.62],[6.9,0.72],[7.25,0.95],[8.6,1.4]],
      P: [[0,0.82],[0.4,0.88],[0.8,0.98],[1.0,0.9],[1.2,0.82],[1.5,0.86],[1.8,0.92],[2.2,1.05],[2.8,1.3],[3.5,1.8],[4.2,2.3],[5.0,2.6],[6.0,2.85],[6.9,3.0],[7.6,3.1],[8.6,3.3]]
    };
    /* C: 초반 스타터가 잠깐(0.6초) 앞서다가 우승자에게 자리를 내주고, 그 뒤로도 두 번 더 엎치락뒤치락하는 변형 */
    GAPS.C1 = {
      W:  [[0,0.42],[0.3,0.4],[0.55,0.24],[0.75,0.08],[0.9,0.0],[2.05,0.0],[2.25,0.16],[2.45,0.32],[3.0,0.34],[3.2,0.18],[3.4,0.0],[4.25,0.0],[4.45,0.14],[4.65,0.28],[5.25,0.3],[5.45,0.14],[5.65,0.0],[6.4,0.0],[6.9,0.0],[7.3,0.0],[8.6,0.0]],
      R2: [[0,0.5],[0.6,0.52],[1.2,0.44],[1.75,0.2],[2.0,0.04],[2.15,0.0],[2.9,0.0],[3.1,0.14],[3.3,0.3],[4.0,0.32],[4.25,0.3],[4.45,0.34],[4.7,0.42],[5.3,0.44],[5.5,0.42],[5.7,0.5],[6.3,0.52],[6.9,0.55],[7.3,0.56],[8.6,0.85]],
      R3: [[0,0.36],[0.4,0.44],[1.0,0.5],[1.7,0.46],[2.3,0.4],[3.0,0.42],[3.6,0.44],[4.1,0.3],[4.3,0.12],[4.5,0.0],[5.2,0.0],[5.4,0.12],[5.6,0.22],[6.2,0.24],[6.5,0.3],[7.05,0.45],[7.5,0.65],[8.6,1.1]],
      P:  [[0,0.0],[0.35,0.0],[0.6,0.08],[0.85,0.3],[1.1,0.62],[1.5,1.0],[2.1,1.45],[2.9,1.85],[3.8,2.15],[4.8,2.4],[5.8,2.5],[6.8,2.6],[7.5,2.8],[8.6,3.1]]
    };

    function fillerGap(fi, rnd) {
      const start = 1.25 + fi * 0.55 + rnd(-0.12, 0.12);
      const wob = () => rnd(-0.25, 0.25);
      return [[0, start * 0.5],[0.5, start * 0.8],[1.2, start + wob()],[2.0, start + 0.35 + wob()],[3.0, start + 0.7 + wob()],[4.0, start + 1.0 + wob()],[5.0, start + 1.25 + wob()],[6.0, start + 1.5 + wob()],[7.0, start + 1.75 + wob()],[8.0, start + 2.0 + wob()],[8.6, start + 2.1]];
    }

    const EVENTS = {
      A: {
        W:  [{ a: 5.05, b: 8.6, kind: 'sprint' }],
        R2: [{ a: 2.14, b: 2.98, kind: 'chase' }, { a: 5.02, b: 5.5, kind: 'chase' }, { a: 6.14, b: 6.72, kind: 'sprint' }],
        R3: [{ a: 0.86, b: 1.5, kind: 'start' }, { a: 1.72, b: 2.02, kind: 'stumble' }, { a: 2.7, b: 3.45, kind: 'chase' }, { a: 3.9, b: 4.48, kind: 'hide' }, { a: 4.58, b: 4.95, kind: 'chase' }, { a: 5.58, b: 7.35, kind: 'sprint' }],
        P:  [{ a: 0, b: 0.82, kind: 'start' }, { a: 1.02, b: 1.32, kind: 'stumble' }]
      },
      B: {
        W:  [{ a: 2.12, b: 2.95, kind: 'chase' }, { a: 4.02, b: 4.82, kind: 'chase' }, { a: 6.34, b: 7.2, kind: 'sprint' }],
        R2: [{ a: 2.98, b: 3.8, kind: 'chase' }, { a: 4.94, b: 5.7, kind: 'chase' }, { a: 6.38, b: 7.25, kind: 'sprint' }],
        R3: [{ a: 1.02, b: 1.78, kind: 'start' }, { a: 2.72, b: 3.3, kind: 'hide' }, { a: 5.9, b: 7.25, kind: 'sprint' }],
        P:  [{ a: 0, b: 0.75, kind: 'start' }, { a: 1.02, b: 1.38, kind: 'stumble' }]
      },
      B5: {
        W:  [{ a: 2.12, b: 2.95, kind: 'chase' }, { a: 4.02, b: 4.82, kind: 'chase' }, { a: 6.34, b: 7.2, kind: 'sprint' }],
        R2: [{ a: 2.98, b: 3.8, kind: 'chase' }, { a: 4.94, b: 5.7, kind: 'chase' }, { a: 6.38, b: 7.25, kind: 'sprint' }],
        R3: [{ a: 0, b: 1.78, kind: 'start' }, { a: 2.72, b: 3.3, kind: 'hide' }, { a: 5.9, b: 7.25, kind: 'sprint' }],
        P:  [{ a: 1.02, b: 1.38, kind: 'stumble' }]
      },
      B4: {
        W:  [{ a: 2.12, b: 2.95, kind: 'chase' }, { a: 4.02, b: 4.82, kind: 'chase' }, { a: 5.9, b: 7.2, kind: 'sprint' }],
        R2: [{ a: 2.98, b: 3.8, kind: 'chase' }, { a: 4.94, b: 5.7, kind: 'chase' }, { a: 6.0, b: 7.25, kind: 'sprint' }],
        R3: [{ a: 1.02, b: 1.78, kind: 'start' }, { a: 2.72, b: 3.3, kind: 'hide' }, { a: 5.9, b: 7.25, kind: 'sprint' }],
        P:  [{ a: 0, b: 0.75, kind: 'start' }, { a: 1.02, b: 1.38, kind: 'stumble' }]
      },
      C: {
        W:  [{ a: 0, b: 0.85, kind: 'start' }, { a: 2.45, b: 2.85, kind: 'chase' }, { a: 4.85, b: 5.3, kind: 'chase' }, { a: 6.2, b: 7.4, kind: 'sprint' }],
        R2: [{ a: 0.9, b: 1.6, kind: 'chase' }, { a: 3.6, b: 4.1, kind: 'chase' }, { a: 6.15, b: 7.4, kind: 'sprint' }],
        R3: [{ a: 3.35, b: 4.05, kind: 'chase' }, { a: 5.5, b: 7.4, kind: 'sprint' }],
        P:  [{ a: 0, b: 0.5, kind: 'start' }]
      },
      C1: {
        W:  [{ a: 0.55, b: 1.25, kind: 'chase' }, { a: 2.05, b: 2.45, kind: 'chase' }, { a: 4.25, b: 4.7, kind: 'chase' }, { a: 6.2, b: 7.4, kind: 'sprint' }],
        R2: [{ a: 1.6, b: 2.15, kind: 'chase' }, { a: 3.95, b: 4.45, kind: 'chase' }, { a: 6.15, b: 7.4, kind: 'sprint' }],
        R3: [{ a: 3.9, b: 4.5, kind: 'chase' }, { a: 5.5, b: 7.4, kind: 'sprint' }],
        P:  [{ a: 0, b: 0.55, kind: 'start' }]
      }
    };

    /* 프로필: D(t) = k·(F(t) − gap(t)) — 100m에 먼저 닿는 순간이 결승 시각 T (자동 산출) */
    function buildProfile(gaps, ev, k) {
      const gAt = (t) => Math.max(0, interpCurve(gaps, t));
      const dAt = (t) => Math.max(0, k * (FAt(t) - gAt(t)));
      /* 0.002초 간격 표로 결승 시각 T와 p(t)를 구한다 */
      const DT = 0.002, MAXT = 8.6, tbl = [0];
      let T = MAXT;
      for (let i = 1; i * DT <= MAXT + 1e-9; i++) {
        const d = dAt(i * DT);
        const prev = tbl[i - 1];
        tbl.push(Math.max(prev, d));            // 단조 보장
        if (T === MAXT && d >= 100) T = i * DT;
      }
      const rawT = dAt(T);
      const pAt = (t) => {
        if (t <= 0) return 0; if (t >= T) return 1;
        const v = dAt(t) / 100;
        return v < 0 ? 0 : (v > 1 ? 1 : v);
      };
      const T_ = T;
      const stateAt = (t) => {
        let boost = false, sprint = false, stumble = false, badge = '', bcls = '';
        for (const e of ev) {
          if (t < e.a || t > e.b) continue;
          if (e.kind === 'start') { boost = true; if (!bcls || bcls === 'start') { badge = '⚡ 스타트 부스트'; bcls = 'start'; } }
          else if (e.kind === 'chase') { boost = true; if (!bcls || bcls === 'start' || bcls === 'chase') { badge = '🚀 추격 부스터!'; bcls = 'chase'; } }
          else if (e.kind === 'stumble') { stumble = true; if (bcls !== 'sprint') { badge = '💨 주춤!'; bcls = 'stumble'; } }
          else if (e.kind === 'hide') { stumble = true; if (bcls !== 'sprint') { badge = '💦 숨 고르기'; bcls = 'hide'; } }
          else if (e.kind === 'sprint') { sprint = true; badge = '🔥 막판 스퍼트!!'; bcls = 'sprint'; }
        }
        const h = 0.02;
        const t0 = Math.max(0, t - h), t1 = Math.min(T_, t + h);
        const slope = (pAt(t1) - pAt(t0)) / Math.max(0.001, t1 - t0);
        return { boost, sprint, stumble, badge, bcls, factor: Math.max(0.15, slope * T_) };
      };
      const events = ev.map((e) => ({ a: e.a, b: e.b, kind: e.kind }));
      return { T, gaps, events, pAt, stateAt };
    }

    /* 역할 순서(목표 순위) — W 1위, R2 2위, R3 3위, P 4위, F4.. 그 뒤 */
    const ROLE_ORDER = ['W', 'R2', 'R3', 'P', 'F4', 'F5', 'F6', 'F7'];

    function makeProfiles(n, rng) {
      const rnd = rng || Math.random;
      const rand = (a, b) => a + rnd() * (b - a);
      const shuffle = (arr) => { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; };
      const scenario = pickScenario(rnd());
      let gset = GAPS[scenario], evset = EVENTS[scenario], variant = scenario;
      if (scenario === 'B') {
        const r = rnd();
        if (r < 0.5) { variant = 'B'; }
        else if (r < 0.8) { variant = 'B5'; gset = GAPS.B5; evset = EVENTS.B5; }
        else { variant = 'B4'; gset = GAPS.B4; evset = EVENTS.B4; }
      } else if (scenario === 'C') {
        const r = rnd();
        if (variant === 'C' && r < 0.5) { variant = 'C1'; gset = GAPS.C1; evset = EVENTS.C1; }
      }
      const roles = ROLE_ORDER.slice(0, n);
      const roleOf = shuffle(roles.slice());          // 레이서 idx → 역할 (완전 무작위)
      const jit = rand(-0.05, 0.05);                  // 역전 시각 지터
      const stretch = rand(0.985, 1.02);
      const k = rand(0.994, 1.013);                   // 전체 속도 지터 → 우승 기록 6.82~6.95초
      const tailF = { R2: rand(1.0, 1.95) };
      const g3extra = rand(0.62, 1.22);               // 2·3위 사이 간격(m) → 0.04~0.09초
      const profs = new Array(n);
      for (let ri = 0; ri < n; ri++) {
        const role = roleOf[ri];
        let gaps, ev;
        if (role[0] === 'F') {
          gaps = fillerGap(Number(role.slice(1)) - 4, rand);
          ev = [];
        } else {
          gaps = gset[role].map((p) => {
            const amp = p[1] <= 0.01 ? 0 : rand(-0.04, 0.04) * Math.min(1, p[1] / 0.5);
            const tt = p[0] === 0 ? 0 : Math.max(0.01, p[0] * stretch + (p[0] > 0.3 && p[0] < 8.4 ? jit : 0));
            let g = Math.max(0, p[1] + amp);
            if (tailF[role] && p[0] >= 6.5 && g > 0.02) g *= tailF[role];
            return [tt, g];
          });
          if (role === 'R3') {
            /* 3위는 2위보다 결승선에서 g3extra만큼 더 뒤에 → 2·3위 차이 0.04~0.09초 */
            const g2 = Math.max(0, interpCurve(gset.R2, 6.88)) * tailF.R2;
            const g3 = Math.max(0, interpCurve(gaps, 6.88));
            const delta = Math.max(0.05, g2 + g3extra - g3);
            gaps = gaps.map((p) => p[0] >= 6.35 ? [p[0], p[1] + delta * (p[0] >= 6.8 ? 1 : (p[0] - 6.35) / 0.45)] : p);
          }
          ev = (evset[role] || []).map((e) => ({ a: e.a + jit * 0.6, b: e.b + jit * 0.6, kind: e.kind }));
        }
        profs[ri] = buildProfile(gaps, ev, k);
        profs[ri].role = role; profs[ri].scenario = scenario; profs[ri].variant = variant;
      }
      return { scenario, variant, profiles: profs, roles: roleOf };
    }
    return { makeProfiles, buildProfile, pickScenario, GAPS, EVENTS, interpCurve, FAt };
  })();
  /* __DRAMA_END__ */

  /* 선택된 시나리오의 프로파일 배열 (역할 랜덤 배정) */
  function makeProfiles(n) {
    const out = RACE_DRAMA.makeProfiles(n);
    S.scenario = out.scenario; S.variant = out.variant; S.roles = out.roles;
    return out.profiles;
  }

  async function startRace() {
    if (S.status !== 'idle') return;
    CT.audio.unlock();
    hideResult(); hideResultW(); clearConfetti();
    layoutRace();
    S.status = 'countdown'; updateButtons();
    const token = ++S.token;
    const isCar = S.theme === 'car';
    /* 🏎️ v1.6.0 r4 — 레이싱 엔진음 mp3(4.0초)에는 시동 ‘부릉’ 세 번(0.10·0.81·1.60초)과
       큰 가속(2.37~3.25초 · 피크 3.1초)이 녹음돼 있다. 카운트 ‘3’이 뜨는 순간 재생을 시작해
       세 번의 부릉을 3·2·1 에, 0.77초×3 뒤 ‘출발!’ 위에 가속 피크가 겹치게 맞춘다.
       (기존 640ms 간격을 레이싱만 770ms 로 늘려 엔진 비트에 맞췄다) */
    const stepMs = isCar ? 770 : 640;
    const goWaitMs = isCar ? 1050 : 440;     /* ‘출발!’ 이 화면에 머무는 시간 — 엔진 가속 피크가 끝날 때까지 */
    if (isCar) { try { CT.audio.engineRev(); } catch (e) {} }
    els.liveTxt.textContent = '선수 준비! 곧 출발합니다!';
    setSay('📣 선수 준비! 곧 출발합니다!');
    for (const txt of ['3', '2', '1']) {
      if (token !== S.token) return;
      showCount(txt, false);
      CT.audio.countBeep();
      await sleep(stepMs);
    }
    if (token !== S.token) return;
    showCount('출발!', true);
    if (isCar) {
      /* 🏎️ 큰 가속 피크(재생 2.4~3.3초)가 ‘출발!’ 과 정확히 겹치고, 공회전 여운(3.3~4.0초)은 달리기 BGM 으로 자연히 넘어간다 */
      await sleep(goWaitMs);
      if (token !== S.token) return;
      hideCount();
      try { CT.audio.goGun(); } catch (e) {}
    } else {
      CT.audio.goGun();
      await sleep(goWaitMs);
      if (token !== S.token) return;
      hideCount();
    }
    /* 🏁 출발과 동시에 테마 전용 BGM — 동물 달리기(animal-race.mp3) / 레이싱(car-race.mp3) */
    try { if (isCar) CT.audio.startCarBgm(); else CT.audio.startAnimalBgm(); } catch (e) {}
    runRace(token);
  }

  function onFirstFinish(r) {
    S.winner = r;
    if (r.el) r.el.classList.add('win');
    confetti(els.fx, 170);
    try { CT.audio.stopRaceBgm(); } catch (e) {}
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

  function flashOvertake(leader, now) {
    els.live.classList.remove('overtake');
    void els.live.offsetWidth;
    els.live.classList.add('overtake');
    els.liveTxt.textContent = `🔥 역전! ${leader.tag} 1위!`;
    S.liveFlashUntil = now + 1350;
    clearTimeout(S.overtakeTimer);
    S.overtakeTimer = setTimeout(() => { els.live.classList.remove('overtake'); }, 1350);
  }

  function runRace(token) {
    S.profiles = makeProfiles(S.racers.length);
    S.racers.forEach((r, i) => {
      r.profile = S.profiles[i]; r.T = r.profile.T; r.finished = false; r.finishPos = 0; r.p = 0; r.prevP = 0; r.lastDust = 0; r.d = 0; r.coast = 0; r.coastMax = 0;
      r.badgeKey = null; r.popUntil = 0;
      r.phase = CT.rand(0, 3);
      if (!r.el) return;
      r.el.classList.add('running');
      r.el.classList.remove('finished', 'win', 'boosting', 'slow', 'fast', 'sprinting', 'leader', 'pop');
      const bn = r.el.querySelector('.runner-bounce'); if (bn) bn.style.transform = '';
      const ln = r.el.querySelector('.runner-lean'); if (ln) ln.style.transform = '';
      const bd = r.el.querySelector('.runner-badge'); if (bd) { bd.className = 'runner-badge'; bd.textContent = ''; }
    });
    S.status = 'running'; S.order = []; S.finishCount = 0; S.liveKey = ''; S.leaderIdx = -1; S.raceT = 0;
    S.lastWhooshT = -9; S.liveFlashUntil = 0; S.energyUp = false;
    const raceEndT = S.racers.reduce((m, r) => Math.max(m, r.T || 0), 0.1);
    els.live.classList.remove('overtake');
    clearTimeout(S.overtakeTimer);
    S.boostLvl = 0; S.finView = false; els.track.classList.remove('fin-view');
    resetFx(); updateButtons();
    const start = performance.now(); let last = start;
    const g0 = S.geo; if (!g0) return;
    S.camD = g0.camD0; syncWorld();
    const step = (now) => {
      if (token !== S.token) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000)); last = now;
      const t = (now - start) / 1000; S.raceT = t;
      /* 막판 25% 결승 구간 진입 — BGM 템포·에너지 살짝 업! */
      if (!S.energyUp && t >= raceEndT * 0.75) { S.energyUp = true; try { CT.audio.raceBgm.setEnergy(true); } catch (e) {} }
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
            r.el.classList.remove('running', 'boosting', 'slow', 'fast', 'sprinting', 'pop');
            r.popUntil = 0;
            r.el.classList.add('finished');
            const bn0 = r.el.querySelector('.runner-bounce'); if (bn0) bn0.style.transform = '';
            const ln0 = r.el.querySelector('.runner-lean'); if (ln0) ln0.style.transform = '';
            const bd0 = r.el.querySelector('.runner-badge'); if (bd0) { bd0.className = 'runner-badge'; bd0.textContent = ''; }
            r.badgeKey = '';
          }
          S.order.push(r);
          if (r.finishPos === 1) onFirstFinish(r);
        }
        r.coast = r.finished ? r.coastMax * (1 - Math.exp(-(t - r.T) * 4.2)) : 0;
        r.d = r.p * RACE_M + r.coast;
        if (r.el) {
          if (r.popUntil && now > r.popUntil) { r.popUntil = 0; r.el.classList.remove('pop'); }
          if (!r.finished) {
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
            r.el.classList.toggle('boosting', !!st.boost && t > 0.2);
            r.el.classList.toggle('sprinting', !!st.sprint);
            r.el.classList.toggle('slow', !!st.stumble);
            const bd = r.el.querySelector('.runner-badge');
            if (bd) {
              const bkey = (st.badge || '') + '|' + (st.bcls || '');
              if (r.badgeKey !== bkey) {
                r.badgeKey = bkey;
                bd.className = 'runner-badge';
                if (st.badge) {
                  bd.textContent = st.badge;
                  void bd.offsetWidth;
                  bd.className = 'runner-badge on b-' + st.bcls;
                } else bd.textContent = '';
              }
            }
          }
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
      /* 부스터! 스퍼트! — 달리는 선수 중 부스트·스퍼트가 터지면 카메라 스피드 라인을 살짝 올린다 */
      const turbo = ranked.some((r) => !r.finished && r.st && (r.st.boost || r.st.sprint));
      S.boostLvl += ((turbo ? 1 : 0) - S.boostLvl) * (1 - Math.exp(-dt * 7));
      if (els.speedFx) els.speedFx.style.opacity = (S.boostLvl * 0.9).toFixed(2);
      S.racers.forEach((r) => {
        const prevFeet = r.feetY;
        const feetY = screenY(r.d);
        placeRunner(r, feetY);
        r.speed = Math.abs(feetY - prevFeet) / dt;
        if (r.el && !r.finished && t > 0.05 && now - r.lastDust > ((r.st.boost || r.st.sprint) ? 42 : 78)) {
          r.lastDust = now; emitDust(r, g.tr.env, r.speed);
          if (r.st.boost || r.st.sprint) emitSparks(r);
        }
      });
      const leader = sorted[0];
      const li = leader ? leader.gIdx : -1;
      const key = sorted.map((r) => r.gIdx).join(',');
      if (li !== S.leaderIdx) {
        const hadLeader = S.leaderIdx >= 0;
        S.leaderIdx = li;
        S.racers.forEach((r) => { if (r.el) r.el.classList.toggle('leader', r.gIdx === li); });
        /* 역전 발생! — LIVE 전광판 팝 + 짧은 ‘휙!’ 소리 + 막판이면 ⚡ 대역전 말풍선 */
        if (hadLeader && leader && !leader.finished && t > 0.2) {
          S.liveKey = key;
          flashOvertake(leader, now);
          if (t - S.lastWhooshT > 0.22) { S.lastWhooshT = t; CT.audio.overtake(); }
          setSay(S.mode === 'person' ? `🔥 역전! ${leader.tag} 학생이 1등으로 치고 나왔어요!` : `🔥 역전! ${leader.tag}가 1등으로 치고 나왔어요!`);
          setRanks(sorted.slice(0, 4).map((r, k) => rankChip(k + 1, r.tag, k === 0 ? 'r1' : '')).join(''));
          if ((leader.d >= 68 || t >= 4.9) && leader.el) { leader.el.classList.add('pop'); leader.popUntil = now + 1000; }
        }
      }
      if (key !== S.liveKey && t > 0.12) {
        S.liveKey = key;
        const top = sorted[0];
        if (!(S.liveFlashUntil && now < S.liveFlashUntil)) els.liveTxt.textContent = `1위 ${top.tag}!`;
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
        root.hidden = true; resetToIdle(); wheelGroupPick();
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
    try { CT.audio.stopRaceBgm(); } catch (e) {}
    S.status = 'done'; hideCount(); updateButtons();
    els.live.classList.remove('overtake');
    clearTimeout(S.overtakeTimer); S.liveFlashUntil = 0;
    S.racers.forEach((r) => {
      if (!r.el) return;
      r.el.classList.remove('leader', 'boosting', 'fast', 'slow', 'sprinting', 'pop');
      r.popUntil = 0;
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
    const fs = n <= 6 ? 30 : n <= 8 ? 26 : n <= 12 ? 20 : n <= 20 ? 15.5 : n <= 28 ? 12.5 : 10.5;
    const radial = n > 12;
    items.forEach((it, k) => {
      /* 조각 k의 중심 각도 = -90° + k·seg. 라벨의 기준점(0, -r)은 이미 -90° 방향이므로 rotate(k·seg) */
      const label = it.label.length > 7 ? it.label.slice(0, 7) : it.label;
      if (radial) {
        /* r3: 방사형 라벨 — 글자 회전 중심을 반드시 ‘제자리(0, y)’로 지정한다.
           rotate(flip)만 쓰면 회전 중심이 원판 중심(0,0)이라 24조각처럼 ±90° 돌릴 때
           글자가 반대쪽 반원으로 통째로 옮겨가 서로 겹친다(왼쪽 12조각 비는 버그).
           k·seg(= 위쪽 0°부터 시계 방향)가 0~180°인 오른쪽 반원은 바깥쪽으로,
           180~360°인 왼쪽 반원은 안쪽으로 읽게 뒤집어 거꾸로 보이는 이름 0(읽는 방향 항상 ±90° 이내). */
        const ang = ((k * seg) % 360 + 360) % 360;
        const flip = ang < 180 ? -90 : 90;
        const ry = (-R * 0.62).toFixed(1);
        html += `<g transform="rotate(${k * seg})"><text x="0" y="${ry}" text-anchor="middle" dominant-baseline="middle" font-size="${fs}" font-weight="700" fill="#4A3524" transform="rotate(${flip} 0 ${ry})" font-family="MapoHanareum, sans-serif">${CT.esc(label)}</text></g>`;
      } else {
        html += `<g transform="rotate(${k * seg})"><text x="0" y="${(-R * 0.6).toFixed(1)}" text-anchor="middle" dominant-baseline="middle" font-size="${fs}" font-weight="700" fill="#4A3524" font-family="MapoHanareum, sans-serif">${CT.esc(label)}</text></g>`;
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
      return personalPool().map((i) => ({ label: CT.studentLabel(i, stus[i]), color: STUDENT_COLORS[i % STUDENT_COLORS.length], idx: i }));
    }
    const g = CT.getGroups();
    return groupPool().map((i) => ({ label: g.list[i].name, color: WHEEL_COLORS[i % WHEEL_COLORS.length], idx: i }));
  }
  function buildWheelItems() {
    S.wheel.items = wheelItemsForMode();
    buildWheelSVG(S.wheel.items);
  }
  function applyWheelIdleView() {
    const base = '룰렛을 돌려 모둠을 뽑아요!';
    if (S.status === 'idle') { els.wheelNow.textContent = base; els.wheelLiveTxt.textContent = base; }
    renderPickedUI();
    renderGroupPickedUI();
  }

  function pointerTick(strong, power) {
    const p = els.wheelPointer; if (!p) return;
    p.classList.remove('tick'); void p.offsetWidth; p.classList.add('tick');
    CT.audio.wheelTick(strong ? 1 : power);
  }

  function spinWheel(targetIdx, duration, token) {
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
      /* v1.6.0 r2: 막판 감속 강화 — 앞은 힘차게 빙글빙글, 뒤로 갈수록 지수(2.6)가 완만해져
         마지막 1~2칸은 포인터가 ‘또각 … 또각 … 딸깍’ 하고 한 칸씩 넘어가는 쫄깃한 긴장감을 만든다.
         (기존 4.2 는 60%쯤에서 이미 거의 멈춰 마지막 1초가 정지 화면처럼 보였다) */
      const easeOut = (x) => 1 - Math.pow(1 - x, 2.6);
      const step = (now) => {
        /* v1.6.0 r4: 탭·분류 이동/필터 전환으로 리셋되면(token 이 바뀌면) 회전을 즉시 멈춘다 */
        if (token !== undefined && token !== S.token) { els.wheelWrap.classList.remove('spinning'); svg.style.transform = ''; resolve(); return; }
        const x = Math.min(1, (now - start) / duration);
        const rot = R0 + total * easeOut(x);
        svg.style.transform = `rotate(${rot}deg)`;
        const idx = Math.floor((rot + seg / 2) / seg);
        if (idx !== lastIdx) {
          lastIdx = idx;
          /* 막판(진행 55% 이후)일수록 틱 소리를 조금 더 또렷하고 힘있게 — 남은 칸이 적을수록 강하게 */
          const late = CT.clamp((x - 0.55) / 0.45, 0, 1);
          if (now - lastTick > 42 + late * 26) { lastTick = now; pointerTick(false, 0.5 + late * 0.5); }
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
    const solo = !rows;   // 모둠 뽑기 — 순위 없이 ‘🎉 5모둠!’만 중앙에 크고 깔끔하게
    els.resultW.innerHTML = `<canvas class="res-fx" aria-hidden="true"></canvas>
      <div class="pk-result-card${solo ? ' solo' : ''}" role="dialog" aria-modal="true" aria-label="룰렛 결과">
        <div class="pk-result-top"><span class="pk-result-title">${titleTxt}</span><button class="pk-result-close" type="button" data-rclose aria-label="닫기">✕</button></div>
        <div class="pk-result-hero"><span class="prh-txt">${hero}</span></div>
        ${solo ? '' : `<div class="pk-result-rows">${rows || ''}</div>`}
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
    /* 뽑힌 모둠 제외 ON에서 모둠을 전부 뽑았으면 자동으로 새로 시작 + 안내 */
    if (!S.wheel.items.length && S.gExclude && groupPool(true).length) {
      S.gPicked = []; savePrefs();
      CT.toast('모둠을 모두 뽑았어요! 지명 목록을 새로 시작할게요');
      renderGroupPickedUI(); buildWheelItems();
    }
    if (!S.wheel.items.length) return;
    const token = ++S.token;
    S.status = 'spinning'; updateButtons(); hideResultW(); clearConfetti();
    setSay('📣 룰렛이 빙글빙글 돌아가요…');
    els.wheelLiveTxt.textContent = '룰렛이 돌아가는 중…';
    els.wheelNow.textContent = '빙글빙글…';
    const target = Math.floor(Math.random() * S.wheel.items.length);
    await spinWheel(target, 3600, token);
    if (token !== S.token) return;
    const w = S.wheel.items[target];
    S.status = 'done'; S.winner = { label: w.label, idx: w.idx };
    if (S.gExclude && !S.gPicked.includes(w.idx)) { S.gPicked.push(w.idx); savePrefs(); }
    CT.audio.wheelResolve();
    els.wheelNow.textContent = `🎉 ${w.label}!`;
    els.wheelLiveTxt.textContent = `🎉 ${w.label}!`;
    setSay(`📣 오늘의 발표 모둠은 ${w.label}! 박수 짝짝!`);
    /* 순위 표현 없이 — 단일 모둠 뽑기 결과는 ‘🎉 5모둠!’ 하나만 */
    setRanks(`<span class="rk-chip r1">🎉 ${CT.esc(w.label)}!</span>`);
    renderGroupPickedUI();
    showWheelResult(`🎉 ${CT.esc(w.label)}!`, '', '🎡 모둠 뽑기');
    updateButtons(); CT.audio.fanfare();
  }

  function wheelAction() {
    if (S.status !== 'idle') return;
    if (S.mode !== 'draw' || S.theme !== 'wheel') return;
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

  /* ───────── 리셋·전환 ─────────
     v1.6.0 r4 — 탭·메뉴·분류를 이동하면(또는 필터를 바꾸면) 진행 중이던 경기·뽑기를 즉시 중지하고
     초기 대기 상태로 되돌린다. ‘뽑힌 학생/모둠 제외’ 목록·학생 명단·설정은 그대로 유지한다. */
  /* 우당탕탕 달리기(iframe) 리셋 — ClassRace.reset() 우선, 없으면 postMessage */
  function udangReset() {
    if (!els.udFrame) return;
    const src = els.udFrame.getAttribute('src');
    if (!src || src === 'about:blank') return;
    let win = null; try { win = els.udFrame.contentWindow; } catch (e) {}
    try { if (win && win.ClassRace && typeof win.ClassRace.reset === 'function') { win.ClassRace.reset(); return; } } catch (e) {}
    try { if (win) win.postMessage({ type: 'CLASSTOOLS_RESET' }, location.origin); } catch (e) {}
  }
  /* 진행 중인 경기·회전·카운트다운·애니메이션·결과 팝업·모든 경기 오디오를 즉시 멈추고 초기 대기 상태로 되돌린다 */
  function stopActiveGame() {
    S.token++;
    cancelAnimationFrame(S.raf); S.raf = 0;
    cardClearTimers();
    try { CT.audio.stopGameAudio(); } catch (e) {}      /* 레이스 BGM · 엔진음 · 빵빠레 · 정글 BGM 즉시 정지 */
    hideCount(); hideResult(); hideResultW(); clearConfetti();
    if (els.wheelWrap) els.wheelWrap.classList.remove('spinning');
    if (els.wheelSvg) els.wheelSvg.style.transform = '';
    S.wheel.rotation = 0;
    if (els.wheelNow) els.wheelNow.textContent = '';
    if (els.wheelPicked) els.wheelPicked.innerHTML = '';
    S.status = 'idle'; S.order = []; S.winner = null; S.liveKey = ''; S.leaderIdx = -1; S.parts = [];
    S.boostLvl = 0; S.finView = false; S.liveFlashUntil = 0; S.lastWhooshT = -9;
    if (els.track) els.track.classList.remove('fin-view');
    if (els.speedFx) els.speedFx.style.opacity = '0';
    clearTimeout(S.overtakeTimer); if (els.live) els.live.classList.remove('overtake');
    if (els.runners) els.runners.querySelectorAll('.runner').forEach((el) => el.classList.remove('leader', 'pop', 'sprinting', 'boosting', 'slow', 'fast', 'finished', 'win'));
    /* 정글 드롭 — 진행 중 경기 즉시 중지 + 0% 대기 화면으로 리셋 (뽑힌 학생 목록은 그대로) */
    if (CT.dropGame) { try { CT.dropGame.stopRun(); CT.dropGame.reset(); } catch (e) {} }
    /* 우당탕탕 달리기 — iframe 게임도 ClassRace.reset()/postMessage 로 리셋 */
    udangReset();
  }
  function resetToIdle() {
    stopActiveGame();
    applyThemeView();
  }

  function setFilter(f) {
    if (!['all', 'M', 'F', 'odd', 'even'].includes(f) || f === S.filter) return;
    /* 진행 중(경기·회전·카드 섞기·정글 드롭·우당탕탕 달리기)에 필터를 바꾸면 먼저 즉시 중지·리셋 */
    const udang = S.mode === 'person' && S.personGame === 'udang';
    if (S.status !== 'idle' || udang) resetToIdle();
    S.filter = f; savePrefs(); syncFilterBtns(); CT.audio.tick();
    if (S.mode === 'person') {
      if (S.personGame === 'udang') { syncUdCopy(); udangInject(); return; }
      if (S.personGame === 'wheel') {
        cardBuild(); cardIdleUI();
        syncUdCopy();
        return;
      }
      syncDropPool(); syncUdCopy(); return;
    }
    buildWheelItems();
  }

  function switchSetting(kind, val) {
    if (kind === 'mode') {
      if (val === S.mode || !['person', 'draw'].includes(val)) return;
      S.token++; cancelAnimationFrame(S.raf); cardClearTimers();
      S.mode = val;
      savePrefs(); syncTopButtons();
      resetToIdle();
      CT.audio.tick();
      return;
    }
    if (kind === 'theme') {
      if (val === S.theme || !['wheel', 'race', 'car'].includes(val)) return;
      S.token++; cancelAnimationFrame(S.raf); cardClearTimers();
      S.theme = val;
      savePrefs(); syncTopButtons();
      resetToIdle();
      CT.audio.tick();
    }
  }

  /* 개인 뽑기 3종 게임 전환 — 이름 카드 · 정글 드롭 · 우당탕탕 달리기 */
  function setPersonGame(g) {
    if (!['wheel', 'drop', 'udang'].includes(g)) return;
    if (S.mode !== 'person' || S.personGame === g) return;
    if (g === 'udang') { if (S.personGame !== 'udang') S.prevGame = S.personGame; }
    else S.prevGame = g;
    S.token++; cancelAnimationFrame(S.raf); cardClearTimers();
    S.personGame = g;
    savePrefs();
    resetToIdle();
    CT.audio.tick();
  }

  function bind() {
    els.modes.addEventListener('click', (e) => { const b = e.target.closest('[data-pmode]'); if (b) switchSetting('mode', b.dataset.pmode); });
    if (els.games) els.games.addEventListener('click', (e) => {
      const b = e.target.closest('[data-gid]'); if (!b) return;
      if (S.mode === 'person') setPersonGame(b.dataset.gid); else switchSetting('theme', b.dataset.gid);
    });
    if (els.filter) els.filter.addEventListener('click', (e) => {
      const b = e.target.closest('[data-pfilter]'); if (!b) return;
      setFilter(b.dataset.pfilter);
    });
    els.sound.addEventListener('click', () => CT.audio.setEnabled(!CT.audio.enabled));
    els.go.addEventListener('click', () => {
      if (S.status !== 'idle') return;
      if (S.mode === 'draw') { if (S.theme === 'wheel') wheelAction(); else startRace(); return; }
      if (S.personGame === 'wheel') cardDraw();
    });
    els.wheelHub.addEventListener('click', () => {
      if (S.status !== 'idle') return;
      if (S.mode !== 'draw' || S.theme !== 'wheel') return;
      wheelAction();
    });
    if (els.cdDraw) els.cdDraw.addEventListener('click', () => {
      if (S.status === 'running') return;
      CT.audio.tick();
      if (S.status === 'done') resetToIdle();
      if (S.status === 'idle') cardDraw();
    });
    if (els.cdAgain) els.cdAgain.addEventListener('click', () => {
      if (S.status !== 'done') return;
      CT.audio.tick(); resetToIdle(); cardDraw();
    });
    if (els.cdPickedReset) els.cdPickedReset.addEventListener('click', () => { CT.audio.tick(); resetPicked(); });
    els.again.addEventListener('click', () => { CT.audio.tick(); resetToIdle(); });
    const onExclude = () => {
      S.exclude = !S.exclude; savePrefs(); syncExcludeBtn(); CT.audio.tick();
      if (S.mode === 'person') {
        if (S.status === 'idle' || S.status === 'done') { resetToIdle(); return; }
        if (els.drBadge) els.drBadge.textContent = badgeText();
        syncDropPicked(); renderPickedUI(); syncExcludeBtn(); updateButtons();
        return;
      }
      renderPickedUI(); syncExcludeBtn(); updateButtons();
    };
    [els.exclude, els.drExclude, els.cdExclude].forEach((b) => b && b.addEventListener('click', onExclude));
    /* 뽑힌 모둠 제외 토글 — 개인 뽑기의 onExclude 와 같은 결 */
    if (els.excludeW) els.excludeW.addEventListener('click', () => {
      S.gExclude = !S.gExclude; savePrefs(); syncGExcludeBtn(); CT.audio.tick();
      if (S.mode === 'draw' && S.theme === 'wheel') {
        if (S.status === 'idle' || S.status === 'done') { resetToIdle(); return; }
        buildWheelItems(); renderGroupPickedUI(); updateButtons();
      }
    });
    if (els.dropPickedReset) els.dropPickedReset.addEventListener('click', () => { CT.audio.tick(); resetPicked(); });
    if (els.udBack) els.udBack.addEventListener('click', () => {
      CT.audio.tick(); try { CT.audio.stopFanfare(); } catch (e) {}
      setPersonGame(S.prevGame && S.prevGame !== 'udang' ? S.prevGame : 'wheel');
    });
    if (els.udCopy) els.udCopy.addEventListener('click', copyUdangNames);
    if (els.udFrame) els.udFrame.addEventListener('load', () => { if (els.udFrame.getAttribute('src') !== 'about:blank') udangInject(); });
    els.ranks.addEventListener('click', (e) => { if (e.target.closest('[data-reset-picked]')) resetPicked(); });
    els.wheelPicked.addEventListener('click', (e) => { if (e.target.closest('[data-greset-picked]')) resetGroupPicked(); if (e.target.closest('[data-reset-picked]')) resetPicked(); });
    [els.groupPick, els.groupPickW].forEach((bar) => {
      if (!bar) return;
      bar.addEventListener('click', (e) => {
        const b = e.target.closest('[data-gc]'); if (!b || S.status !== 'idle') return;
        setGroupCount(Number(b.dataset.gc));
      });
    });
    if (window.ResizeObserver) {
      let raf = 0;
      new ResizeObserver(() => {
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(() => {
          if (S.mode === 'draw' && isRaceTheme(S.theme)) layoutRace();
          if (S.mode === 'person' && S.personGame === 'wheel') cardLayout();
          if (!els.result.hidden) sizePodium();
        });
      }).observe(els.raceArena);
      if (els.cardArena) {
        let raf2 = 0;
        new ResizeObserver(() => {
          cancelAnimationFrame(raf2);
          raf2 = requestAnimationFrame(() => { if (els.cardArena && !els.cardArena.hidden) cardLayout(); });
        }).observe(els.cardArena);
      }
    }
    window.addEventListener('resize', CT.debounce(() => {
      if (S.mode === 'draw' && isRaceTheme(S.theme)) layoutRace();
      if (S.mode === 'person' && S.personGame === 'wheel') cardLayout();
      if (!els.result.hidden) sizePodium();
    }, 100));
  }

  function init() {
    els = {
      modes: $('#pkModes'), filter: $('#pkFilter'), games: $('#pkGames'), sound: $('#pkSound'), stage: $('#pkStage'),
      raceArena: $('#pkRaceArena'), wheelArena: $('#pkWheelArena'), dropArena: $('#pkDropArena'), cardArena: $('#pkCardArena'), bottom: $('.pk-bottom'),
      arenaTop: $('#pkArenaTop'), drBadge: $('#drBadge'), drExclude: $('#drExclude'), dropPickedReset: $('#drPickedReset'),
      exclude: $('#pkExclude'), excludeW: $('#pkExcludeW'), live: $('#pkLive'), liveTxt: $('#pkLiveTxt'), wheelLiveTxt: $('#pkWheelLiveTxt'),
      groupPick: $('#pkGroupPick'), groupPickW: $('#pkGroupPickW'), track: $('#pkTrack'), lanes: $('#pkLanes'), runners: $('#pkRunners'), world: $('#pkWorld'), rulerWorld: $('#pkRulerWorld'), ruler: $('#pkRuler'), speedFx: $('#pkSpeedFx'),
      raceFx: $('#pkRaceFx'), countdown: $('#pkCountdown'), fx: $('#pkFx'), fxW: $('#pkFxW'),
      result: $('#pkResult'), resultW: $('#pkResultW'), say: $('#pkSay'), ranks: $('#pkRanks'), go: $('#pkGo'), again: $('#pkAgain'),
      wheelWrap: $('#wheelWrap'), wheelSvg: $('#wheelSvg'), wheelPointer: $('#wheelPointer'), wheelHub: $('#wheelHubBtn'), wheelNow: $('#wheelNow'), wheelPicked: $('#wheelPicked'),
      cdStage: $('#cdStage'), cdGrid: $('#cdGrid'), cdDraw: $('#cdDraw'), cdAgain: $('#cdAgain'), cdExclude: $('#cdExclude'), cdLiveTxt: $('#cdLiveTxt'), cdSay: $('#cdSay'), cdPickedReset: $('#cdPickedReset'), fxCard: $('#pkFxCard'),
      udangArena: $('#pkUdangArena'), udFrame: $('#udFrame'), udBack: $('#udBack'), udInfo: $('#udInfo'), udCopy: $('#udCopy')
    };
    const n = students().length; S.picked = S.picked.filter((i) => i < n && i >= 0);
    syncTopButtons(); syncExcludeBtn(); bind();
    S.status = 'idle';
    if (CT.dropGame) {
      CT.dropGame.init({
        onStatus(st) { S.status = st; syncFilterBtns(); syncExcludeBtn(); updateButtons(); },
        onWinner(ball) {
          if (S.mode === 'person' && S.exclude && !S.picked.includes(ball.idx)) { S.picked.push(ball.idx); savePrefs(); }
          if (els.drBadge) els.drBadge.textContent = badgeText();
          syncDropPicked();
        },
        getPool() {
          let pool = dropPoolItems();
          if (!pool.length && S.exclude && personalPool(true).length) {
            S.picked = []; savePrefs();
            CT.toast('모두 뽑았어요! 지명 목록을 새로 시작할게요');
            pool = dropPoolItems();
          }
          return { pool, badge: badgeText() };
        }
      });
    }
    resetToIdle();
  }

  CT.picker = {
    init,
    onShow: () => {
      if (S.mode === 'person') {
        if (S.personGame === 'udang') { udangLoad(); syncUdCopy(); return; }
        if (S.personGame === 'drop') { if (CT.dropGame) CT.dropGame.onShow(); return; }
        syncTopButtons(); cardLayout(); return;
      }
      if (isRaceTheme(S.theme)) { layoutRace(); try { CT.audio.preloadRaceBgm(); } catch (e) {} if (S.status === 'running') { try { if (S.theme === 'car') CT.audio.startCarBgm(); else CT.audio.startAnimalBgm(); } catch (e) {} } }
    },
    onHide: () => {
      /* 탭 이동 — 진행 중이던 경기·뽑기·모든 오디오를 즉시 중지하고 초기 대기 상태로 리셋한 뒤 화면을 내린다 */
      resetToIdle();
      udangUnload();
      try { CT.audio.stopGameAudio(); } catch (e) {}
      if (CT.dropGame) CT.dropGame.onHide();
    },
    onRosterChange: () => {
      const n = students().length; S.picked = S.picked.filter((i) => i < n && i >= 0); pruneGroupPicked(); savePrefs();
      if (S.status === 'idle') resetToIdle();
      if (S.mode === 'person' && S.personGame === 'udang') { syncUdCopy(); udangInject(); }
    },
    get debug() { return S; }
  };
})();
