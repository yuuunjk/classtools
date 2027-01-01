/* ═══ ⑤ 발표 뽑기 — 개인/모둠/모둠 순서 · 달리기(동물·레이싱카) / 룰렛 ═══ */
(function () {
  const CT = window.CT;
  const $ = CT.$;
  const IMG_W = 1344, IMG_H = 756, TRACK_SRC_Y = 278, FINISH_SRC_X = 1150;
  const PASTELS = ['#F59A8B', '#F7C26B', '#9AD8A8', '#8FC0F0', '#D3A4E8', '#F7A8C8', '#8FD8D2', '#F2D06B'];
  const CONFETTI_COLORS = ['#F5A623', '#E05545', '#3FA65B', '#3D8BDB', '#E87BA4', '#FFD84D', '#8B5CD6', '#FFF6DC'];

  const S = {
    mode: 'group', theme: 'race', status: 'idle', // idle|countdown|running|spinning|done
    exclude: false, picked: [],
    groups: null, racers: [], order: [], winner: null,
    token: 0, raf: 0, geo: null, liveKey: '', countTimer: null, confettiRun: 0,
    wheel: { items: [], rotation: 0 }
  };
  let els = {};

  const prefs = CT.store.get('ct_pick_prefs_v1', null) || {};
  if (['person', 'group', 'order'].includes(prefs.mode)) S.mode = prefs.mode;
  if (['race', 'wheel'].includes(prefs.theme)) S.theme = prefs.theme;
  S.exclude = !!CT.store.get('ct_pick_exclude_v1', false);
  S.picked = (CT.store.get('ct_picked_v1', []) || []).filter((i) => Number.isInteger(i));
  function savePrefs() {
    CT.store.set('ct_pick_prefs_v1', { mode: S.mode, theme: S.theme });
    CT.store.set('ct_pick_exclude_v1', S.exclude);
    CT.store.set('ct_picked_v1', S.picked);
  }
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const students = () => CT.getStudents();

  /* ───────── 공용 UI ───────── */
  function badgeText() {
    const n = S.groups ? S.groups.count : CT.getGroups().count;
    if (S.mode === 'person') return S.theme === 'race' ? `🙋 개인 뽑기 · ${students().length}명` : `🎡 개인 뽑기 · ${students().length}명`;
    const m = S.mode === 'group' ? '모둠 뽑기' : '모둠 순서';
    return S.theme === 'race' ? `🏁 ${n}개 모둠 · ${m}` : `🎡 ${n}개 모둠 · ${m}`;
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
    if (S.theme === 'race') {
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
  function buildRacers() {
    S.groups = CT.getGroups();
    S.racers = [];
    for (let i = 0; i < S.groups.count; i++) {
      const g = S.groups.list[i]; const ch = charOf(g.charId);
      S.racers.push({ gIdx: i, charId: ch.id, name: ch.name, tag: `${g.name} ${ch.name}`, tc: ch.tc, p: 0, T: 0, profile: null, finished: false, finishPos: 0, el: null, laneTop: 0, laneBottom: 0, lastDust: 0 });
    }
  }
  function renderLanes() {
    const n = S.racers.length;
    if (!n) { els.lanes.innerHTML = ''; return; }
    let html = '';
    for (let k = 1; k < n; k++) html += `<div class="lane-line" data-l="${k}"></div>`;
    html += `<div class="lane-base" data-l="0"></div>`;
    S.racers.forEach((r, i) => {
      const ch = charOf(r.charId);
      html += `<div class="runner" data-g="${i}" style="--tc:${ch.tc};z-index:${2 + i}">
        <div class="runner-inner">
          <div class="runner-tag" style="--tc:${ch.tc}">${CT.esc(r.tag)}</div>
          <div class="runner-bounce">
            <div class="runner-lean">
              <div class="speedlines"><i></i><i></i><i></i></div>
              <div class="boost-fx"><i></i><i></i><i></i></div>
              <div class="sprite">${ch.svg}</div>
            </div>
          </div>
          <div class="stumble-tag">주춤!</div>
          <div class="dust-layer"></div>
        </div>
      </div>`;
    });
    els.lanes.innerHTML = html;
    S.racers.forEach((r, i) => { r.el = els.lanes.querySelector(`.runner[data-g="${i}"]`); });
  }
  function computeGeo(n) {
    const r = els.raceArena.getBoundingClientRect();
    const w = r.width, h = r.height;
    if (w < 20 || h < 20) return null;
    const aspect = w / h;
    const zoom = aspect >= 1.35 ? 1.2 : aspect >= 0.95 ? 1.12 : 1.08; // 트랙이 화면을 더 채우도록 살짝 확대 (오른쪽·아래 맞춤)
    const sc = Math.max(w / IMG_W, h / IMG_H) * zoom;
    const offX = w - IMG_W * sc, offY = h - IMG_H * sc; // 오른쪽·아래 맞춤
    const trackTop = CT.clamp(offY + TRACK_SRC_Y * sc, 40, h * 0.6);
    const bottomPad = S.mode === 'person' ? 10 : Math.min(48, h * 0.11);
    const laneH = Math.max(18, (h - bottomPad - trackTop) / Math.max(1, n));
    const startX = Math.max(w * 0.055, Math.min(44, w * 0.105));
    const finishX = CT.clamp(offX + FINISH_SRC_X * sc, w * 0.52, w * 0.9);
    return { w, h, sc, offX, offY, trackTop, laneH, startX, finishX, bottomPad };
  }
  function layoutRace() {
    // 배경도 계산한 지도와 똑같이 맞춰 두어(확대 포함) 레인·결승선이 배경과 정확히 겹치게
    if (S.theme === 'race' && S.mode !== 'person') {
      const gb = computeGeo(S.racers.length || 1);
      if (gb) {
        els.raceArena.style.backgroundSize = `${(IMG_W * gb.sc).toFixed(1)}px ${(IMG_H * gb.sc).toFixed(1)}px`;
        els.raceArena.style.backgroundPosition = `${gb.offX.toFixed(1)}px ${gb.offY.toFixed(1)}px`;
      }
    }
    if (S.mode === 'person' || S.theme !== 'race') return;
    const n = S.racers.length; if (!n) return;
    const g = computeGeo(n); if (!g) return;
    S.geo = g;
    els.lanes.querySelectorAll('.lane-line').forEach((el) => {
      const k = Number(el.dataset.l); el.style.top = (g.trackTop + k * g.laneH).toFixed(1) + 'px';
    });
    const base = els.lanes.querySelector('.lane-base'); if (base) base.style.top = g.trackTop.toFixed(1) + 'px';
    S.racers.forEach((r, i) => {
      if (!r.el) return;
      r.laneTop = g.trackTop + i * g.laneH;
      r.laneBottom = g.trackTop + (i + 1) * g.laneH - 1;
      // 이름표(약 18px)까지 한 레인 안에 들어오도록 스프라이트 높이를 맞춤
      const sprH = CT.clamp(g.laneH - 18, 18, 96);
      r.el.style.setProperty('--w', (sprH * 1.4).toFixed(1) + 'px');
      r.el.style.setProperty('--spr-h', sprH.toFixed(1) + 'px');
      r.el.style.fontSize = '';
      if (S.status === 'idle' || S.status === 'countdown') {
        r.el.style.transform = `translate3d(${g.startX.toFixed(1)}px, ${r.laneBottom.toFixed(1)}px, 0)`;
      } else if (S.status === 'done' && r.finished) {
        const x = g.startX + (g.finishX - g.startX) + (r.finishPos === 1 ? 12 : 0);
        r.el.style.transform = `translate3d(${x.toFixed(1)}px, ${r.laneBottom.toFixed(1)}px, 0)`;
      }
    });
  }

  function renderCharBar() {
    if (S.theme !== 'race' || S.mode === 'person' || S.status !== 'idle') { els.charBar.hidden = true; return; }
    els.charBar.hidden = false;
    const g = CT.getGroups();
    els.charBar.innerHTML = g.list.slice(0, g.count).map((grp, i) => {
      const ch = charOf(grp.charId);
      return `<button type="button" class="gchip" data-gchip="${i}" style="--tc:${ch.tc};--tt:${ch.tt}">
        <span class="gchip-thumb">${ch.svg}</span><span class="gchip-name">${CT.esc(grp.name)} ${CT.esc(ch.name)}</span><span class="gchip-pen">✎</span></button>`;
    }).join('') + `<span class="pk-char-hint">배지를 눌러 캐릭터·모둠 이름을 바꿔요</span>`;
  }

  function applyRaceMode() {
    // 아레나 표시 & 오버레이
    els.raceArena.hidden = S.theme !== 'race';
    els.wheelArena.hidden = S.theme !== 'wheel';
    const isRace = S.theme === 'race';
    if (isRace) {
      const person = S.mode === 'person';
      els.lanes.style.display = person ? 'none' : '';
      els.person.hidden = !person;
      els.arenaBadge.textContent = badgeText();
      els.live.hidden = false;
      els.exclude.hidden = !person;
      if (!person) { buildRacers(); renderLanes(); layoutRace(); }
      else {
        els.lanes.innerHTML = '';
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
    if (shapeR < 0.28) shapeF = (tau) => 1.45 - 1.1 * Math.min(1, tau / 0.9);          // 초반 선두형
    else if (shapeR < 0.58) shapeF = (tau) => 0.65 + 0.9 * Math.pow(tau, 1.3);          // 후반 역전형
    else if (shapeR < 0.76) shapeF = (tau) => 0.85 + 0.4 * Math.sin(tau * Math.PI);     // 중반형
    else shapeF = () => 1;                                                              // 골고루형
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
    const dash = CT.rand(0.55, 1.9); // 출발 대시 강도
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
    buildRacers(); renderLanes(); layoutRace();
    els.charBar.hidden = true;
    hideResult(); hideResultW(); clearConfetti();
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
    confetti(els.fx, 170);
    CT.audio.fanfare();
    els.liveTxt.textContent = `1위 ${r.tag}!`;
    setSay(S.mode === 'group' ? `🎉 ${r.tag} 1등! 오늘의 발표 모둠이에요!` : `🏁 ${r.tag}가 1등으로 골인!`);
  }

  function runRace(token) {
    S.profiles = makeProfiles(S.racers.length);
    S.racers.forEach((r, i) => {
      r.profile = S.profiles[i]; r.T = r.profile.T; r.finished = false; r.finishPos = 0; r.p = 0; r.lastDust = 0;
      r.el.classList.add('running'); r.el.classList.remove('finished', 'win', 'boosting', 'slow', 'fast');
    });
    S.status = 'running'; S.order = []; S.finishCount = 0; S.liveKey = '';
    updateButtons();
    const start = performance.now();
    const g = S.geo || computeGeo(S.racers.length);
    const step = (now) => {
      if (token !== S.token) return;
      const t = (now - start) / 1000;
      let allDone = true, leader = null, leadP = -1;
      const ranked = [];
      S.racers.forEach((r, i) => {
        const pr = r.profile;
        const tt = Math.min(t, r.T);
        r.p = pr.pAt(tt);
        const st = pr.stateAt(tt);
        if (t < r.T) allDone = false;
        else if (!r.finished) {
          r.finished = true; r.finishPos = ++S.finishCount;
          r.el.classList.remove('running', 'boosting', 'slow', 'fast');
          r.el.classList.add('finished');
          S.order.push(r);
          if (r.finishPos === 1) onFirstFinish(r);
        }
        if (r.p > leadP) { leadP = r.p; leader = r; }
        ranked.push(r);
        // 시각 효과
        if (r.el) {
          const cyc = t * 15 + i * 1.3;
          const bounceAmp = r.finished ? 0 : Math.min(7, 2.5 + st.factor * 3.2);
          const by = r.finished ? 0 : -Math.abs(Math.sin(cyc)) * bounceAmp;
          const lean = r.finished ? 0 : (-3 - Math.min(6, st.factor * 3.4)) + Math.sin(cyc * 0.5) * 1.2;
          const x = g.startX + r.p * (g.finishX - g.startX) + (r.finished && r.finishPos === 1 ? 12 : 0);
          r.el.style.transform = `translate3d(${x.toFixed(1)}px, ${(r.laneBottom + by).toFixed(1)}px, 0)`;
          const ln = r.el.querySelector('.runner-lean'); if (ln) ln.style.transform = `rotate(${lean.toFixed(1)}deg)`;
          const anim = r.finished ? 0.22 : CT.clamp(0.2 / (0.55 + st.factor * 0.6), 0.1, 0.34);
          r.el.style.setProperty('--anim', anim.toFixed(3) + 's');
          r.el.classList.toggle('fast', !r.finished && st.factor > 1.05);
          r.el.classList.toggle('boosting', !r.finished && st.boost && t > 0.2);
          r.el.classList.toggle('slow', !r.finished && st.stumble);
          if (!r.finished && t > 0.05 && now - r.lastDust > (st.boost ? 55 : 90)) { r.lastDust = now; spawnDust(r, st); }
        }
      });
      // 실시간 전광판 · 순위
      const sorted = ranked.slice().sort((a, b) => (b.finished ? 1e6 - b.finishPos : b.p) - (a.finished ? 1e6 - a.finishPos : a.p));
      const key = sorted.map((r) => r.gIdx).join(',') + '|' + (leader ? leader.gIdx : '');
      if (key !== S.liveKey && t > 0.12) {
        S.liveKey = key;
        const top = sorted[0];
        els.liveTxt.textContent = `1위 ${top.tag}!`;
        setSay(`📣 ${top.tag}가 1등으로 질주 중! 다 같이 응원해요!`);
        setRanks(sorted.slice(0, 4).map((r, k) => rankChip(k + 1, r.tag, k === 0 ? 'r1' : '')).join(''));
      }
      if (allDone) { finishRace(token); return; }
      S.raf = requestAnimationFrame(step);
    };
    S.raf = requestAnimationFrame(step);
  }

  function spawnDust(r, st) {
    const layer = r.el.querySelector('.dust-layer'); if (!layer) return;
    const d = document.createElement('i'); d.className = 'dust';
    const sz = CT.randInt(7, 13);
    d.style.width = sz + 'px'; d.style.height = sz + 'px';
    d.style.left = CT.rand(-2, 14) + 'px'; d.style.bottom = '1px';
    d.style.animationDuration = CT.rand(0.42, 0.62) + 's';
    layer.appendChild(d); setTimeout(() => d.remove(), 700);
    if (st.boost) {
      for (let k = 0; k < 2; k++) {
        const sp = document.createElement('i'); sp.className = 'spark';
        const s2 = CT.randInt(5, 9); sp.style.width = s2 + 'px'; sp.style.height = s2 + 'px';
        sp.style.left = CT.rand(-8, 10) + 'px'; sp.style.bottom = CT.rand(18, 55) + '%';
        sp.style.setProperty('--sx', CT.randInt(-34, -12) + 'px'); sp.style.setProperty('--sy', CT.randInt(-30, -8) + 'px');
        sp.style.animationDuration = CT.rand(0.35, 0.6) + 's';
        layer.appendChild(sp); setTimeout(() => sp.remove(), 650);
      }
    }
  }

  function finishRace(token) {
    if (token !== S.token) return;
    S.status = 'done'; hideCount(); updateButtons(); renderCharBar();
    const order = S.order.slice();
    // 혹시 시간 안에 못 들어온 선수가 있으면 남은 순서대로 붙임
    if (order.length < S.racers.length) {
      S.racers.filter((r) => !order.includes(r)).sort((a, b) => b.p - a.p).forEach((r) => order.push(r));
    }
    const winner = order[0];
    const rows = order.map((r, i) => `<div class="pk-rank-row ${i === 0 ? 'r1' : i === 1 ? 'r2' : i === 2 ? 'r3' : ''}"><span class="rk">${i + 1}위</span><span>${CT.esc(r.tag)}</span></div>`).join('');
    if (S.mode === 'group') {
      els.result.innerHTML = `<div class="pk-result-top"><span class="pk-result-title">🏆 모둠 뽑기 결과</span><button class="pk-result-close" type="button">✕</button></div>
        <div class="pk-result-hero">🎉 ${CT.esc(winner.tag)}!</div>${rows}`;
      els.liveTxt.textContent = `1위 ${winner.tag}!`;
      setSay(`🎉 ${winner.tag} 1등! 오늘의 발표 모둠이에요!`);
    } else {
      els.result.innerHTML = `<div class="pk-result-top"><span class="pk-result-title">📋 발표 순서 결과</span><button class="pk-result-close" type="button">✕</button></div>
        <div class="pk-result-hero">🏆 1위 ${CT.esc(winner.tag)}!</div>${rows}`;
      els.liveTxt.textContent = `1위 ${winner.tag}!`;
      setSay(`🏆 ${winner.tag} 1등! 발표 순서가 정해졌어요!`);
    }
    els.result.hidden = false;
    els.result.querySelector('.pk-result-close').addEventListener('click', () => { els.result.hidden = true; });
    setRanks(order.map((r, i) => rankChip(i + 1, r.tag, i === 0 ? 'r1' : '')).join(''));
    els.reason = null;
    if (winner && winner.el && !winner.el.classList.contains('win')) { winner.el.classList.add('win'); confetti(els.fx, 150); CT.audio.fanfare(); }
    else { CT.audio.pop(); }
    layoutRace();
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
    const base = S.mode === 'person' ? '누가 뽑힐까요?' : (S.mode === 'group' ? '룰렛을 돌려 볼까요?' : '1위부터 차례로 뽑아요!');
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
    els.resultW.innerHTML = `<div class="pk-result-top"><span class="pk-result-title">${titleTxt}</span><button class="pk-result-close" type="button">✕</button></div>
      <div class="pk-result-hero">${hero}</div>${rows || ''}`;
    els.resultW.hidden = false;
    els.resultW.querySelector('.pk-result-close').addEventListener('click', () => { els.resultW.hidden = true; });
  }

  async function wheelGroupPick() {
    if (S.status !== 'idle') return;
    CT.audio.unlock();
    const token = ++S.token;
    S.status = 'spinning'; updateButtons(); hideResultW(); clearConfetti();
    setSay('📣 룰렛이 빙글빙글 돌아가요…'); setRanks('');
    els.wheelLiveTxt.textContent = '룰렛이 돌아가는 중…';
    const items = S.wheel.items;
    const target = Math.floor(Math.random() * items.length);
    els.wheelNow.textContent = '빙글빙글…';
    await spinWheel(target, 3100);
    if (token !== S.token) return;
    const w = items[target];
    S.status = 'done'; S.winner = w; S.order = [w];
    els.wheelNow.textContent = `🎉 ${w.label}!`;
    els.wheelLiveTxt.textContent = `🎉 ${w.label}!`;
    setSay(`🎉 ${w.label}가 뽑혔어요! 오늘의 발표 모둠이에요!`);
    setRanks(rankChip(1, w.label, 'r1'));
    showWheelResult(`🎉 ${CT.esc(w.label)}!`, `<div class="pk-rank-row r1"><span class="rk">당첨</span><span>${CT.esc(w.label)}</span></div>`, '🎡 룰렛 결과');
    updateButtons();
    confetti(els.fxW, 160); CT.audio.fanfare();
  }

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
    const rows = order.map((w, i) => `<div class="pk-rank-row ${i === 0 ? 'r1' : i === 1 ? 'r2' : i === 2 ? 'r3' : ''}"><span class="rk">${i + 1}위</span><span>${CT.esc(w.label)}</span></div>`).join('');
    showWheelResult(`🏆 1위 ${CT.esc(order[0].label)}!`, rows, '📋 발표 순서 결과');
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
    showWheelResult(`🎉 ${CT.esc(name)}!`, `<div class="pk-rank-row r1"><span class="rk">발표자</span><span>${w.idx + 1}번 ${CT.esc(name)}</span></div>`, '🎡 개인 뽑기 결과');
    renderPickedUI(); updateButtons();
    confetti(els.fxW, 150); CT.audio.fanfare();
  }

  function wheelAction() {
    if (S.status !== 'idle') return;
    if (S.mode === 'person') return wheelPersonPick();
    if (S.mode === 'group') return wheelGroupPick();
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
      <span class="cc-art">${c.svg}</span><span class="cc-name">${CT.esc(c.name)}</span></button>`;
  }
  function openCharModal(i) {
    const g = CT.getGroups(); const cur = g.list[i];
    const modal = CT.openModal(`
      <div class="modal-head"><div class="modal-title">🎭 ${i + 1}모둠 캐릭터 고르기</div><span class="modal-sub">동물도 레이싱카도 골라요</span><button class="modal-close" type="button" data-close>✕</button></div>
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
    if (S.theme === 'race' && S.mode !== 'person' && S.status === 'idle') {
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
    S.status = 'idle'; S.order = []; S.winner = null; S.liveKey = '';
    applyRaceMode(); // 레인/휠/배지 새로 그림
    updateButtons(); syncTopButtons();
    if (S.theme === 'race') {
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
      setSay(S.mode === 'person' ? '📣 룰렛을 돌려 오늘의 발표자를 뽑아요!' : '📣 룰렛을 돌려 볼까요?');
      setRanks('');
    }
  }
  function switchSetting(kind, val) {
    if (kind === 'mode' && val === S.mode) return;
    if (kind === 'theme' && val === S.theme) return;
    S.token++; cancelAnimationFrame(S.raf);
    if (kind === 'mode') S.mode = val; else S.theme = val;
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
      if (S.theme === 'race') { if (S.mode === 'person') startPersonPick(); else startRace(); }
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
      new ResizeObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { if (S.theme === 'race' && S.mode !== 'person') layoutRace(); }); }).observe(els.raceArena);
    } else window.addEventListener('resize', CT.debounce(layoutRace, 120));
  }

  function init() {
    els = {
      modes: $('#pkModes'), themes: $('#pkThemes'), sound: $('#pkSound'), stage: $('#pkStage'),
      raceArena: $('#pkRaceArena'), wheelArena: $('#pkWheelArena'), arenaBadge: $('#pkArenaBadge'), wheelBadge: $('#pkWheelBadge'),
      exclude: $('#pkExclude'), excludeW: $('#pkExcludeW'), live: $('#pkLive'), liveTxt: $('#pkLiveTxt'), wheelLiveTxt: $('#pkWheelLiveTxt'),
      lanes: $('#pkLanes'), person: $('#pkPerson'), personName: $('#pkPersonName'), personSub: $('#pkPersonSub'),
      charBar: $('#pkCharBar'), countdown: $('#pkCountdown'), fx: $('#pkFx'), fxW: $('#pkFxW'),
      result: $('#pkResult'), resultW: $('#pkResultW'), say: $('#pkSay'), ranks: $('#pkRanks'), go: $('#pkGo'), again: $('#pkAgain'),
      wheelSvg: $('#wheelSvg'), wheelNow: $('#wheelNow'), wheelPicked: $('#wheelPicked')
    };
    // 명단이 줄었다면 지명 목록 정리
    const n = students().length; S.picked = S.picked.filter((i) => i < n && i >= 0);
    syncTopButtons(); syncExcludeBtn(); bind();
    S.status = 'idle';
    resetToIdle();
  }

  CT.picker = {
    init,
    onShow: () => { if (S.theme === 'race' && S.mode !== 'person') layoutRace(); },
    onRosterChange: () => {
      const n = students().length; S.picked = S.picked.filter((i) => i < n && i >= 0); savePrefs();
      if (S.status === 'idle') resetToIdle();
    },
    get debug() { return S; }
  };
})();
