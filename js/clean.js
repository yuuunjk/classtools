/* ═══ ⑥ 청소·1인1역 타이머 ═══ */
(function () {
  const CT = window.CT;
  const $ = CT.$;
  const C = 2 * Math.PI * 170;
  const FREQ = ['물통 가져가기', '읽을 책 챙기기'];

  const S = {
    mode: 'clean', min: 7, sec: 0, chair: true,
    notes: [], noteDate: CT.todayKey(),
    stage: 0, running: false, started: false, done: false,
    remaining: 0, endAt: 0
  };
  let els = {};
  let timer = null;

  function load() {
    const v = CT.store.get('ct_clean_v1', null) || {};
    if (['clean', 'duty', 'both'].includes(v.mode)) S.mode = v.mode;
    if (Number.isFinite(v.min)) S.min = CT.clamp(Math.round(v.min), 0, 60);
    if (Number.isFinite(v.sec)) S.sec = CT.clamp(Math.round(v.sec / 5) * 5, 0, 55);
    if (typeof v.chair === 'boolean') S.chair = v.chair;
    if (!S.min && !S.sec) S.min = 7;
    if (v.noteDate === CT.todayKey() && Array.isArray(v.notes)) {
      S.notes = v.notes.filter((n) => n && typeof n.text === 'string').map((n) => ({ id: n.id || CT.uid(), text: n.text }));
      S.noteDate = v.noteDate;
    } else { S.notes = []; S.noteDate = CT.todayKey(); }
  }
  function save() {
    CT.store.set('ct_clean_v1', { mode: S.mode, min: S.min, sec: S.sec, chair: S.chair, noteDate: S.noteDate, notes: S.notes });
  }

  const unitTotal = () => Math.max(1000, Math.round((S.min * 60 + S.sec) * 1000));
  function fmt(ms) {
    const s = Math.max(0, Math.ceil(ms / 1000));
    return CT.pad2(Math.floor(s / 60)) + ':' + CT.pad2(s % 60);
  }
  function perStageLabel() {
    if (S.sec) return `${S.min}분 ${S.sec}초`;
    return `${S.min}분`;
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
    els.chip.textContent = S.mode === 'both' ? `총 ${perStageLabel()} × 2단계` : `총 ${perStageLabel()}`;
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
    // 시간 설정값
    els.minVal.textContent = CT.pad2(S.min);
    els.secVal.textContent = CT.pad2(S.sec);
    els.quick.querySelectorAll('.chip').forEach((c) => c.classList.toggle('sel', Number(c.dataset.cmin) === S.min && S.sec === 0));
    renderNotes();
  }

  function renderNotes() {
    els.noteCnt.textContent = `${S.notes.length}개`;
    els.noteList.innerHTML = S.notes.map((n) => `<div class="cln-note-item" data-id="${n.id}"><span class="txt">${CT.esc(n.text)}</span><button type="button" title="삭제" aria-label="삭제">✕</button></div>`).join('');
    els.notesTimer.innerHTML = S.notes.map((n) => `<span class="cln-note-chip">${CT.esc(n.text)}</span>`).join('');
  }

  function tick() {
    if (!els.time) return;
    if (!S.running) return;
    const now = Date.now();
    if (now >= S.endAt) {
      if (S.mode === 'both' && S.stage === 0) {
        S.stage = 1; S.remaining = unitTotal(); S.endAt = now + S.remaining;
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
    S.remaining = unitTotal(); S.endAt = 0;
    render();
  }
  function start() {
    if (S.running) return;
    CT.audio.unlock();
    if (S.done || S.remaining <= 0) { S.done = false; S.stage = 0; S.remaining = unitTotal(); }
    S.started = true; S.running = true; S.endAt = Date.now() + S.remaining;
    CT.audio.pop(); render();
  }
  function pause() {
    if (!S.running) return;
    S.remaining = Math.max(0, S.endAt - Date.now()); S.running = false;
    CT.audio.tick(); render();
  }
  function setMinSec(min, sec) {
    S.min = CT.clamp(min, 0, 60); S.sec = ((sec % 60) + 60) % 60;
    if (!S.min && !S.sec) { if (min !== 0) S.min = 1; else S.sec = 55; }
    resetIdle(); save(); CT.audio.tick();
  }
  function addNote(text) {
    const t = String(text || '').trim().slice(0, 40);
    if (!t) return false;
    if (S.notes.some((n) => n.text === t)) { CT.toast('이미 오늘 안내에 있어요'); return false; }
    S.notes.push({ id: CT.uid(), text: t }); save(); renderNotes(); CT.audio.tick();
    return true;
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
      start: $('#clnStart'), pause: $('#clnPause'), reset: $('#clnReset'), quick: $('.cln-quick'),
      minVal: $('#clnMinVal'), secVal: $('#clnSecVal'), minDown: $('#clnMinDown'), minUp: $('#clnMinUp'), secDown: $('#clnSecDown'), secUp: $('#clnSecUp'),
      chair: $('#clnChair'), chairLbl: $('#clnChairLbl'), noteInput: $('#clnNoteInput'), noteAdd: $('#clnNoteAdd'),
      noteCnt: $('#clnNoteCnt'), noteList: $('#clnNoteList'), noteFreq: $('#clnFreq'), notesTimer: $('#clnNotesTimer'), full: $('#clnFull')
    };
    load();
    els.prog.style.strokeDasharray = C.toFixed(2); els.prog.style.strokeDashoffset = C.toFixed(2);
    resetIdle();

    els.modes.addEventListener('click', (e) => {
      const b = e.target.closest('[data-cmode]'); if (!b || b.dataset.cmode === S.mode) return;
      S.mode = b.dataset.cmode; save(); resetIdle(); CT.audio.tick();
    });
    els.start.addEventListener('click', start);
    els.pause.addEventListener('click', pause);
    els.reset.addEventListener('click', () => { resetIdle(); CT.audio.tick(); });
    els.quick.addEventListener('click', (e) => { const b = e.target.closest('[data-cmin]'); if (b) setMinSec(Number(b.dataset.cmin), 0); });
    els.minDown.addEventListener('click', () => setMinSec(S.min - 1, S.sec));
    els.minUp.addEventListener('click', () => setMinSec(S.min + 1, S.sec));
    els.secDown.addEventListener('click', () => setMinSec(S.min, S.sec - 5));
    els.secUp.addEventListener('click', () => setMinSec(S.min, S.sec + 5));
    els.chair.addEventListener('change', () => { S.chair = els.chair.checked; save(); CT.audio.tick(); render(); });
    els.noteAdd.addEventListener('click', () => { if (addNote(els.noteInput.value)) els.noteInput.value = ''; });
    els.noteInput.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); if (addNote(els.noteInput.value)) els.noteInput.value = ''; } });
    els.noteList.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      const item = b.closest('.cln-note-item'); const id = item.dataset.id;
      S.notes = S.notes.filter((n) => n.id !== id); save(); renderNotes(); CT.audio.tick();
    });
    els.noteFreq.addEventListener('click', (e) => { const b = e.target.closest('[data-note]'); if (b) addNote(b.dataset.note); });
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
