/* ═══ 🍱 점심시간 화면 — 시계 + 제목 표시 타이머 · NEIS 급식 메뉴 · 공지사항 (v1.6.0) ═══
   · 왼쪽: 날짜·현재 시각(오전/오후 12시간) 아래에 작은 카운트다운 타이머
        제목(한글만: 밥 먹는 시간 / 정리 시간 · 칩은 이모지 🍽️ / 🧹 만 + 직접 수정) · MM : SS 숫자 입력(분·초 글자 라벨 없음) · 시작/일시정지/초기화
        끝나면 교실 도구 공통 알림(학교 종소리 3연속 + 큰 ‘시간 종료!’ 오버레이)
   · 오른쪽 위: 오늘(또는 다음 평일) 중식 — NEIS 급식식단정보(meals.js) · 알레르기 번호 ON/OFF · 새로고침
   · 오른쪽 아래: 오늘의 점심시간 공지사항 — 눌러서 바로 쓰고 localStorage(ct_lunch_v1)에 자동 저장 */
(function () {
  const CT = window.CT;
  const $ = CT.$;
  const STORE = 'ct_lunch_v1';
  /* v1.6.0 r6: 제목은 한글만 — 칩 버튼은 이모지만 보이고, 타이머 제목에는 앞 이모지를 넣지 않는다.
     (이전 버전에 저장된 '🍽️ 밥 먹는 시간' · '🧹 정리 시간' 은 old 로 계속 알아보고 한글 제목으로 바꿔 준다) */
  const PRESETS = [
    { key: 'meal', title: '밥 먹는 시간', old: '🍽️ 밥 먹는 시간', m: 15, s: 0 },
    { key: 'clean', title: '정리 시간', old: '🧹 정리 시간', m: 5, s: 0 }
  ];
  const S = {
    title: PRESETS[0].title, m: 15, s: 0,
    times: { meal: [15, 0], clean: [5, 0] },
    notice: '', showAllergy: true,
    phase: 'idle',              // idle | running | paused
    remain: 0, endAt: 0,
    visible: false
  };
  let els = {};
  let tickTimer = 0, saveTimer = 0;

  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function cleanLine(t, max) {
    return String(t == null ? '' : t).replace(/[\r\n]+/g, ' ').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max || 30);
  }
  function save() { CT.store.set(STORE, { title: S.title, m: S.m, s: S.s, times: S.times, notice: S.notice, showAllergy: S.showAllergy }); }
  function saveSoon() { clearTimeout(saveTimer); saveTimer = setTimeout(save, 220); }
  function flushSave() { clearTimeout(saveTimer); save(); }

  function load() {
    const sv = CT.store.get(STORE, null);
    if (!sv || typeof sv !== 'object') return;
    if (typeof sv.title === 'string' && sv.title.trim()) {
      let t = cleanLine(sv.title, 30);
      const p = PRESETS.find((x) => x.old === t);
      if (p) t = p.title;
      S.title = t;
    }
    if (Number.isFinite(Number(sv.m))) S.m = CT.clamp(Math.floor(Number(sv.m)), 0, 99);
    if (Number.isFinite(Number(sv.s))) S.s = CT.clamp(Math.floor(Number(sv.s)), 0, 59);
    if (sv.times && typeof sv.times === 'object') {
      PRESETS.forEach((p) => {
        const t = sv.times[p.key];
        if (Array.isArray(t)) S.times[p.key] = [CT.clamp(Math.floor(Number(t[0])) || 0, 0, 99), CT.clamp(Math.floor(Number(t[1])) || 0, 0, 59)];
      });
    }
    if (typeof sv.notice === 'string') S.notice = sv.notice.slice(0, 600);
    if (typeof sv.showAllergy === 'boolean') S.showAllergy = sv.showAllergy;
  }
  function presetOf(title) { return PRESETS.find((p) => p.title === title || p.old === title) || null; }

  /* ── 시계 (오전/오후 12시간) ── */
  function renderClock() {
    if (!els.date) return;
    const now = new Date();
    const h = now.getHours();
    if (els.date) els.date.textContent = `${now.getMonth() + 1}월 ${now.getDate()}일 ${CT.WEEK_FULL[now.getDay()]}`;
    if (els.ampm) els.ampm.textContent = h < 12 ? '오전' : '오후';
    if (els.hm) els.hm.textContent = CT.pad2(h % 12 || 12) + ':' + CT.pad2(now.getMinutes());
  }

  /* ── 타이머 ── */
  function setDigits(ms) {
    const t = Math.max(0, Math.ceil(ms / 1000));
    if (els.minTxt) els.minTxt.textContent = CT.pad2(Math.floor(t / 60));
    if (els.secTxt) els.secTxt.textContent = CT.pad2(t % 60);
  }
  function stopTick() { clearInterval(tickTimer); tickTimer = 0; }
  function ensureTick() { if (!tickTimer) tickTimer = setInterval(onTick, 200); }
  function onTick() {
    if (S.phase !== 'running') { stopTick(); return; }
    const rem = S.endAt - Date.now();
    if (rem <= 0) {
      S.phase = 'idle'; S.remain = 0; stopTick();
      renderTimer();
      CT.audio.timerDone();
      if (CT.doneAlert) CT.doneAlert.show({ sub: '점심시간 타이머가 끝났어요!' });
      return;
    }
    setDigits(rem);
  }
  function renderTimer() {
    if (!els.title) return;
    const p = presetOf(S.title);
    if (document.activeElement !== els.title && els.title.textContent !== S.title) els.title.textContent = S.title;
    if (els.chips) els.chips.querySelectorAll('[data-lpreset]').forEach((b) => b.classList.toggle('on', !!p && b.dataset.lpreset === p.key));
    const idle = S.phase === 'idle';
    if (els.digits) els.digits.hidden = idle;
    if (els.inputs) els.inputs.hidden = !idle;
    if (idle) {
      if (document.activeElement !== els.minIn && els.minIn) els.minIn.value = String(S.m);
      if (document.activeElement !== els.secIn && els.secIn) els.secIn.value = CT.pad2(S.s);
      setDigits((S.m * 60 + S.s) * 1000);
    } else {
      setDigits(S.phase === 'running' ? Math.max(0, S.endAt - Date.now()) : S.remain);
    }
    if (els.start) els.start.textContent = S.phase === 'running' ? '⏸ 일시정지' : S.phase === 'paused' ? '▶ 계속' : '▶ 시작';
    if (els.timer) { els.timer.classList.toggle('running', S.phase === 'running'); els.timer.classList.toggle('paused', S.phase === 'paused'); }
  }
  function onStart() {
    CT.audio.unlock();
    if (S.phase === 'running') {
      S.remain = Math.max(0, S.endAt - Date.now()); S.phase = 'paused'; stopTick(); renderTimer(); return;
    }
    if (S.phase === 'idle') {
      const total = (S.m * 60 + S.s) * 1000;
      if (total <= 0) { CT.toast('분이나 초를 먼저 넣어 주세요'); if (els.minIn) els.minIn.focus(); return; }
      S.remain = total;
    }
    S.endAt = Date.now() + S.remain; S.phase = 'running'; CT.audio.pop();
    ensureTick(); renderTimer();
  }
  function onReset() {
    stopTick(); S.phase = 'idle'; S.remain = 0; S.endAt = 0;
    renderTimer(); CT.audio.tick();
  }
  function syncTimeFromInputs() {
    const m = CT.clamp(parseInt(String(els.minIn.value).replace(/[^\d]/g, ''), 10) || 0, 0, 99);
    const s = CT.clamp(parseInt(String(els.secIn.value).replace(/[^\d]/g, ''), 10) || 0, 0, 59);
    S.m = m; S.s = s;
    const p = presetOf(S.title);
    if (p) S.times[p.key] = [m, s];
    saveSoon();
  }
  function applyPreset(key) {
    const p = PRESETS.find((x) => x.key === key); if (!p) return;
    stopTick(); S.phase = 'idle'; S.remain = 0; S.endAt = 0;
    S.title = p.title;
    const t = S.times[key] || [p.m, p.s];
    S.m = t[0]; S.s = t[1];
    save(); renderTimer(); CT.audio.tick();
  }

  /* ── 급식 메뉴 ── */
  function renderMeal(st) {
    if (!els.mealBody) return;
    st = st || (CT.meals ? CT.meals.state() : { status: 'noschool' });
    els.mealLbl.textContent = '오늘의 급식';
    els.mealDate.textContent = '';
    els.kcal.hidden = true;
    els.allergy.hidden = true;
    if (els.refresh) { els.refresh.hidden = false; els.refresh.disabled = st.status === 'loading'; }
    if (st.status === 'noschool') {
      if (els.refresh) els.refresh.hidden = true;
      els.mealBody.innerHTML = '<div class="lu-meal-empty"><p>설정에서 학교를 지정하면 급식표가 자동으로 나와요</p><button class="lu-meal-setbtn" type="button" data-luact="settings">⚙️ 설정 열기</button></div>';
      return;
    }
    if (st.status === 'loading') {
      els.mealBody.innerHTML = '<div class="lu-meal-empty loading"><span class="lu-loading">급식을 불러오는 중<i>.</i><i>.</i><i>.</i></span></div>';
      return;
    }
    if (st.status === 'none') {
      els.mealBody.innerHTML = `<div class="lu-meal-empty"><p>${CT.esc(st.msg || '급식 정보가 없어요')}</p><button class="lu-meal-setbtn" type="button" data-luact="settings">⚙️ 학교 설정</button></div>`;
      return;
    }
    if (st.status === 'error') {
      els.mealBody.innerHTML = `<div class="lu-meal-empty err"><p>${CT.esc(st.msg || '급식을 불러오지 못했어요')}</p><button class="lu-meal-setbtn" type="button" data-luact="retry">↻ 다시 시도</button></div>`;
      return;
    }
    els.mealLbl.textContent = st.isToday ? '오늘의 급식' : '다음 급식';
    els.mealDate.textContent = st.dateLabel || '';
    if (st.kcal) { els.kcal.textContent = st.kcal; els.kcal.hidden = false; }
    const anyCodes = (st.dishes || []).some((d) => d.codes && d.codes.length);
    els.allergy.hidden = !anyCodes;
    els.allergy.classList.toggle('on', !!S.showAllergy);
    els.allergy.textContent = S.showAllergy ? '알레르기 번호 ON' : '알레르기 번호 OFF';
    els.mealBody.innerHTML = '<ul class="lu-dishes">' + (st.dishes || []).map((d) =>
      '<li class="lu-dish"><span class="lu-dname">' + CT.esc(d.name) + '</span>' +
      (S.showAllergy && d.codes && d.codes.length ? '<span class="lu-alms" aria-label="알레르기 번호">' + d.codes.map((c) => `<b>${c}</b>`).join('') + '</span>' : '') +
      '</li>').join('') + '</ul>';
  }

  /* ── 공지사항 ── */
  function renderNotice(force) {
    if (!els.notice) return;
    if (!force && document.activeElement === els.notice) return;
    if (els.notice.textContent !== S.notice) els.notice.textContent = S.notice;
  }
  function onNoticeInput() {
    S.notice = String(els.notice.innerText || '').replace(/\u00a0/g, ' ').replace(/\r/g, '').slice(0, 600);
    saveSoon();
  }
  function onNoticeBlur() {
    if (!String(els.notice.textContent || '').trim()) { S.notice = ''; els.notice.innerHTML = ''; flushSave(); return; }
    S.notice = String(els.notice.innerText || '').replace(/\u00a0/g, ' ').replace(/\r/g, '').replace(/\s+$/, '').slice(0, 600);
    if (els.notice.textContent !== S.notice) els.notice.textContent = S.notice;
    flushSave();
  }
  function onNoticePaste(e) {
    e.preventDefault();
    const txt = String((e.clipboardData || window.clipboardData).getData('text') || '').replace(/\r/g, '').slice(0, 600);
    try { document.execCommand('insertText', false, txt); } catch (err) { els.notice.textContent = String(els.notice.textContent || '') + txt; }
  }

  function build() {
    if (els.date) return;
    els = {
      date: $('#luDate'), ampm: $('#luAmpm'), hm: $('#luHm'), timer: $('#luTimer'), title: $('#luTitle'), chips: $('#luChips'),
      digits: $('#luDigits'), minTxt: $('#luMinTxt'), secTxt: $('#luSecTxt'), inputs: $('#luInputs'), minIn: $('#luMin'), secIn: $('#luSec'),
      start: $('#luStart'), reset: $('#luReset'),
      mealLbl: $('#luMealLbl'), mealDate: $('#luMealDate'), kcal: $('#luKcal'), allergy: $('#luAllergy'), refresh: $('#luMealRefresh'), mealBody: $('#luMealBody'),
      notice: $('#luNotice')
    };
  }

  function init() {
    build(); load();
    if (els.chips) els.chips.addEventListener('click', (e) => {
      const b = e.target.closest('[data-lpreset]'); if (!b) return;
      applyPreset(b.dataset.lpreset);
    });
    if (els.title) {
      els.title.addEventListener('input', () => {
        S.title = cleanLine(els.title.textContent, 30); saveSoon();
        const p = presetOf(S.title);
        if (els.chips) els.chips.querySelectorAll('[data-lpreset]').forEach((b) => b.classList.toggle('on', !!p && b.dataset.lpreset === p.key));
      });
      els.title.addEventListener('focusout', () => {
        let v = cleanLine(els.title.textContent, 30);
        if (!v) v = PRESETS[0].title;
        S.title = v; flushSave();
        if (els.title.textContent !== v) els.title.textContent = v;
        renderTimer();
      });
      els.title.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); els.title.blur(); } });
      els.title.addEventListener('paste', (e) => {
        e.preventDefault();
        const txt = cleanLine((e.clipboardData || window.clipboardData).getData('text'), 30);
        try { document.execCommand('insertText', false, txt); } catch (err) { els.title.textContent = cleanLine(els.title.textContent + txt, 30); }
      });
    }
    [els.minIn, els.secIn].forEach((inp) => {
      if (!inp) return;
      inp.addEventListener('input', () => { inp.value = inp.value.replace(/[^\d]/g, '').slice(0, 2); syncTimeFromInputs(); setDigits((S.m * 60 + S.s) * 1000); });
      inp.addEventListener('blur', () => {
        if (inp === els.minIn) inp.value = String(S.m);
        else inp.value = CT.pad2(S.s);
        syncTimeFromInputs(); flushSave(); renderTimer();
      });
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); inp.blur(); } });
    });
    if (els.start) els.start.addEventListener('click', onStart);
    if (els.reset) els.reset.addEventListener('click', onReset);
    if (els.notice) {
      els.notice.addEventListener('input', onNoticeInput);
      els.notice.addEventListener('focusout', onNoticeBlur);
      els.notice.addEventListener('paste', onNoticePaste);
    }
    if (els.allergy) els.allergy.addEventListener('click', () => { S.showAllergy = !S.showAllergy; save(); renderMeal(); CT.audio.tick(); });
    if (els.refresh) els.refresh.addEventListener('click', () => { if (CT.meals) { CT.audio.tick(); CT.meals.refresh(); } });
    if (els.mealBody) els.mealBody.addEventListener('click', (e) => {
      const b = e.target.closest('[data-luact]'); if (!b) return;
      const act = b.dataset.luact;
      if (act === 'settings') { CT.audio.tick(); if (CT.settings) CT.settings.open('meals'); }
      else if (act === 'retry') { CT.audio.tick(); if (CT.meals) CT.meals.refresh(); }
    });
    if (CT.meals) CT.meals.onUpdate((st) => { if (els.mealBody) renderMeal(st); });
    setInterval(renderClock, 1000);
    renderClock();
  }

  function onShow() {
    build();
    S.visible = true;
    renderClock(); renderTimer(); renderNotice(true); renderMeal();
    if (CT.meals) CT.meals.load(false);
  }
  function onHide() { S.visible = false; }   // 타이머는 돌아가는 중이면 계속 · 예약된 저장(saveSoon)은 그대로 마저 저장

  CT.lunch = {
    init, onShow, onHide, renderMeal, renderTimer,
    debug: S,
    get phase() { return S.phase; },
    get remain() { return S.phase === 'running' ? Math.max(0, S.endAt - Date.now()) : S.remain; }
  };
})();
