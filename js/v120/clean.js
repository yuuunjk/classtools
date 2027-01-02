/* ═══ ⑥ 청소·1인1역 타이머 ═══ */
(function () {
  const CT = window.CT;
  const $ = CT.$;
  const CHECK_DEF = ['의자 올리기', '작품 가져가기', '창문 열기', '사물함 정리'];
  const TITLE_DEF = { clean: '청소 시간', duty: '1인1역 활동하기', both: '청소 · 1인1역' };
  /* v1.4.0: 제목을 심플하게 — 예전 기본 제목이 저장돼 있으면 새 기본 제목으로 보여 준다 */
  const OLD_TITLE_DEF = { clean: ['오늘의 청소 시간', '청소 시간'], duty: ['1인1역 시간', '1인1역 활동하기'], both: ['청소 · 1인1역 시간', '청소 · 1인1역'] };
  function keepTitle(m, v) {
    const s = (typeof v === 'string') ? v.trim().slice(0, 24) : '';
    if (!s) return '';
    if ((OLD_TITLE_DEF[m] || []).includes(s) || s === TITLE_DEF[m]) return '';
    return s;
  }
  const S = {
    mode: 'clean', min: 7, sec: 0, dutyMin: 3, dutySec: 0,
    titles: { clean: '', duty: '', both: '' },
    note: '', noteDate: CT.todayKey(),
    checks: [], checkSeq: 1,
    stage: 0, running: false, started: false, done: false,
    remaining: 0, endAt: 0
  };
  let els = {};
  let timer = null;
  const cWatch = CT.prewarn ? CT.prewarn.watcher() : { update() {}, reset() {} };

  function loadChecks() {
    const saved = CT.store.get('ct_clean_checks_v1', null);
    if (saved && Array.isArray(saved.items)) {
      S.checks = saved.items.map((it, i) => ({ id: it && it.id != null ? it.id : (i + 1), text: String((it && it.text) || '').slice(0, 24), on: !!(it && it.on) })).filter((it) => it.text);
      S.checkSeq = Math.max(Number(saved.seq) || 0, S.checks.reduce((m, it) => Math.max(m, Number(it.id) || 0), 0)) + 1;
    } else if (saved === null) {
      S.checks = CHECK_DEF.map((t, i) => ({ id: i + 1, text: t, on: false }));
      S.checkSeq = CHECK_DEF.length + 1;
    } else { S.checks = []; S.checkSeq = 1; }
  }
  function saveChecks() { CT.store.set('ct_clean_checks_v1', { seq: S.checkSeq, items: S.checks }); }

  function load() {
    const v = CT.store.get('ct_clean_v1', null) || {};
    if (['clean', 'duty', 'both'].includes(v.mode)) S.mode = v.mode;
    if (Number.isFinite(v.min)) S.min = CT.clamp(Math.round(v.min), 0, 60);
    if (Number.isFinite(v.sec)) S.sec = CT.clamp(Math.round(v.sec), 0, 59);
    if (Number.isFinite(v.dutyMin)) S.dutyMin = CT.clamp(Math.round(v.dutyMin), 0, 60);
    if (Number.isFinite(v.dutySec)) S.dutySec = CT.clamp(Math.round(v.dutySec), 0, 59);
    if (!S.min && !S.sec) S.min = 7;
    if (!S.dutyMin && !S.dutySec) S.dutyMin = 3;
    if (v.noteDate === CT.todayKey()) {
      if (typeof v.note === 'string') S.note = v.note;
      else if (Array.isArray(v.notes)) S.note = v.notes.map((n) => (n && n.text) || '').filter(Boolean).join('\n');
      S.noteDate = v.noteDate;
    } else { S.note = ''; S.noteDate = CT.todayKey(); }
    /* 활동 제목 — 모드별 기본 제목(청소 시간 / 1인1역 활동하기 / 청소 · 1인1역)을 따르고, 직접 고친 모드만 그 제목을 기억한다 */
    const ts = CT.store.get('ct_clean_titles_v1', null);
    if (ts && typeof ts === 'object') {
      ['clean', 'duty', 'both'].forEach((k) => { S.titles[k] = keepTitle(k, ts[k]); });
    } else {
      const old = CT.store.get('ct_clean_title_v1', '');
      if (typeof old === 'string' && old.trim()) S.titles[S.mode] = keepTitle(S.mode, old.trim());
    }
  }
  function titleOf(m) { const v = S.titles[m]; return (v && v.trim()) ? v : TITLE_DEF[m]; }
  function saveTitles() { CT.store.set('ct_clean_titles_v1', S.titles); }
  function save() {
    CT.store.set('ct_clean_v1', { mode: S.mode, min: S.min, sec: S.sec, dutyMin: S.dutyMin, dutySec: S.dutySec, noteDate: S.noteDate, note: S.note });
  }
  const saveNoteSoon = CT.debounce(() => { S.noteDate = CT.todayKey(); save(); }, 250);

  function stageMinSec(stage) {
    if (S.mode === 'both' && stage === 1) return [S.dutyMin, S.dutySec];
    return [S.min, S.sec];
  }
  const unitTotal = (stage) => {
    const a = stageMinSec(stage === undefined ? S.stage : stage);
    return Math.max(1000, Math.round((a[0] * 60 + a[1]) * 1000));
  };
  function fmt(ms) {
    const s = Math.max(0, Math.ceil(ms / 1000));
    return CT.pad2(Math.floor(s / 60)) + ':' + CT.pad2(s % 60);
  }
  function perStageLabel(stage) {
    const a = stageMinSec(stage === undefined ? S.stage : stage);
    if (a[1]) return `${a[0]}분 ${a[1]}초`;
    return `${a[0]}분`;
  }
  function stageLabel() {
    if (S.mode === 'both') return S.stage === 0 ? '청소' : '1인1역';
    return S.mode === 'clean' ? '청소' : '1인1역';
  }

  function currentRemaining() {
    if (S.running) return Math.max(0, S.endAt - Date.now());
    return S.remaining;
  }

  function render() {
    if (!els.time) return;
    const total = unitTotal();
    const rem = currentRemaining();
    els.modes.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.cmode === S.mode));
    // 상단 활동 제목 — 모드에 맞는 제목을 보여 주고, 입력 중이면 건드리지 않는다
    if (els.title && document.activeElement !== els.title) {
      const tv = titleOf(S.mode);
      if (els.title.value !== tv) els.title.value = tv;
    }
    // 단계 표시
    els.steps.hidden = S.mode !== 'both';
    els.steps.querySelectorAll('.cln-step').forEach((el) => {
      const st = Number(el.dataset.step);
      el.classList.toggle('on', S.mode === 'both' && !S.done && st === S.stage);
      el.classList.toggle('done', S.mode === 'both' && (S.done || st < S.stage));
    });
    // 라벨·시간·칩
    els.label.textContent = S.done ? '• 정리 끝!' : (S.mode === 'both' ? `• ${S.stage === 0 ? '① 청소' : '② 1인1역'} 남은 시간` : (S.running ? '• 남은 시간' : (S.started ? '• 잠시 멈춤' : '• 남은 시간')));
    els.time.textContent = S.done ? '00:00' : fmt(rem);
    els.chip.textContent = S.mode === 'both' ? `총 🧹 ${perStageLabel(0)} → 🙋 ${perStageLabel(1)}` : `총 ${perStageLabel(0)}`;
    // 버튼
    els.start.disabled = S.running;
    els.pause.disabled = !S.running;
    // 완료 배너
    els.done0.hidden = !S.done;
    // 시간 설정 입력칸 — 숫자 직접 입력 (분 : 초)
    const both = S.mode === 'both';
    els.rowDuty.hidden = !both;
    els.rowCleanLbl.textContent = S.mode === 'duty' ? '🙋 1인1역' : '🧹 청소';
    const setVal = (el, v) => { if (document.activeElement !== el) el.value = CT.pad2(v); };
    setVal(els.minInput, S.min); setVal(els.secInput, S.sec);
    setVal(els.dutyMinInput, S.dutyMin); setVal(els.dutySecInput, S.dutySec);
  }

  function tick() {
    if (!els.time) return;
    if (!S.running) return;
    const now = Date.now();
    if (now >= S.endAt) {
      if (S.mode === 'both' && S.stage === 0) {
        S.stage = 1; S.remaining = unitTotal(1); S.endAt = now + S.remaining;
        CT.audio.cleanStage();
        CT.toast('🧹 청소 끝! 이어서 🙋 1인1역 시작!');
        render();
        return;
      }
      S.running = false; S.done = true; S.remaining = 0;
      cWatch.reset();
      CT.audio.cleanCalm();
      CT.toast('✨ 정리 시간 끝! 수고했어요');
      render();
      return;
    }
    S.remaining = S.endAt - now;
    cWatch.update(S.remaining, S.endAt + '|' + S.stage);
    render();
  }

  function resetIdle() {
    S.running = false; S.started = false; S.done = false; S.stage = 0;
    S.remaining = unitTotal(0); S.endAt = 0;
    cWatch.reset();
    render();
  }
  function start() {
    if (S.running) return;
    CT.audio.unlock();
    if (S.done || S.remaining <= 0) { S.done = false; S.stage = 0; S.remaining = unitTotal(0); }
    S.started = true; S.running = true; S.endAt = Date.now() + S.remaining;
    CT.audio.pop(); render();
  }
  function pause() {
    if (!S.running) return;
    S.remaining = Math.max(0, S.endAt - Date.now()); S.running = false;
    CT.audio.tick(); render();
  }
  function onlyDigits(el, maxLen) {
    const v = String(el.value || '').replace(/\D/g, '').slice(0, maxLen);
    if (v !== el.value) el.value = v;
    return v;
  }
  function applyTimeInputs(kind) {
    if (kind === 'duty') {
      S.dutyMin = CT.clamp(Number(els.dutyMinInput.value || 0), 0, 60);
      S.dutySec = CT.clamp(Number(els.dutySecInput.value || 0), 0, 59);
    } else {
      S.min = CT.clamp(Number(els.minInput.value || 0), 0, 60);
      S.sec = CT.clamp(Number(els.secInput.value || 0), 0, 59);
    }
    resetIdle(); save();
  }
  function bindTimeInput(inp, kind) {
    inp.addEventListener('input', () => { onlyDigits(inp, 2); applyTimeInputs(kind); });
    inp.addEventListener('focus', () => { try { inp.select(); } catch (e) {} });
    inp.addEventListener('blur', () => { render(); });
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); onlyDigits(inp, 2); applyTimeInputs(kind); start(); } });
  }
  function toggleFull() {
    const on = document.body.classList.toggle('focus-clean');
    els.full.textContent = on ? '⛶ 나가기' : '⛶ 전체 화면';
    if (on) {
      try { const p = document.documentElement.requestFullscreen && document.documentElement.requestFullscreen(); if (p && p.catch) p.catch(() => {}); } catch (e) {}
    } else {
      try { if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {}); } catch (e) {}
    }
  }

  /* ═════════ 📝 추가 안내 — 글자 줄 버터빛 형광펜 음영 + 자동 폰트 크기 + 체크 항목 ═════════ */
  function syncNote() {
    if (!els.noteMirror || !els.noteArea) return;
    const txt = els.noteArea.value || '';
    /* 빈 상태에서는 음영(형광펜)을 그리지 않는다 — 글자가 있는 줄만 버터빛 음영 */
    if (!txt.trim()) { els.noteMirror.innerHTML = ''; return; }
    const lines = txt.split('\n');
    els.noteMirror.innerHTML = lines.map((ln) => {
      const body = ln ? CT.esc(ln) : '\u200b';
      return ln.trim() ? `<span class="hl">${body}</span>` : body;
    }).join('\n');
  }
  let noteFitRaf = 0;
  function fitNote() {
    const ta = els.noteArea, wrap = els.noteWrap;
    if (!ta || !wrap) return;
    const H = ta.clientHeight, W = ta.clientWidth;
    if (H < 20 || W < 40) return;
    const maxFs = Math.max(16, Math.min(H * 0.92, W * 0.92, 200));
    const minFs = 11;
    const setFs = (fs) => wrap.style.setProperty('--notefs', fs.toFixed(1) + 'px');
    if (!ta.value) { setFs(Math.min(42, maxFs)); ta.scrollTop = 0; return; }
    const fits = (fs) => {
      setFs(fs);
      return ta.scrollHeight <= ta.clientHeight + 1 && ta.scrollWidth <= ta.clientWidth + 1;
    };
    let best = minFs;
    if (fits(maxFs)) best = maxFs;
    else if (fits(minFs)) {
      let lo = minFs, hi = maxFs;
      for (let i = 0; i < 14; i++) { const mid = (lo + hi) / 2; if (fits(mid)) lo = mid; else hi = mid; }
      best = lo;
    }
    setFs(best);
    ta.scrollTop = 0;
  }
  function scheduleFit() {
    cancelAnimationFrame(noteFitRaf);
    noteFitRaf = requestAnimationFrame(fitNote);
  }
  function refreshNoteView() { syncNote(); scheduleFit(); }
  function setNoteValue(v) {
    if (!els.noteArea) return;
    els.noteArea.value = v; S.note = v; S.noteDate = CT.todayKey(); save();
    refreshNoteView();
  }
  function addNoteLine(text) {
    const t = String(text || '').trim(); if (!t || !els.noteArea) return;
    const lines = els.noteArea.value.split('\n').map((l) => l.trim());
    if (lines.includes(t)) return;
    const cur = els.noteArea.value.replace(/\s+$/, '');
    setNoteValue(cur ? cur + '\n' + t : t);
  }
  function removeNoteLine(text) {
    const t = String(text || '').trim(); if (!t || !els.noteArea) return;
    const lines = els.noteArea.value.split('\n');
    const out = lines.filter((l) => l.trim() !== t);
    if (out.length === lines.length) return;
    while (out.length && !out[out.length - 1].trim()) out.pop();
    setNoteValue(out.join('\n'));
  }
  function renderChecks() {
    if (!els.checks) return;
    els.checks.innerHTML = S.checks.map((it) =>
      `<span class="cln-chk${it.on ? ' on' : ''}">` +
        `<label><input type="checkbox" data-cchk="${it.id}"${it.on ? ' checked' : ''}><span class="cln-chk-txt">${CT.esc(it.text)}</span></label>` +
        `<button class="cln-chk-del" type="button" data-cdel="${it.id}" title="삭제" aria-label="삭제">×</button>` +
      `</span>`).join('');
  }
  function addCheckFromInput() {
    if (!els.checkInput) return;
    const v = String(els.checkInput.value || '').trim().slice(0, 24);
    if (!v) return;
    S.checks.push({ id: S.checkSeq++, text: v, on: false });
    els.checkInput.value = '';
    saveChecks(); renderChecks(); CT.audio.pop();
  }
  function ensureCheckedInNote() {
    S.checks.filter((it) => it.on).forEach((it) => {
      const lines = els.noteArea.value.split('\n').map((l) => l.trim());
      if (!lines.includes(it.text.trim())) {
        const cur = els.noteArea.value.replace(/\s+$/, '');
        els.noteArea.value = cur ? cur + '\n' + it.text : it.text;
        S.note = els.noteArea.value; S.noteDate = CT.todayKey(); save();
      }
    });
  }

  function init() {
    els = {
      modes: $('#clnModes'), steps: $('#clnSteps'), title: $('#clnTitle'),
      done0: $('#clnDone'),
      label: $('#clnLabel'), time: $('#clnTime'), chip: $('#clnChip'),
      start: $('#clnStart'), pause: $('#clnPause'), reset: $('#clnReset'),
      rowClean: $('#clnRowClean'), rowCleanLbl: $('#clnRowCleanLbl'), rowDuty: $('#clnRowDuty'),
      minInput: $('#clnMinInput'), secInput: $('#clnSecInput'), dutyMinInput: $('#clnDutyMinInput'), dutySecInput: $('#clnDutySecInput'),
      noteArea: $('#clnNoteArea'), noteWrap: $('#clnNoteWrap'), noteMirror: $('#clnNoteMirror'), full: $('#clnFull'),
      prewarnWrap: $('#clnPrewarn'), checks: $('#clnChecks'), checkInput: $('#clnCheckInput'), checkAdd: $('#clnCheckAdd')
    };
    load();
    loadChecks();
    if (CT.prewarn) CT.prewarn.mount(els.prewarnWrap);
    if (els.title) {
      els.title.value = titleOf(S.mode);
      els.title.addEventListener('input', () => {
        S.titles[S.mode] = els.title.value.slice(0, 24);
        saveTitles();
      });
      els.title.addEventListener('blur', () => {
        if (!els.title.value.trim()) { S.titles[S.mode] = ''; els.title.value = TITLE_DEF[S.mode]; }
        else S.titles[S.mode] = els.title.value.trim().slice(0, 24);
        saveTitles();
      });
      els.title.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); els.title.blur(); } });
    }
    resetIdle();

    els.modes.addEventListener('click', (e) => {
      const b = e.target.closest('[data-cmode]'); if (!b || b.dataset.cmode === S.mode) return;
      S.mode = b.dataset.cmode; save(); resetIdle(); CT.audio.tick();
    });
    els.start.addEventListener('click', start);
    els.pause.addEventListener('click', pause);
    els.reset.addEventListener('click', () => { resetIdle(); CT.audio.tick(); });
    bindTimeInput(els.minInput, 'main'); bindTimeInput(els.secInput, 'main');
    bindTimeInput(els.dutyMinInput, 'duty'); bindTimeInput(els.dutySecInput, 'duty');
    if (els.noteArea) {
      ensureCheckedInNote();
      els.noteArea.value = S.note;
      els.noteArea.addEventListener('input', () => { S.note = els.noteArea.value; saveNoteSoon(); refreshNoteView(); });
      els.noteArea.addEventListener('compositionupdate', () => refreshNoteView());
      els.noteArea.addEventListener('scroll', () => { if (els.noteArea.scrollTop) els.noteArea.scrollTop = 0; });
    }
    renderChecks();
    if (els.checks) {
      els.checks.addEventListener('change', (e) => {
        const cb = e.target.closest('input[data-cchk]'); if (!cb) return;
        const it = S.checks.find((x) => String(x.id) === cb.dataset.cchk); if (!it) return;
        it.on = cb.checked; saveChecks(); renderChecks();
        if (it.on) addNoteLine(it.text); else removeNoteLine(it.text);
        CT.audio.tick();
      });
      els.checks.addEventListener('click', (e) => {
        const d = e.target.closest('[data-cdel]'); if (!d) return;
        const it = S.checks.find((x) => String(x.id) === d.dataset.cdel); if (!it) return;
        if (it.on) removeNoteLine(it.text);
        S.checks = S.checks.filter((x) => String(x.id) !== d.dataset.cdel);
        saveChecks(); renderChecks(); CT.audio.tick();
      });
    }
    if (els.checkAdd) els.checkAdd.addEventListener('click', addCheckFromInput);
    if (els.checkInput) els.checkInput.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); addCheckFromInput(); } });
    if (els.noteArea && window.ResizeObserver) {
      let raf = 0;
      new ResizeObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(fitNote); }).observe(els.noteArea);
    }
    window.addEventListener('resize', CT.debounce(() => { fitNote(); }, 120));
    els.full.addEventListener('click', toggleFull);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.body.classList.contains('focus-clean')) toggleFull(); });
    document.addEventListener('fullscreenchange', () => {
      if (!document.fullscreenElement && document.body.classList.contains('focus-clean')) {
        document.body.classList.remove('focus-clean'); els.full.textContent = '⛶ 전체 화면';
      }
    });
    timer = setInterval(tick, 80);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
    syncNote();
    requestAnimationFrame(() => { syncNote(); fitNote(); });
  }

  CT.clean = { init, onShow: () => { render(); renderChecks(); syncNote(); requestAnimationFrame(() => { syncNote(); fitNote(); }); } };
})();
