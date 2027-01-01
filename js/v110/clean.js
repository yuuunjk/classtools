/* ═══ ⑥ 청소·1인1역 타이머 ═══ */
(function () {
  const CT = window.CT;
  const $ = CT.$;
  const C = 2 * Math.PI * 170;
  const S = {
    mode: 'clean', min: 7, sec: 0, dutyMin: 3, dutySec: 0, chair: true,
    title: CT.store.get('ct_clean_title_v1', '') || '',
    note: '', noteDate: CT.todayKey(),
    stage: 0, running: false, started: false, done: false,
    remaining: 0, endAt: 0
  };
  let els = {};
  let timer = null;

  function load() {
    const v = CT.store.get('ct_clean_v1', null) || {};
    if (['clean', 'duty', 'both'].includes(v.mode)) S.mode = v.mode;
    if (Number.isFinite(v.min)) S.min = CT.clamp(Math.round(v.min), 0, 60);
    if (Number.isFinite(v.sec)) S.sec = CT.clamp(Math.round(v.sec), 0, 59);
    if (Number.isFinite(v.dutyMin)) S.dutyMin = CT.clamp(Math.round(v.dutyMin), 0, 60);
    if (Number.isFinite(v.dutySec)) S.dutySec = CT.clamp(Math.round(v.dutySec), 0, 59);
    if (typeof v.chair === 'boolean') S.chair = v.chair;
    if (!S.min && !S.sec) S.min = 7;
    if (!S.dutyMin && !S.dutySec) S.dutyMin = 3;
    if (v.noteDate === CT.todayKey()) {
      if (typeof v.note === 'string') S.note = v.note;
      else if (Array.isArray(v.notes)) S.note = v.notes.map((n) => (n && n.text) || '').filter(Boolean).join('\n');
      S.noteDate = v.noteDate;
    } else { S.note = ''; S.noteDate = CT.todayKey(); }
  }
  function save() {
    CT.store.set('ct_clean_v1', { mode: S.mode, min: S.min, sec: S.sec, dutyMin: S.dutyMin, dutySec: S.dutySec, chair: S.chair, noteDate: S.noteDate, note: S.note });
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

  function setRing(frac, knob) {
    frac = CT.clamp(frac, 0, 1);
    els.prog.style.strokeDasharray = C.toFixed(2);
    els.prog.style.strokeDashoffset = (C * (1 - frac)).toFixed(2);
    const a = (-90 + 360 * frac) * Math.PI / 180;
    knob.setAttribute('cx', (200 + 170 * Math.cos(a)).toFixed(2));
    knob.setAttribute('cy', (200 + 170 * Math.sin(a)).toFixed(2));
    knob.style.opacity = (frac > 0.003 && frac < 0.997) ? '1' : '0';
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
    // 모드 배지
    els.badge.textContent = S.mode === 'clean' ? '🧹 청소 모드' : S.mode === 'duty' ? '🙋 1인1역 모드' : '✨ 청소 → 1인1역';
    els.badge.classList.toggle('both', S.mode === 'both');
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
    setRing(S.done ? 0 : (total ? rem / total : 0), els.knob);
    // 버튼
    els.start.disabled = S.running;
    els.pause.disabled = !S.running;
    // 의자 올리기 표시
    els.chairRibbon.hidden = !S.chair || S.done;
    els.chairChip.hidden = !S.chair;
    els.chair.checked = S.chair;
    els.chairLbl.textContent = S.chair ? 'ON' : 'OFF';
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
      CT.audio.cleanCalm();
      CT.toast('✨ 정리 시간 끝! 수고했어요');
      render();
      return;
    }
    S.remaining = S.endAt - now;
    render();
  }

  function resetIdle() {
    S.running = false; S.started = false; S.done = false; S.stage = 0;
    S.remaining = unitTotal(0); S.endAt = 0;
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

  function init() {
    els = {
      modes: $('#clnModes'), badge: $('#clnModeBadge'), steps: $('#clnSteps'), title: $('#clnTitle'),
      chairRibbon: $('#clnChairRibbon'), done0: $('#clnDone'), prog: $('#clnRingProg'), knob: $('#clnRingKnob'),
      label: $('#clnLabel'), time: $('#clnTime'), chip: $('#clnChip'), chairChip: $('#clnChairChip'),
      start: $('#clnStart'), pause: $('#clnPause'), reset: $('#clnReset'),
      rowClean: $('#clnRowClean'), rowCleanLbl: $('#clnRowCleanLbl'), rowDuty: $('#clnRowDuty'),
      minInput: $('#clnMinInput'), secInput: $('#clnSecInput'), dutyMinInput: $('#clnDutyMinInput'), dutySecInput: $('#clnDutySecInput'),
      chair: $('#clnChair'), chairLbl: $('#clnChairLbl'), noteArea: $('#clnNoteArea'), full: $('#clnFull')
    };
    load();
    els.prog.style.strokeDasharray = C.toFixed(2); els.prog.style.strokeDashoffset = C.toFixed(2);
    if (els.title) {
      els.title.value = S.title;
      els.title.addEventListener('input', CT.debounce(() => { S.title = els.title.value; CT.store.set('ct_clean_title_v1', S.title); }, 200));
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
    els.chair.addEventListener('change', () => { S.chair = els.chair.checked; save(); CT.audio.tick(); render(); });
    if (els.noteArea) {
      els.noteArea.value = S.note;
      els.noteArea.addEventListener('input', () => { S.note = els.noteArea.value; saveNoteSoon(); });
    }
    els.full.addEventListener('click', toggleFull);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.body.classList.contains('focus-clean')) toggleFull(); });
    document.addEventListener('fullscreenchange', () => {
      if (!document.fullscreenElement && document.body.classList.contains('focus-clean')) {
        document.body.classList.remove('focus-clean'); els.full.textContent = '⛶ 전체 화면';
      }
    });
    timer = setInterval(tick, 80);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
  }

  CT.clean = { init, onShow: () => render() };
})();
