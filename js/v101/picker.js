/* ═══ ⑤ 발표 뽑기 — 개인 / 모둠 뽑기·순서 · 🐾 동물 달리기 / 🏎️ 레이싱 / 🎡 룰렛 ═══ */
(function () {
  const CT = window.CT;
  const $ = CT.$;

  /* 트랙 배경(1344×756)의 실제 레인 경계·결승선 대각선 좌표 — 배경 일러스트에서 잰 값 */
  const TRACKS = {
    race: {
      img: 'assets/track-stadium.jpg', W: 1344, H: 756, env: 'clay',
      lines: [385, 420, 463, 514, 575, 645, 730],
      fin: { x0: 1045, y0: 400, k: 0.648 }
    },
    car: {
      img: 'assets/track-circuit.jpg', W: 1344, H: 756, env: 'asphalt',
      lines: [280, 334, 386, 448, 518, 597, 684],
      fin: { x0: 1020, y0: 310, k: 0.517 }
    }
  };
  const ANIMAL_ORDER = ['turtle', 'rabbit', 'fox', 'dog', 'cat', 'penguin'];
  const CAR_ORDER = ['sports', 'f1', 'taxi', 'jeep', 'rocket', 'mini'];
  const PASTELS = ['#F59A8B', '#F7C26B', '#9AD8A8', '#8FC0F0', '#D3A4E8', '#F7A8C8', '#8FD8D2', '#F2D06B'];
  const CONFETTI_COLORS = ['#F5A623', '#E05545', '#3FA65B', '#3D8BDB', '#E87BA4', '#FFD84D', '#8B5CD6', '#FFF6DC'];

  const S = {
    mode: 'group', theme: 'race', status: 'idle', // idle|countdown|running|spinning|done
    exclude: false, picked: [],
    groups: null, racers: [], order: [], winner: null,
    token: 0, raf: 0, geo: null, liveKey: '', countTimer: null, confettiRun: 0,
    cam: 0, parts: [], fxCtx: null, leaderIdx: -1,
    wheel: { items: [], rotation: 0 }
  };
  let els = {};

  const prefs = CT.store.get('ct_pick_prefs_v1', null) || {};
  let pm = prefs.mode === 'order' ? 'group' : prefs.mode;
  if (['person', 'group'].includes(pm)) S.mode = pm;
  if (['race', 'car', 'wheel'].includes(prefs.theme)) S.theme = prefs.theme;
  S.exclude = !!CT.store.get('ct_pick_exclude_v1', false);
  S.picked = (CT.store.get('ct_picked_v1', []) || []).filter((i) => Number.isInteger(i));
  function savePrefs() {
    CT.store.set('ct_pick_prefs_v1', { mode: S.mode, theme: S.theme });
    CT.store.set('ct_pick_exclude_v1', S.exclude);
    CT.store.set('ct_picked_v1', S.picked);
  }
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const students = () => CT.getStudents();
  const isRaceTheme = (t) => t === 'race' || t === 'car';

  /* ───────── 공용 UI ───────── */
  function badgeText() {
    if (S.mode === 'person') return `🙋 개인 뽑기 · ${students().length}명`;
    const g = CT.getGroups(); const n = S.groups ? S.groups.count : g.count;
    if (S.theme === 'wheel') return `🎡 ${n}개 모둠 · 룰렛`;
    if (S.theme === 'car') return `🏎️ ${n}개 모둠 · 레이싱`;
    return `🐾 ${n}개 모둠 · 동물 달리기`;
  }
  function goLabel() {
    if (S.theme === 'wheel') return S.status === 'spinning' ? '🎡 돌리는 중…' : '🎡 돌리기';
    if (S.mode === 'person') return S.status === 'spinning' ? '🎲 뽑는 중…' : '🎲 뽑기!';
    return S.status === 'running' || S.status === 'countdown' ? '🏁 달리는 중…' : '🏁 출발!';
  }
  function updateButtons() {
    els.go.textContent = goLabel();
    els.go.disabled = S.status !== 'idle';
    els.again.disabled = S.status !== 'done';
  }
  function syncTopButtons() {
    els.modes.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.pmode === S.mode));
    els.themes.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.ptheme === S.theme));
  }
  function syncExcludeBtn() {
    [els.exclude, els.excludeW].forEach((b) => {
      if (!b) return;
      b.hidden = S.mode !== 'person';
      b.classList.toggle('on', S.exclude);
      b.innerHTML = `이미 뽑힌 학생 제외 <b>${S.exclude ? 'ON' : 'OFF'}</b>`;
    });
  }
  function setSay(txt) { els.say.textContent = txt; }
  function setRanks(html) { els.ranks.innerHTML = html; }
  function rankChip(rank, label, cls) { return `<span class="rk-chip ${cls || ''}"><b>${rank}위</b>${CT.esc(label)}</span>`; }
  function renderPickedUI() {
    const stus = students();
    const names = S.picked.filter((i) => i < stus.length).map((i) => CT.studentLabel(i, stus[i]));
    if (S.mode !== 'person') return;
    if (S.theme !== 'wheel') {
      if (!S.exclude) { setRanks(`<span class="rk-empty">‘이미 뽑힌 학생 제외’를 켜면 뽑힌 학생은 다시 나오지 않아요</span>`); return; }
      if (!names.length) { setRanks(`<span class="rk-empty">아직 뽑힌 학생이 없어요 · 남은 학생 ${stus.length}명</span>`); return; }
      setRanks(`<span class="rk-empty">뽑힌 학생 ${names.length}명:</span>` + names.map((n) => `<span class="rk-chip">${CT.esc(n)}</span>`).join('') +
        ` <button class="rk-chip" data-reset-picked style="border-color:#F3C0B8;color:#C24A3C">↺ 지명 초기화</button>`);
    } else {
      els.wheelPicked.innerHTML = S.exclude && names.length
        ? `<span class="rk-empty">뽑힌 학생 ${names.length}명:</span>` + names.map((n) => `<span class="rk-chip">${CT.esc(n)}</span>`).join('')
        : '';
    }
  }
  function resetPicked() {
    S.picked = []; savePrefs(); renderPickedUI();
    if (S.theme === 'wheel' && S.mode === 'person') buildWheelPerson();
    CT.toast('지명한 학생을 모두 되돌렸어요');
  }

  /* ───────── 달리기 아레나 ───────── */
  function charOf(id) { return CT.sprites.byId[id] || CT.sprites.byId.turtle; }
  function defaultCharFor(kind, i) {
    const order = kind === 'car' ? CAR_ORDER : ANIMAL_ORDER;
    return order[i % order.length];
  }
  /* 테마를 바꾸면 그 테마에 맞는 기본 스프라이트를 배정 (동물 달리기=동물, 레이싱=레이싱카) */
  function applyThemeDefaults(theme) {
    if (!isRaceTheme(theme)) return;
    const kind = theme === 'car' ? 'car' : 'animal';
    const g = CT.getGroups(); let changed = false;
    for (let i = 0; i < g.count; i++) {
      const ch = charOf(g.list[i].charId);
      if (ch.kind !== kind) { g.list[i].charId = defaultCharFor(kind, i); changed = true; }
    }
    if (changed) CT.saveGroups(g);
  }
  function buildRacers() {
    S.groups = CT.getGroups();
    S.racers = [];
    for (let i = 0; i < S.groups.count; i++) {
      const g = S.groups.list[i]; const ch = charOf(g.charId);
      S.racers.push({ gIdx: i, charId: ch.id, name: ch.name, tag: `${g.name} ${ch.name}`, tc: ch.tc, p: 0, prevP: 0, T: 0, profile: null, finished: false, finishPos: 0, el: null, lastDust: 0 });
    }
  }
  function renderLanes() {
    const n = S.racers.length;
    const fx = els.raceFx;
    if (!n) { els.lanes.innerHTML = ''; els.lanes.appendChild(fx); return; }
    let html = '';
    S.racers.forEach((r, i) => {
      const ch = charOf(r.charId);
      html += `<div class="runner" data-g="${i}" style="--tc:${ch.tc};--tt:${ch.tt};z-index:${2 + i}">
        <div class="runner-inner">
          <div class="runner-tag" style="--tc:${ch.tc}"><i class="rt-dot"></i><span class="rt-crown">👑 1위</span><span class="rt-txt">${CT.esc(r.tag)}</span><b class="rt-arrow"></b></div>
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
    });
    els.lanes.innerHTML = html;
    els.lanes.insertBefore(fx, els.lanes.firstChild);
    S.racers.forEach((r, i) => { r.el = els.lanes.querySelector(`.runner[data-g="${i}"]`); });
  }
  function laneIndexes(n) {
    // 배경 트랙의 6개 레인 중 n개 모둠이 쓸 레인 (6개면 그대로, 그보다 적으면 골고루)
    if (n >= 6) return null;
    if (n <= 1) return [2];
    const out = []; const used = new Set();
    for (let i = 0; i < n; i++) {
      let k = Math.round(i * 5 / (n - 1));
      while (used.has(k)) k = (k + 1) % 6;
      used.add(k); out.push(k);
    }
    return out;
  }
  function computeGeo(n) {
    const r = els.raceArena.getBoundingClientRect();
    const w = r.width, h = r.height;
    if (w < 20 || h < 20) return null;
    const tr = TRACKS[S.theme] || TRACKS.race;
    const L = tr.lines;
    const span = L[L.length - 1] - L[0];
    const topSafe = 50, bottomPad = 58, gapBot = 6;
    const scFit = Math.max(0.2, (h - topSafe - bottomPad - gapBot) / span);
    let sc;
    if (w / h >= 1.05) sc = Math.min(scFit, w / tr.W);            // 가로: 트랙 전체 폭이 화면에 딱
    else {
      // 세로: 빈 곳 없이 화면을 꽉 채우고, 화면보다 넓은 트랙은 카메라가 따라간다
      const scCover = Math.max(w / tr.W, h / tr.H);
      sc = Math.min(scFit, scCover);
    }
    const offY = h - bottomPad - gapBot - L[L.length - 1] * sc;
    const worldW = tr.W * sc;
    const camMax = Math.max(0, worldW - w);
    const baseOffX = worldW < w ? (w - worldW) / 2 : 0;
    const u = CT.clamp(sc / 0.92, 0.58, 1.15);
    const idx = laneIndexes(n);
    const lanes = [];
    for (let i = 0; i < n; i++) {
      let topSrc, botSrc;
      if (idx) { topSrc = L[idx[i]]; botSrc = L[idx[i] + 1]; }
      else if (n === 6) { topSrc = L[i]; botSrc = L[i + 1]; }
      else { // 7~8모둠: 트랙 전체를 등분
        topSrc = L[0] + span * (i / n); botSrc = L[0] + span * ((i + 1) / n);
      }
      const top = offY + topSrc * sc;
      const bot = offY + botSrc * sc;
      const feetSrcY = botSrc - Math.max(2, (botSrc - topSrc) * 0.04);
      lanes.push({
        top, bottom: bot, h: bot - top,
        feetY: offY + feetSrcY * sc,
        finWX: (tr.fin.x0 + (feetSrcY - tr.fin.y0) * tr.fin.k) * sc
      });
    }
    return { w, h, sc, offY, worldW, camMax, baseOffX, u, lanes, tr };
  }
  function applyBg(g, cam) {
    els.raceArena.style.backgroundPosition = `${(g.baseOffX - cam).toFixed(1)}px ${g.offY.toFixed(1)}px`;
  }
  function placeRunner(r, worldX) {
    const g = S.geo; if (!r.el || !g) return;
    r.worldX = worldX;
    r.screenX = worldX - S.cam + g.baseOffX;
    r.el.style.transform = `translate3d(${r.screenX.toFixed(1)}px, ${r.feetY.toFixed(1)}px, 0)`;
  }
  function layoutRace() {
    if (!isRaceTheme(S.theme) || S.mode === 'person') return;
    const n = S.racers.length; if (!n) return;
    const g = computeGeo(n); if (!g) return;
    S.geo = g;
    els.raceArena.classList.toggle('car', S.theme === 'car');
    els.raceArena.style.backgroundImage = `url('${TRACKS[S.theme].img}')`;
    els.raceArena.style.backgroundSize = `${g.worldW.toFixed(1)}px ${(TRACKS[S.theme].H * g.sc).toFixed(1)}px`;
    if (S.status === 'idle' || S.status === 'countdown') S.cam = 0;
    S.cam = CT.clamp(S.cam || 0, 0, g.camMax);
    applyBg(g, S.cam);
    // 입자 캔버스 크기
    const cv = els.raceFx; const dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.max(1, Math.round(g.w * dpr)); cv.height = Math.max(1, Math.round(g.h * dpr));
    S.fxCtx = cv.getContext('2d'); S.fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // 스프라이트 크기 — 레인 높이에 맞춰 원근감 있게 (예전보다 약 1.8~2배 큼직하게)
    let maxHalf = 0;
    S.racers.forEach((r, i) => {
      const ch = charOf(r.charId); const ln = g.lanes[i];
      const sprH = CT.clamp(ln.h * 1.28 + 46 * g.u, 42, 190);
      const sprW = sprH * ch.ar;
      r.sprH = sprH; r.sprW = sprW; r.lane = ln; r.feetY = ln.feetY; r.finWX = ln.finWX;
      maxHalf = Math.max(maxHalf, sprW / 2);
      if (r.el) {
        r.el.style.setProperty('--spr-h', sprH.toFixed(1) + 'px');
        r.el.style.setProperty('--w', sprW.toFixed(1) + 'px');
      }
    });
    const startWX = Math.max(104 * g.sc, maxHalf + 12);
    const STAGGER = [0, 58, 16, 70, 26, 82]; // 트랙 대각선 결승선에 맞춘 계단식 출발 (모둠끼리 겹쳐 보이지 않게)
    S.racers.forEach((r, i) => { r.startWX = startWX + STAGGER[i % STAGGER.length] * g.sc; });
    // 선 자세 / 도착 자세 위치
    S.racers.forEach((r) => {
      if (!r.el) return;
      if (S.status === 'done' && r.finished) {
        placeRunner(r, r.finWX + (r.finishPos === 1 ? 22 : 10) * g.sc);
        r.el.style.removeProperty('--bounce');
      } else if (S.status === 'idle' || S.status === 'countdown') {
        placeRunner(r, r.startWX);
      }
    });
  }

  function renderCharBar() {
    if (!isRaceTheme(S.theme) || S.mode === 'person' || S.status !== 'idle') { els.charBar.hidden = true; return; }
    els.charBar.hidden = false;
    const g = CT.getGroups();
    els.charBar.innerHTML = g.list.slice(0, g.count).map((grp, i) => {
      const ch = charOf(grp.charId);
      return `<button type="button" class="gchip" data-gchip="${i}" style="--tc:${ch.tc};--tt:${ch.tt}">
        <span class="gchip-thumb"><img src="${ch.img}" alt=""></span><span class="gchip-name">${CT.esc(grp.name)} ${CT.esc(ch.name)}</span><span class="gchip-pen">✎</span></button>`;
    }).join('') + `<span class="pk-char-hint">배지를 눌러 캐릭터·모둠 이름을 바꿔요</span>`;
  }

  function applyRaceMode() {
    const race = isRaceTheme(S.theme);
    els.raceArena.hidden = !race;
    els.wheelArena.hidden = race;
    if (race) {
      const person = S.mode === 'person';
      els.lanes.style.display = person ? 'none' : '';
      els.person.hidden = !person;
      els.arenaBadge.textContent = badgeText();
      els.live.hidden = false;
      els.exclude.hidden = !person;
      els.raceArena.classList.toggle('car', S.theme === 'car');
      if (!person) { buildRacers(); renderLanes(); layoutRace(); }
      else {
        S.racers = []; renderLanes();
        els.person.querySelector('.pk-person-card').classList.remove('rolling', 'won');
        els.personName.textContent = S.status === 'done' && S.winner ? S.winner.label : '두근두근…';
        els.personSub.textContent = S.status === 'done' && S.winner ? `🎉 ${S.winner.idx + 1}번 ${S.winner.label}! 오늘의 발표자예요!` : '뽑기 버튼을 눌러 주세요!';
      }
      renderCharBar();
    } else {
      els.wheelBadge.textContent = badgeText();
      els.excludeW.hidden = S.mode !== 'person';
      buildWheelItems();
      applyWheelIdleView();
    }
    syncExcludeBtn();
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
    // 기본 달리기 형태: 앞부분 강한 선두형 / 뒤에서 치고 나오는 역전형 / 중반형 / 골고루형
    const shapeR = Math.random();
    let shapeF;
    if (shapeR < 0.28) shapeF = (tau) => 1.45 - 1.1 * Math.min(1, tau / 0.9);
    else if (shapeR < 0.58) shapeF = (tau) => 0.65 + 0.9 * Math.pow(tau, 1.3);
    else if (shapeR < 0.76) shapeF = (tau) => 0.85 + 0.4 * Math.sin(tau * Math.PI);
    else shapeF = () => 1;
    const events = [];
    const nBoost = CT.randInt(1, 3);
    for (let i = 0; i < nBoost; i++) {
      const a = CT.rand(0.04 * T, 0.62 * T);
      events.push({ a, b: a + CT.rand(0.7, 1.5), amp: CT.rand(0.9, 2.6), kind: 'boost' });
    }
    const nStumble = Math.random() < 0.8 ? CT.randInt(1, 2) : 0;
    for (let i = 0; i < nStumble; i++) {
      const a = CT.rand(0.1 * T, 0.72 * T);
      events.push({ a, b: a + CT.rand(0.55, 1.1), amp: CT.rand(0.7, 0.93), kind: 'stumble' });
    }
    const sprAmp = CT.rand(0.3, 2.2), sprStart = CT.rand(0.58, 0.78);
    const dash = CT.rand(0.55, 1.9);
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
        if (stumble) v *= 0.42; else if (boost) v *= 1.55;
        return { boost, stumble, factor: Math.max(0.15, v) };
      }
    };
  }
  function makeProfiles(n) {
    const ts = []; let t = CT.rand(8.0, 8.7);
    for (let i = 0; i < n; i++) { ts.push(t); t += CT.rand(0.18, 0.62); }
    const slots = CT.shuffle([...Array(n).keys()]);
    const profs = [];
    slots.forEach((ri, k) => { profs[ri] = buildProfile(ts[k]); });
    return profs;
  }

  async function startRace() {
    if (S.status !== 'idle') return;
    CT.audio.unlock();
    hideResult(); hideResultW(); clearConfetti();
    buildRacers(); renderLanes(); layoutRace();
    els.charBar.hidden = true;
    S.status = 'countdown'; updateButtons();
    const token = ++S.token;
    els.liveTxt.textContent = '선수 준비! 곧 출발합니다!';
    setSay('📣 선수 준비! 곧 출발합니다!');
    setRanks(`<span class="rk-empty">${S.racers.length}개 모둠이 트랙에 나란히 섰어요</span>`);
    const steps = [['3', 680], ['2', 680], ['1', 680], ['출발!', 460]];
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
    r.el.classList.add('win');
    confetti(els.fx, 180);
    CT.audio.fanfare();
    els.liveTxt.textContent = `1위 ${r.tag}!`;
    setSay(`🎉 ${r.tag} 1등! 오늘의 발표 모둠이에요!`);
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
        x: r.screenX - r.sprW * 0.30 + CT.rand(-7, 7), y: r.feetY - 2 + CT.rand(-4, 2),
        vx: CT.rand(-40, -14) - Math.min(120, speed * 0.06), vy: CT.rand(-26, -7),
        r: CT.rand(5, 9), gr: CT.rand(26, 44), life: 0, max: CT.rand(0.42, 0.72),
        col: cols[CT.randInt(0, 2)], a: CT.rand(0.5, 0.82)
      });
    }
  }
  function emitSparks(r) {
    for (let k = 0; k < 2; k++) {
      S.parts.push({
        t: 'spark',
        x: r.screenX - r.sprW * 0.34 + CT.rand(-6, 4), y: r.feetY - r.sprH * CT.rand(0.22, 0.5),
        vx: CT.rand(-190, -80), vy: CT.rand(-40, 30),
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
      r.profile = S.profiles[i]; r.T = r.profile.T; r.finished = false; r.finishPos = 0; r.p = 0; r.prevP = 0; r.lastDust = 0;
      r.phase = CT.rand(0, 3);
      r.el.classList.add('running');
      r.el.classList.remove('finished', 'win', 'boosting', 'slow', 'fast', 'leader');
      r.el.style.removeProperty('--bounce');
      const bn = r.el.querySelector('.runner-bounce'); if (bn) bn.style.transform = '';
      const ln = r.el.querySelector('.runner-lean'); if (ln) ln.style.transform = '';
    });
    S.status = 'running'; S.order = []; S.finishCount = 0; S.liveKey = ''; S.leaderIdx = -1; S.cam = 0;
    resetFx();
    updateButtons();
    const start = performance.now(); let last = start;
    const g0 = S.geo || computeGeo(S.racers.length);
    if (!g0) return;
    const step = (now) => {
      if (token !== S.token) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000)); last = now;
      const t = (now - start) / 1000;
      let allDone = true, maxWorldX = 0;
      const ranked = [];
      S.racers.forEach((r, i) => {
        const pr = r.profile;
        const tt = Math.min(t, r.T);
        r.prevP = r.p;
        r.p = pr.pAt(tt);
        const st = pr.stateAt(tt);
        if (t < r.T) allDone = false;
        else if (!r.finished) {
          r.finished = true; r.finishPos = ++S.finishCount;
          r.el.classList.remove('running', 'boosting', 'slow', 'fast');
          r.el.classList.add('finished');
          const bn0 = r.el.querySelector('.runner-bounce'); if (bn0) bn0.style.transform = '';
          const ln0 = r.el.querySelector('.runner-lean'); if (ln0) ln0.style.transform = '';
          S.order.push(r);
          if (r.finishPos === 1) onFirstFinish(r);
        }
        // 도착 후 결승선을 살짝 지나 자연스럽게 멈춤
        const over = r.finished ? (1 - Math.exp(-(t - r.T) * 4.2)) * (r.finishPos === 1 ? 26 : 12) * g0.sc : 0;
        r.worldX = r.startWX + r.p * (r.finWX - r.startWX) + over;
        if (r.worldX > maxWorldX) maxWorldX = r.worldX;
        ranked.push(r);
        // 속도(먼지 세기용)
        const speed = Math.abs(r.p - r.prevP) / dt * Math.abs(r.finWX - r.startWX);
        r.speed = speed;
        r.st = st;
        if (r.el && !r.finished) {
          // 질주 위상 — 빠를수록 다리/바퀴가 빨리 움직임
          r.phase += dt * (5.2 + Math.min(7.5, st.factor * 4.6));
          const cyc = r.phase;
          const bounceAmp = 2.4 + Math.min(9, st.factor * 4);
          r.lift = Math.abs(Math.sin(cyc)) * bounceAmp;
          const sq = Math.sin(cyc * 2) * Math.min(1.3, st.factor);
          r.sy = 1 + 0.055 * sq; r.sx = 1 - 0.042 * sq;
          r.tilt = (2.4 + Math.min(8, st.factor * 3.6)) + Math.sin(cyc * 0.5) * 1.6;
          const bn = r.el.querySelector('.runner-bounce');
          if (bn) bn.style.transform = `translate3d(0, ${(-r.lift).toFixed(1)}px, 0) scale(${r.sx.toFixed(3)}, ${r.sy.toFixed(3)})`;
          const ln = r.el.querySelector('.runner-lean');
          if (ln) ln.style.transform = `rotate(${r.tilt.toFixed(1)}deg)`;
          r.el.style.setProperty('--anim', CT.clamp(0.34 - st.factor * 0.05, 0.12, 0.34).toFixed(3) + 's');
          r.el.classList.toggle('fast', st.factor > 1.05);
          r.el.classList.toggle('boosting', st.boost && t > 0.2);
          r.el.classList.toggle('slow', st.stumble);
        }
      });
      // 카메라(세로 화면에서 트랙을 따라 이동)
      const gNow = S.geo || g0;
      if (gNow.camMax > 0) {
        const target = CT.clamp(maxWorldX - gNow.w * 0.46, 0, gNow.camMax);
        S.cam += (target - S.cam) * Math.min(1, dt * 7);
        S.cam = CT.clamp(S.cam, 0, gNow.camMax);
        applyBg(gNow, S.cam);
      }
      // 위치·효과 반영
      S.racers.forEach((r, i) => {
        if (!r.el) return;
        placeRunner(r, r.worldX);
        if (!r.finished && t > 0.05 && now - r.lastDust > (r.st.boost ? 42 : 78)) {
          r.lastDust = now; emitDust(r, g0.tr.env, r.speed);
          if (r.st.boost) emitSparks(r);
        }
      });
      // 실시간 순위
      const sorted = ranked.slice().sort((a, b) => (b.finished ? 1e6 - b.finishPos : b.p) - (a.finished ? 1e6 - a.finishPos : a.p));
      // 실시간 선두 표시 (금색 👑 1위 배지가 지금 1위 머리 위로 따라감)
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
        setSay(`📣 ${top.tag}가 1등으로 질주 중! 다 같이 응원해요!`);
        setRanks(sorted.slice(0, 4).map((r, k) => rankChip(k + 1, r.tag, k === 0 ? 'r1' : '')).join(''));
      }
      drawFx(dt);
      if (allDone) { finishRace(token); return; }
      S.raf = requestAnimationFrame(step);
    };
    S.raf = requestAnimationFrame(step);
  }

  function wireResultButtons(root) {
    root.querySelectorAll('[data-rclose]').forEach((b) => b.addEventListener('click', () => {
      root.hidden = true; CT.audio.tick();
    }));
    const again = root.querySelector('[data-ragain]');
    if (again) again.addEventListener('click', () => {
      CT.audio.tick();
      if (S.theme === 'wheel') { root.hidden = true; resetToIdle(); if (S.mode === 'person') wheelPersonPick(); else wheelOrderAll(); return; }
      if (S.mode === 'person') { root.hidden = true; resetToIdle(); startPersonPick(); return; }
      root.hidden = true; resetToIdle(); startRace();
    });
  }
  function finishRace(token) {
    if (token !== S.token) return;
    S.status = 'done'; hideCount(); updateButtons(); renderCharBar();
    S.racers.forEach((r) => {
      if (!r.el) return;
      r.el.classList.remove('leader', 'boosting', 'fast', 'slow');
      if (r.finished) {
        const bn = r.el.querySelector('.runner-bounce'); if (bn) bn.style.transform = '';
        const ln = r.el.querySelector('.runner-lean'); if (ln) ln.style.transform = '';
        r.el.style.removeProperty('--bounce');
      }
    });
    const order = S.order.slice();
    if (order.length < S.racers.length) {
      S.racers.filter((r) => !order.includes(r)).sort((a, b) => b.p - a.p).forEach((r) => order.push(r));
    }
    const winner = order[0];
    S.winner = winner;
    S.order = order;
    // 도착한 선수들은 결승선 대각선 위에 나란히
    S.racers.forEach((r) => {
      if (!r.el) return;
      if (r.finished) placeRunner(r, r.finWX + (r.finishPos === 1 ? 22 : 10) * (S.geo ? S.geo.sc : 1));
    });
    if (winner && winner.el) { winner.el.classList.add('win', 'leader'); }
    const rows = order.map((r, i) => {
      const ch = charOf(r.charId);
      const medal = i === 0 ? '👑' : i === 1 ? '🥈' : i === 2 ? '🥉' : '';
      return `<div class="pk-rank-row ${i === 0 ? 'r1' : i === 1 ? 'r2' : i === 2 ? 'r3' : ''}">
        <span class="rk">${i + 1}위</span>
        <span class="rk-thumb"><img src="${ch.img}" alt=""></span>
        <span class="rk-name">${CT.esc(r.tag)}</span>
        ${medal ? `<span class="rk-medal">${medal}</span>` : ''}
      </div>`;
    }).join('');
    const wch = charOf(winner.charId);
    const title = S.mode === 'group' ? '🏆 모둠 뽑기·순서 결과' : '📋 발표 순서 결과';
    els.result.innerHTML = `<div class="pk-result-card" role="dialog" aria-modal="true" aria-label="레이스 결과">
      <div class="pk-result-top"><span class="pk-result-title">${title}</span><button class="pk-result-close" type="button" data-rclose aria-label="닫기">✕</button></div>
      <div class="pk-result-hero">
        <span class="prh-thumb"><img src="${wch.img}" alt=""></span>
        <span class="prh-txt"><b>👑 1위</b> ${CT.esc(winner.tag)}!</span>
      </div>
      <div class="pk-result-rows">${rows}</div>
      <div class="pk-result-btns">
        <button class="btn ghost big" type="button" data-rclose>✕ 닫기</button>
        <button class="btn primary big" type="button" data-ragain>🔄 다시 달리기</button>
      </div>
    </div>`;
    els.result.hidden = false;
    wireResultButtons(els.result);
    els.liveTxt.textContent = `1위 ${winner.tag}!`;
    setSay(S.mode === 'group' ? `🎉 ${winner.tag} 1등! 오늘의 발표 모둠이에요!` : `🏆 ${winner.tag} 1등! 발표 순서가 정해졌어요!`);
    setRanks(order.map((r, i) => rankChip(i + 1, r.tag, i === 0 ? 'r1' : '')).join(''));
    if (!(winner && winner.el && winner.el.classList.contains('win'))) { CT.audio.fanfare(); confetti(els.fx, 150); }
    S.raf = 0;
  }

  /* ───────── 개인 뽑기 (달리기 테마 = 큰 이름 슬롯) ───────── */
  async function startPersonPick() {
    if (S.status !== 'idle') return;
    CT.audio.unlock();
    const stus = students(); const n = stus.length;
    let pool = [];
    for (let i = 0; i < n; i++) if (!(S.exclude && S.picked.includes(i))) pool.push(i);
    if (!pool.length) { S.picked = []; savePrefs(); pool = [...Array(n).keys()]; CT.toast('모두 뽑았어요! 지명 목록을 새로 시작할게요'); renderPickedUI(); }
    const winIdx = pool[Math.floor(Math.random() * pool.length)];
    const token = ++S.token;
    S.status = 'spinning'; updateButtons();
    hideResult();
    const card = els.person.querySelector('.pk-person-card');
    card.classList.remove('won'); card.classList.add('rolling');
    els.personName.textContent = stus[Math.floor(Math.random() * n)] || '…';
    els.personSub.textContent = '두근두근… 누가 될까요?';
    els.liveTxt.textContent = '두근두근… 뽑는 중!';
    setSay('📣 두근두근… 누가 뽑힐까요?');
    setRanks('');
    let elapsed = 0; const total = 2100; let interval = 55;
    while (elapsed < total) {
      if (token !== S.token) return;
      els.personName.textContent = stus[Math.floor(Math.random() * n)] || '…';
      CT.audio.tick();
      await sleep(interval);
      elapsed += interval;
      interval = 55 + Math.pow(elapsed / total, 2) * 230;
    }
    if (token !== S.token) return;
    const name = CT.studentLabel(winIdx, stus[winIdx]);
    card.classList.remove('rolling'); card.classList.add('won');
    els.personName.textContent = name;
    els.personSub.textContent = `🎉 ${winIdx + 1}번 ${name}! 오늘의 발표자예요!`;
    els.liveTxt.textContent = `🎉 ${name}!`;
    setSay(`📣 오늘의 발표자는 ${name} 학생이에요! 박수 짝짝!`);
    S.status = 'done'; S.winner = { label: name, idx: winIdx };
    if (S.exclude && !S.picked.includes(winIdx)) S.picked.push(winIdx);
    savePrefs(); renderPickedUI(); updateButtons();
    confetti(els.fx, 150); CT.audio.fanfare();
  }

  /* ───────── 룰렛 ───────── */
  function buildWheelSVG(items) {
    const svg = els.wheelSvg; const n = items.length;
    if (!n) { svg.innerHTML = ''; return; }
    const seg = 360 / n, R = 186;
    let html = `<circle cx="0" cy="0" r="195" fill="#FFF6E2" stroke="#E2B45C" stroke-width="9"/>`;
    items.forEach((it, k) => {
      const a0 = (-90 - seg / 2 + k * seg) * Math.PI / 180, a1 = (-90 + seg / 2 + k * seg) * Math.PI / 180;
      const x0 = (R * Math.cos(a0)).toFixed(1), y0 = (R * Math.sin(a0)).toFixed(1);
      const x1 = (R * Math.cos(a1)).toFixed(1), y1 = (R * Math.sin(a1)).toFixed(1);
      html += `<path d="M0 0 L ${x0} ${y0} A ${R} ${R} 0 ${seg > 180 ? 1 : 0} 1 ${x1} ${y1} Z" fill="${it.color}" stroke="#FFFDF6" stroke-width="${n > 20 ? 1.5 : 2.5}"/>`;
    });
    const fs = n <= 8 ? 21 : n <= 12 ? 16 : n <= 20 ? 13 : n <= 28 ? 11 : 9.2;
    const radial = n > 12;
    items.forEach((it, k) => {
      const mid = -90 + k * seg;
      const label = it.label.length > 6 ? it.label.slice(0, 6) : it.label;
      if (radial) {
        html += `<g transform="rotate(${mid})"><text x="0" y="${(-R * 0.63).toFixed(1)}" text-anchor="middle" dominant-baseline="middle" font-size="${fs}" font-weight="700" fill="#3B2A1A" transform="rotate(90)" font-family="MapoHanareum, sans-serif">${CT.esc(label)}</text></g>`;
      } else {
        html += `<g transform="rotate(${mid})"><text x="0" y="${(-R * 0.62).toFixed(1)}" text-anchor="middle" dominant-baseline="middle" font-size="${fs}" font-weight="700" fill="#3B2A1A" font-family="MapoHanareum, sans-serif">${CT.esc(label)}</text></g>`;
      }
    });
    for (let k = 0; k < n; k++) {
      const a = (-90 + k * seg) * Math.PI / 180;
      html += `<circle cx="${(195 * Math.cos(a)).toFixed(1)}" cy="${(195 * Math.sin(a)).toFixed(1)}" r="3.6" fill="#FFFDF6" stroke="#D9A84E" stroke-width="1.8"/>`;
    }
    svg.innerHTML = html;
  }
  function wheelItemsForMode() {
    if (S.mode === 'person') {
      const stus = students();
      const out = [];
      for (let i = 0; i < stus.length; i++) if (!(S.exclude && S.picked.includes(i))) out.push({ label: CT.studentLabel(i, stus[i]), color: PASTELS[i % PASTELS.length], idx: i });
      return out;
    }
    const g = CT.getGroups();
    return g.list.slice(0, g.count).map((grp, i) => ({ label: grp.name, color: PASTELS[i % PASTELS.length], idx: i }));
  }
  function buildWheelItems() {
    S.wheel.items = wheelItemsForMode();
    buildWheelSVG(S.wheel.items);
  }
  function buildWheelPerson() {
    if (S.mode === 'person') { buildWheelItems(); applyWheelIdleView(); }
  }
  function applyWheelIdleView() {
    const base = S.mode === 'person' ? '누가 뽑힐까요?' : '룰렛을 돌려 1위부터 차례로 뽑아요!';
    if (S.status === 'idle') { els.wheelNow.textContent = base; els.wheelLiveTxt.textContent = base; }
    renderPickedUI();
  }
  function spinWheel(targetIdx, duration) {
    return new Promise((resolve) => {
      const n = S.wheel.items.length; const seg = 360 / n;
      const svg = els.wheelSvg;
      const target = ((360 - targetIdx * seg) % 360 + 360) % 360;
      const cur = ((S.wheel.rotation % 360) + 360) % 360;
      const delta = (target - cur + 360) % 360;
      const jitter = CT.rand(-0.24, 0.24) * seg;
      const R0 = S.wheel.rotation; const final = R0 + 360 * 5 + delta + jitter;
      S.wheel.rotation = final;
      svg.style.transition = 'none'; svg.style.transform = `rotate(${R0}deg)`;
      void svg.offsetWidth;
      svg.style.transition = `transform ${duration}ms cubic-bezier(.15,.62,.1,1)`;
      svg.style.transform = `rotate(${final}deg)`;
      let done = false;
      const int = setInterval(() => { if (!done) CT.audio.tick(); }, 130);
      const fin = () => { if (done) return; done = true; clearInterval(int); svg.removeEventListener('transitionend', fin); resolve(); };
      svg.addEventListener('transitionend', fin);
      setTimeout(fin, duration + 240);
    });
  }
  function showWheelResult(hero, rows, titleTxt) {
    els.resultW.innerHTML = `<div class="pk-result-card" role="dialog" aria-modal="true" aria-label="룰렛 결과">
      <div class="pk-result-top"><span class="pk-result-title">${titleTxt}</span><button class="pk-result-close" type="button" data-rclose aria-label="닫기">✕</button></div>
      <div class="pk-result-hero"><span class="prh-txt">${hero}</span></div>
      <div class="pk-result-rows">${rows || ''}</div>
      <div class="pk-result-btns"><button class="btn ghost big" type="button" data-rclose>✕ 닫기</button><button class="btn primary big" type="button" data-ragain>🔄 다시 돌리기</button></div>
    </div>`;
    els.resultW.hidden = false;
    wireResultButtons(els.resultW);
  }
  async function wheelGroupPick() { return wheelOrderAll(); }

  async function wheelOrderAll() {
    if (S.status !== 'idle') return;
    CT.audio.unlock();
    const token = ++S.token;
    S.status = 'spinning'; updateButtons(); hideResultW(); clearConfetti();
    const g = CT.getGroups(); const count = g.count;
    let remaining = Array.from({ length: count }, (_, i) => i);
    const order = []; let spinNo = 0;
    while (remaining.length) {
      if (token !== S.token) return;
      S.wheel.items = remaining.map((i) => ({ label: g.list[i].name, color: PASTELS[i % PASTELS.length], idx: i }));
      buildWheelSVG(S.wheel.items);
      els.wheelNow.textContent = `${spinNo + 1}위를 뽑는 중…`;
      els.wheelLiveTxt.textContent = `${spinNo + 1}위 뽑는 중…`;
      setSay(`📣 ${spinNo + 1}위 모둠을 뽑고 있어요…`);
      await sleep(180);
      if (token !== S.token) return;
      const target = Math.floor(Math.random() * remaining.length);
      const dur = spinNo === 0 ? 2500 : 1500;
      await spinWheel(target, dur);
      if (token !== S.token) return;
      const winner = S.wheel.items[target];
      order.push(winner); remaining.splice(target, 1); spinNo++;
      setRanks(order.map((w, i) => rankChip(i + 1, w.label, i === 0 ? 'r1' : '')).join(''));
      els.wheelNow.textContent = `${spinNo}위 ${winner.label}!`;
      els.wheelLiveTxt.textContent = `${spinNo}위 ${winner.label}!`;
      CT.audio.wheelResolve();
      confetti(els.fxW, 46);
      if (remaining.length) await sleep(560);
      if (token !== S.token) return;
    }
    S.status = 'done'; S.winner = order[0]; S.order = order;
    const rows = order.map((w, i) => `<div class="pk-rank-row ${i === 0 ? 'r1' : i === 1 ? 'r2' : i === 2 ? 'r3' : ''}"><span class="rk">${i + 1}위</span><span class="rk-name">${CT.esc(w.label)}</span></div>`).join('');
    showWheelResult(`🏆 1위 ${CT.esc(order[0].label)}!`, rows, '📋 모둠 뽑기·순서 결과');
    els.wheelNow.textContent = `🏆 1위 ${order[0].label}!`;
    setSay(`🏆 ${order[0].label} 1등! 발표 순서가 정해졌어요!`);
    updateButtons(); CT.audio.fanfare(); confetti(els.fxW, 150);
  }

  async function wheelPersonPick() {
    if (S.status !== 'idle') return;
    CT.audio.unlock();
    const stus = students();
    let items = wheelItemsForMode();
    if (!items.length) { S.picked = []; savePrefs(); buildWheelItems(); items = S.wheel.items; CT.toast('모두 뽑았어요! 지명 목록을 새로 시작할게요'); renderPickedUI(); }
    const token = ++S.token;
    S.status = 'spinning'; updateButtons(); hideResultW(); clearConfetti();
    setSay('📣 룰렛이 빙글빙글 돌아가요…');
    els.wheelLiveTxt.textContent = '룰렛이 돌아가는 중…';
    els.wheelNow.textContent = '빙글빙글…';
    const target = Math.floor(Math.random() * items.length);
    await spinWheel(target, 3100);
    if (token !== S.token) return;
    const w = items[target]; const name = w.label;
    S.status = 'done'; S.winner = { label: name, idx: w.idx };
    if (S.exclude && !S.picked.includes(w.idx)) S.picked.push(w.idx);
    savePrefs();
    els.wheelNow.textContent = `🎉 ${name}!`;
    els.wheelLiveTxt.textContent = `🎉 ${name}!`;
    setSay(`📣 오늘의 발표자는 ${name} 학생이에요! 박수 짝짝!`);
    showWheelResult(`🎉 ${CT.esc(name)}!`, `<div class="pk-rank-row r1"><span class="rk">발표자</span><span class="rk-name">${w.idx + 1}번 ${CT.esc(name)}</span></div>`, '🎡 개인 뽑기 결과');
    renderPickedUI(); updateButtons();
    confetti(els.fxW, 150); CT.audio.fanfare();
  }

  function wheelAction() {
    if (S.status !== 'idle') return;
    if (S.mode === 'person') return wheelPersonPick();
    return wheelOrderAll();
  }

  /* ───────── 결과/이펙트 비우기 ───────── */
  function hideResult() { els.result.hidden = true; els.result.innerHTML = ''; }
  function hideResultW() { els.resultW.hidden = true; els.resultW.innerHTML = ''; }
  function clearConfetti() {
    S.confettiRun++;
    [els.fx, els.fxW].forEach((cv) => { const c = cv.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height); });
  }
  function confetti(canvas, count) {
    const arena = canvas.parentElement; const r = arena.getBoundingClientRect();
    if (r.width < 10) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr);
    const ctx = canvas.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const run = ++S.confettiRun;
    const W = r.width, H = r.height;
    const parts = [];
    for (let i = 0; i < count; i++) {
      const fromTop = Math.random() < 0.55;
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

  /* ───────── 캐릭터 고르기 모달 ───────── */
  function charCardHtml(c, selId) {
    return `<button type="button" class="char-card ${c.id === selId ? 'sel' : ''}" data-char="${c.id}">
      <span class="cc-art"><img src="${c.img}" alt="${CT.esc(c.name)}" draggable="false"></span><span class="cc-name">${CT.esc(c.name)}</span></button>`;
  }
  function openCharModal(i) {
    const g = CT.getGroups(); const cur = g.list[i];
    const themeNote = S.theme === 'car' ? '지금은 🏎️ 레이싱 — 레이싱카를 골라요' : (S.theme === 'race' ? '지금은 🐾 동물 달리기 — 동물을 골라요' : '동물도 레이싱카도 골라요');
    const modal = CT.openModal(`
      <div class="modal-head"><div class="modal-title">🎭 ${i + 1}모둠 캐릭터 고르기</div><span class="modal-sub">${themeNote}</span><button class="modal-close" type="button" data-close>✕</button></div>
      <div class="gname-row"><span class="lbl">모둠 이름</span><input id="gnameInput" maxlength="10" value="${CT.esc(cur.name)}" placeholder="${i + 1}모둠" autocomplete="off"></div>
      <div class="modal-sec"><div class="modal-sec-title">🐾 동물 친구들</div><div class="char-grid">${CT.sprites.animals.map((c) => charCardHtml(c, cur.charId)).join('')}</div></div>
      <div class="modal-sec"><div class="modal-sec-title">🏎 레이싱카 친구들</div><div class="char-grid">${CT.sprites.cars.map((c) => charCardHtml(c, cur.charId)).join('')}</div></div>
    `, 'wide');
    const input = modal.querySelector('#gnameInput');
    const commitName = () => {
      const gr = CT.getGroups();
      const v = (input.value || '').trim().slice(0, 10);
      gr.list[i].name = v || `${i + 1}모둠`;
      CT.saveGroups(gr);
    };
    modal.querySelector('[data-close]').addEventListener('click', () => { commitName(); CT.closeModal(); afterGroupsChanged(); });
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); commitName(); CT.closeModal(); afterGroupsChanged(); } });
    input.addEventListener('blur', commitName);
    modal.querySelectorAll('.char-card').forEach((b) => b.addEventListener('click', () => {
      commitName();
      const gr = CT.getGroups(); gr.list[i].charId = b.dataset.char; CT.saveGroups(gr);
      CT.audio.pop(); CT.closeModal(); afterGroupsChanged();
    }));
  }
  function afterGroupsChanged() {
    if (isRaceTheme(S.theme) && S.mode !== 'person' && S.status === 'idle') {
      buildRacers(); renderLanes(); layoutRace(); renderCharBar();
    } else if (S.theme === 'wheel') {
      if (S.status === 'idle') { buildWheelItems(); applyWheelIdleView(); }
    }
  }

  /* ───────── 리셋·전환 ───────── */
  function resetToIdle() {
    S.token++;
    cancelAnimationFrame(S.raf);
    hideCount(); hideResult(); hideResultW(); clearConfetti();
    els.wheelSvg.style.transition = 'none';
    els.wheelNow.textContent = '';
    els.wheelPicked.innerHTML = '';
    S.status = 'idle'; S.order = []; S.winner = null; S.liveKey = ''; S.cam = 0; resetFx();
    applyRaceMode();
    updateButtons(); syncTopButtons();
    if (isRaceTheme(S.theme)) {
      els.liveTxt.textContent = S.mode === 'person' ? '누가 뽑힐까요?' : '출발을 기다리는 중!';
      if (S.mode === 'person') {
        setSay('📣 뽑기 버튼을 누르면 두근두근 발표자를 뽑아요!');
      } else {
        setSay('📣 출발 버튼을 누르면 레이스가 시작돼요!');
        setRanks(`<span class="rk-empty">${S.racers.length}개 모둠이 출발선에 섰어요 · 배지를 눌러 캐릭터를 골라요</span>`);
      }
      renderPickedUI();
    } else {
      applyWheelIdleView();
      setSay(S.mode === 'person' ? '📣 룰렛을 돌려 오늘의 발표자를 뽑아요!' : '📣 룰렛을 돌려 1위부터 차례로 뽑아요!');
      setRanks('');
    }
  }
  function switchSetting(kind, val) {
    if (kind === 'mode' && val === S.mode) return;
    if (kind === 'theme' && val === S.theme) return;
    S.token++; cancelAnimationFrame(S.raf);
    if (kind === 'mode') S.mode = val;
    else { S.theme = val; applyThemeDefaults(val); }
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
      if (isRaceTheme(S.theme)) { if (S.mode === 'person') startPersonPick(); else startRace(); }
      else wheelAction();
    });
    els.again.addEventListener('click', () => { CT.audio.tick(); resetToIdle(); });
    [els.exclude, els.excludeW].forEach((b) => b && b.addEventListener('click', () => {
      S.exclude = !S.exclude; savePrefs(); syncExcludeBtn(); CT.audio.tick();
      if (S.theme === 'wheel' && S.mode === 'person') { if (S.status === 'idle') buildWheelItems(); }
      renderPickedUI();
    }));
    els.ranks.addEventListener('click', (e) => { if (e.target.closest('[data-reset-picked]')) resetPicked(); });
    els.charBar.addEventListener('click', (e) => {
      const b = e.target.closest('[data-gchip]'); if (b) openCharModal(Number(b.dataset.gchip));
    });
    if (window.ResizeObserver) {
      let raf = 0;
      new ResizeObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { if (isRaceTheme(S.theme) && S.mode !== 'person') layoutRace(); }); }).observe(els.raceArena);
    } else window.addEventListener('resize', CT.debounce(layoutRace, 120));
  }

  function init() {
    els = {
      modes: $('#pkModes'), themes: $('#pkThemes'), sound: $('#pkSound'), stage: $('#pkStage'),
      raceArena: $('#pkRaceArena'), wheelArena: $('#pkWheelArena'), arenaBadge: $('#pkArenaBadge'), wheelBadge: $('#pkWheelBadge'),
      exclude: $('#pkExclude'), excludeW: $('#pkExcludeW'), live: $('#pkLive'), liveTxt: $('#pkLiveTxt'), wheelLiveTxt: $('#pkWheelLiveTxt'),
      lanes: $('#pkLanes'), raceFx: $('#pkRaceFx'), person: $('#pkPerson'), personName: $('#pkPersonName'), personSub: $('#pkPersonSub'),
      charBar: $('#pkCharBar'), countdown: $('#pkCountdown'), fx: $('#pkFx'), fxW: $('#pkFxW'),
      result: $('#pkResult'), resultW: $('#pkResultW'), say: $('#pkSay'), ranks: $('#pkRanks'), go: $('#pkGo'), again: $('#pkAgain'),
      wheelSvg: $('#wheelSvg'), wheelNow: $('#wheelNow'), wheelPicked: $('#wheelPicked')
    };
    const n = students().length; S.picked = S.picked.filter((i) => i < n && i >= 0);
    syncTopButtons(); syncExcludeBtn(); bind();
    S.status = 'idle';
    resetToIdle();
  }

  CT.picker = {
    init,
    onShow: () => { if (isRaceTheme(S.theme) && S.mode !== 'person') layoutRace(); },
    onRosterChange: () => {
      const n = students().length; S.picked = S.picked.filter((i) => i < n && i >= 0); savePrefs();
      if (S.status === 'idle') resetToIdle();
    },
    get debug() { return S; }
  };
})();
