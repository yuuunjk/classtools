/* ═══ ① 타이머 — 디지털 · 🥧 파이 타이머 · 스톱워치  /  ①-2 시계 — 아날로그 · 디지털 ═══ */
(function () {
  const CT = window.CT;
  const $ = CT.$;
  const C = 2 * Math.PI * 170;
  const PIE_R = 126; // 파이 반지름(viewBox 400 기준 — 눈금(126~148) 안쪽)
  let els = {};
  let tickTimer = null;

  const S = {
    mode: 'digital',
    clockMode: 'analog',
    title: CT.store.get('ct_timer_title_v1', '') || '',
    clock24: CT.store.get('ct_clock24_v1', true) !== false,
    digital: { total: 15 * 60 * 1000, remaining: 15 * 60 * 1000, running: false, endAt: 0, lastMin: 15 },
    pomo: { focusMin: 25, focusSec: 0, breakMin: 5, breakSec: 0, phase: 'focus', remaining: 25 * 60 * 1000, running: false, endAt: 0, sessions: 0 },
    sw: { elapsed: 0, running: false, startAt: 0, laps: [] }
  };

  /* 오늘 뽀모도로 세션 수 + 파이 타이머 저장값 */
  (function loadPomoSessions() {
    const saved = CT.store.get('ct_pomo_v1', null);
    if (saved && saved.date === CT.todayKey()) S.pomo.sessions = saved.n || 0;
    const pie = CT.store.get('ct_pie_v1', null);
    if (pie) {
      if (pie.focus) S.pomo.focusMin = CT.clamp(Number(pie.focus) || 25, 0, 60);
      if (Number.isFinite(Number(pie.focusSec))) S.pomo.focusSec = CT.clamp(Number(pie.focusSec) || 0, 0, 59);
      if (pie.break) S.pomo.breakMin = CT.clamp(Number(pie.break) || 5, 1, 30);
      if (Number.isFinite(Number(pie.breakSec))) S.pomo.breakSec = CT.clamp(Number(pie.breakSec) || 0, 0, 59);
      if (!S.pomo.focusMin && !S.pomo.focusSec) S.pomo.focusMin = 25;
      S.pomo.remaining = pomoTotal('focus');
    }
  })();
  function savePomoSessions() { CT.store.set('ct_pomo_v1', { date: CT.todayKey(), n: S.pomo.sessions }); }
  function savePieCfg() { CT.store.set('ct_pie_v1', { focus: S.pomo.focusMin, focusSec: S.pomo.focusSec, break: S.pomo.breakMin, breakSec: S.pomo.breakSec }); }
  function pomoTotal(phase) {
    const p = S.pomo; const ph = phase || p.phase;
    const m = ph === 'focus' ? p.focusMin : p.breakMin, sec = ph === 'focus' ? p.focusSec : p.breakSec;
    return Math.max(1000, (m * 60 + sec) * 1000);
  }

  function fmt(ms) {
    const s = Math.max(0, Math.ceil(ms / 1000));
    return CT.pad2(Math.floor(s / 60)) + ':' + CT.pad2(s % 60);
  }
  function fmtSW(ms) {
    ms = Math.max(0, ms);
    const m = Math.floor(ms / 60000), s = Math.floor(ms / 1000) % 60, cs = Math.floor(ms / 10) % 100;
    return CT.pad2(m) + ':' + CT.pad2(s) + '.' + CT.pad2(cs);
  }

  function setRing(prog, frac, knob) {
    frac = CT.clamp(frac, 0, 1);
    prog.style.strokeDasharray = C.toFixed(2);
    prog.style.strokeDashoffset = (C * (1 - frac)).toFixed(2);
    if (knob) {
      const a = (-90 + 360 * frac) * Math.PI / 180;
      knob.setAttribute('cx', (200 + 170 * Math.cos(a)).toFixed(2));
      knob.setAttribute('cy', (200 + 170 * Math.sin(a)).toFixed(2));
      knob.style.opacity = (frac > 0.003 && frac < 0.997) ? '1' : '0';
    }
  }

  function curRemaining() {
    const d = S.digital, p = S.pomo;
    if (S.mode === 'digital') return d.running ? Math.max(0, d.endAt - Date.now()) : d.remaining;
    if (S.mode === 'pomo') return p.running ? Math.max(0, p.endAt - Date.now()) : p.remaining;
    return 0;
  }

  /* ── 시계 탭 (아날로그 · 디지털) ── */
  let clockRAF = 0, analogBuilt = false, lastDigitalStr = '', clockActive = false;
  function buildAnalog() {
    if (analogBuilt) return; analogBuilt = true;
    let ticks = '', nums = '';
    for (let i = 0; i < 60; i++) {
      const a = i * 6; const major = i % 5 === 0;
      ticks += `<line x1="200" y1="${major ? 52 : 46}" x2="200" y2="34" transform="rotate(${a} 200 200)" stroke="${major ? '#3A2A18' : '#B49F82'}" stroke-width="${major ? 5.4 : 2.4}" stroke-linecap="round"/>`;
    }
    for (let h = 1; h <= 12; h++) {
      const a = h * 30 * Math.PI / 180;
      const x = 200 + Math.sin(a) * 112, y = 200 - Math.cos(a) * 112;
      nums += `<text x="${x.toFixed(1)}" y="${(y + 1).toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-size="${h >= 10 ? 27 : 30}" fill="#3A2A18">${h}</text>`;
    }
    els.ahTicks.innerHTML = ticks; els.ahNums.innerHTML = nums;
  }
  function koreanTime(d) {
    const ampm = d.getHours() < 12 ? '오전' : '오후';
    const h12 = d.getHours() % 12 || 12;
    return `${ampm} ${CT.pad2(h12)}:${CT.pad2(d.getMinutes())}:${CT.pad2(d.getSeconds())}`;
  }
  function updateClock() {
    if (!clockActive) return;
    const now = new Date();
    const h = now.getHours(), mi = now.getMinutes(), s = now.getSeconds(), ms = now.getMilliseconds();
    const dateTxt = CT.fmtNoticeDate(now);
    if (S.clockMode === 'analog') {
      buildAnalog();
      const secDeg = (s + ms / 1000) * 6;
      const minDeg = (mi + s / 60) * 6;
      const hrDeg = ((h % 12) + mi / 60 + s / 3600) * 30;
      els.ahHour.setAttribute('transform', `rotate(${hrDeg.toFixed(2)} 200 200)`);
      els.ahMin.setAttribute('transform', `rotate(${minDeg.toFixed(2)} 200 200)`);
      els.ahSec.setAttribute('transform', `rotate(${secDeg.toFixed(2)} 200 200)`);
      els.cfDate.textContent = dateTxt;
      els.cfTime.textContent = koreanTime(now);
    } else {
      const use24 = S.clock24;
      const hh = use24 ? h : (h % 12 || 12);
      const hms = `${CT.pad2(hh)}:${CT.pad2(mi)}:${CT.pad2(s)}`;
      if (hms !== lastDigitalStr) {
        lastDigitalStr = hms;
        els.dcHms.textContent = hms;
        els.dcDate.textContent = dateTxt;
        els.dcAmpm.textContent = h < 12 ? '오전' : '오후';
      }
      els.dcTime.classList.toggle('no-ampm', use24);
      els.dcToggle.textContent = use24 ? '24시간' : '12시간 · 오전/오후';
      els.dcToggle.classList.toggle('on', true);
    }
  }
  function clockLoop() {
    clockRAF = 0;
    if (!clockActive) return;
    updateClock();
    clockRAF = requestAnimationFrame(clockLoop);
  }
  function ensureClockLoop() { if (clockActive && !clockRAF) clockRAF = requestAnimationFrame(clockLoop); }
  function renderClock() {
    if (!els.ckModes) return;
    const cm = S.clockMode;
    els.ckModes.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.cmode === cm));
    els.analog.toggleAttribute('hidden', cm !== 'analog');
    els.ckRingWrap.hidden = cm !== 'analog';
    els.clockFoot.hidden = cm !== 'analog';
    els.dclock.hidden = cm !== 'clock';
    if (clockActive) ensureClockLoop();
    updateClock();
  }

  /* ── 🥧 파이 타이머 원판 ── */
  let pieRAF = 0;
  function buildPie() {
    if (!els.pieTicks || els.pieTicks.childNodes.length) return;
    let ticks = '', nums = '';
    /* 정석 타임 타이머: 두꺼운 검은 테두리(191) 안쪽 숫자 띠(반지름 168, 0·5·…·55) → 그 안쪽에 60눈금(131~154, 5분마다 굵게) */
    for (let i = 0; i < 60; i++) {
      const major = i % 5 === 0;
      const a = i * 6 * Math.PI / 180;
      const r1 = major ? 126 : 135, r2 = 148;
      ticks += `<line x1="${(200 + Math.sin(a) * r1).toFixed(1)}" y1="${(200 - Math.cos(a) * r1).toFixed(1)}" x2="${(200 + Math.sin(a) * r2).toFixed(1)}" y2="${(200 - Math.cos(a) * r2).toFixed(1)}" stroke="#2E241A" stroke-opacity="${major ? 1 : 0.82}" stroke-width="${major ? 4.4 : 2.1}" stroke-linecap="round"/>`;
    }
    for (let m = 0; m < 60; m += 5) {
      const a = m * 6 * Math.PI / 180;
      const r = 167;
      nums += `<text x="${(200 + Math.sin(a) * r).toFixed(1)}" y="${(200 - Math.cos(a) * r + 1).toFixed(1)}" font-size="21.5" font-weight="700">${m}</text>`;
    }
    els.pieTicks.innerHTML = ticks; els.pieNums.innerHTML = nums;
  }
  function drawPie(remMs, phase) {
    if (!els.pieSlice) return;
    const frac = CT.clamp(remMs / 3600000, 0, 1); // 60분 원판 — 남은 시간만큼만 색이 칠해지고 시계 반대방향으로 줄어든다
    const r = PIE_R;
    let d = '';
    if (frac >= 0.9995) d = `M200 ${200 - r} A ${r} ${r} 0 1 1 200 ${200 + r} A ${r} ${r} 0 1 1 200 ${200 - r} Z`;
    else if (frac > 0.0008) {
      const a = frac * 2 * Math.PI;
      const x = (200 + r * Math.sin(a)).toFixed(2), y = (200 - r * Math.cos(a)).toFixed(2);
      d = `M200 200 L 200 ${200 - r} A ${r} ${r} 0 ${frac > 0.5 ? 1 : 0} 1 ${x} ${y} Z`;
    }
    els.pieSlice.setAttribute('d', d);
    const a2 = frac * 2 * Math.PI;
    const kx = (200 + r * Math.sin(a2)).toFixed(2), ky = (200 - r * Math.cos(a2)).toFixed(2);
    els.pieKnob.setAttribute('cx', kx); els.pieKnob.setAttribute('cy', ky);
    els.pieNeedle.setAttribute('x2', kx); els.pieNeedle.setAttribute('y2', ky);
    const vis = frac > 0.002 ? '1' : '0';
    els.pieKnob.style.opacity = vis; els.pieNeedle.style.opacity = frac > 0.002 ? '.92' : '0';
    els.pieSlice.setAttribute('fill', phase === 'break' ? 'url(#pieBreakGrad)' : 'url(#pieFocusGrad)');
    els.pieKnob.setAttribute('stroke', '#FFFDF8');
  }
  function pieLoop() {
    if (S.mode !== 'pomo' || !S.pomo.running) { pieRAF = 0; return; }
    render();
    pieRAF = requestAnimationFrame(pieLoop);
  }
  function ensurePieLoop() { if (!pieRAF && S.mode === 'pomo' && S.pomo.running) pieRAF = requestAnimationFrame(pieLoop); }

  function onlyDigits(el, maxLen) {
    const v = String(el.value || '').replace(/\D/g, '').slice(0, maxLen);
    if (v !== el.value) el.value = v;
    return v;
  }
  function syncDigitalInputs() {
    const d = S.digital;
    const mm = Math.floor(d.remaining / 60000), ss = Math.round((d.remaining % 60000) / 1000);
    if (document.activeElement !== els.tmMin) els.tmMin.value = CT.pad2(mm);
    if (document.activeElement !== els.tmSec) els.tmSec.value = CT.pad2(ss >= 60 ? 0 : ss);
  }
  function applyDigitalInputs() {
    const d = S.digital;
    const mm = CT.clamp(Number(els.tmMin.value || 0), 0, 99);
    const ss = CT.clamp(Number(els.tmSec.value || 0), 0, 59);
    d.total = Math.max(1000, (mm * 60 + ss) * 1000); d.remaining = d.total; d.running = false; d.lastMin = mm || 1;
    els.time.textContent = fmt(d.total);
    els.start.textContent = '▶ 시작';
  }
  /* 파이 타이머 시간 입력 (분:초) — 입력한 대로 원판 부채꼴이 즉시 그려진다 */
  function applyPomoInputs(mm, ss) {
    const p = S.pomo;
    let m = CT.clamp(Math.round(Number(mm) || 0), 0, 60);
    let sc = CT.clamp(Math.round(Number(ss) || 0), 0, 59);
    if (m >= 60) { m = 60; sc = 0; }
    if (!m && !sc) { m = 1; sc = 0; }
    p.focusMin = m; p.focusSec = sc; p.phase = 'focus'; p.running = false;
    p.remaining = (m * 60 + sc) * 1000;
    savePieCfg();
    if (els.pomoFocus && document.activeElement !== els.pomoFocus) els.pomoFocus.value = p.focusMin;
    drawPie(p.remaining, 'focus');
    els.start.textContent = '▶ 시작';
    els.pomoInfo.textContent = `🍅 오늘 ${p.sessions}세션`;
  }
  function syncPomoInputs(idle) {
    const p = S.pomo;
    if (els.pomoFocus && document.activeElement !== els.pomoFocus) els.pomoFocus.value = p.focusMin;
    if (els.pomoBreak && document.activeElement !== els.pomoBreak) els.pomoBreak.value = p.breakMin;
    if (!els.pieMin || !els.pieSec) return;
    if (idle) {
      els.pieMin.readOnly = false; els.pieSec.readOnly = false;
      if (document.activeElement !== els.pieMin) els.pieMin.value = CT.pad2(p.phase === 'focus' ? p.focusMin : p.breakMin);
      if (document.activeElement !== els.pieSec) els.pieSec.value = CT.pad2(p.phase === 'focus' ? p.focusSec : p.breakSec);
    } else {
      els.pieMin.readOnly = true; els.pieSec.readOnly = true;
      const tot = Math.ceil(Math.max(0, (p.running ? p.endAt - Date.now() : p.remaining)) / 1000);
      els.pieMin.value = CT.pad2(Math.floor(tot / 60));
      els.pieSec.value = CT.pad2(tot % 60);
    }
  }

  function render() {
    if (!els.time) return;
    const m = S.mode;
    els.modes.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.mode === m));
    els.ringWrap.classList.toggle('pie-mode', m === 'pomo');
    els.ringWrap.classList.toggle('break', m === 'pomo' && S.pomo.phase === 'break');
    els.ringSvg.toggleAttribute('hidden', m === 'pomo');
    if (els.pie) els.pie.toggleAttribute('hidden', m !== 'pomo');
    els.controls.hidden = false;
    if (els.titleRow) els.titleRow.hidden = m === 'stopwatch';
    els.pomoCfg.hidden = m !== 'pomo';
    els.laps.hidden = m !== 'stopwatch';
    els.skip.hidden = m === 'digital';
    if (m === 'pomo') ensurePieLoop();

    if (els.timeInputs) els.timeInputs.hidden = true;
    if (els.pieRow) els.pieRow.hidden = m !== 'pomo';
    if (els.center) els.center.hidden = m === 'pomo';
    els.time.hidden = false;
    if (m === 'digital') {
      const d = S.digital;
      const rem = d.running ? Math.max(0, d.endAt - Date.now()) : d.remaining;
      const idle = !d.running && rem === d.total;
      els.label.textContent = d.running ? '• 남은 시간' : (rem <= 0 ? '• 시간 완료!' : '');
      els.label.hidden = idle;
      els.time.textContent = fmt(rem);
      els.time.hidden = idle;
      els.timeInputs.hidden = !idle;
      if (idle) syncDigitalInputs();
      setRing(els.prog, d.total ? rem / d.total : 0, els.knob);
      els.start.textContent = d.running ? '⏸ 일시정지' : (rem < d.total && rem > 0 ? '▶ 계속' : '▶ 시작');
      els.reset.textContent = '↺ 초기화';
    } else if (m === 'pomo') {
      const p = S.pomo;
      const total = pomoTotal(p.phase);
      const rem = p.running ? Math.max(0, p.endAt - Date.now()) : p.remaining;
      const idle = !p.running && rem === total;
      drawPie(rem, p.phase);
      syncPomoInputs(idle);
      els.start.textContent = p.running ? '⏸ 일시정지' : (rem < total && rem > 0 ? '▶ 계속' : '▶ 시작');
      els.skip.textContent = '⏭ 건너뛰기';
      els.pomoInfo.textContent = p.phase === 'break' ? `☕ 휴식 시간 · 🍅 오늘 ${p.sessions}세션` : `🍅 오늘 ${p.sessions}세션`;
      els.prog.style.stroke = p.phase === 'focus' ? '#F4A928' : '#63B98A';
    } else {
      const w = S.sw;
      const el = w.running ? w.elapsed + (Date.now() - w.startAt) : w.elapsed;
      els.label.hidden = false;
      els.label.textContent = w.running ? '• 기록 중' : '• 스톱워치';
      els.time.textContent = fmtSW(el);
      setRing(els.prog, (el % 60000) / 60000, els.knob);
      els.prog.style.stroke = '#F4A928';
      els.start.textContent = w.running ? '⏸ 일시정지' : (el > 0 ? '▶ 계속' : '▶ 시작');
      els.skip.textContent = '🚩 랩 기록';
      els.skip.disabled = w.elapsed <= 0 && !w.running;
      els.laps.innerHTML = w.laps.slice().reverse().map((l, i) => {
        const idx = w.laps.length - i;
        return `<span class="lap-chip"><b>랩 ${idx}</b> ${fmtSW(l.lap)} <span style="color:#B49F82">(+${fmtSW(l.total)})</span></span>`;
      }).join('');
    }
    els.reset.disabled = false;
  }

  function tick() {
    if (!els.time) return;
    if (S.mode === 'digital' && S.digital.running) {
      const rem = S.digital.endAt - Date.now();
      if (rem <= 0) {
        S.digital.running = false; S.digital.remaining = 0;
        CT.audio.timerDone();
        CT.toast('⏰ 시간이 끝났어요!');
        flashDone();
      }
      render();
    } else if (S.mode === 'pomo' && S.pomo.running) {
      const p = S.pomo;
      if (p.endAt - Date.now() <= 0) {
        if (p.phase === 'focus') {
          p.sessions++; savePomoSessions();
          p.phase = 'break';
          p.remaining = pomoTotal('break');
          p.endAt = Date.now() + p.remaining;
          CT.audio.pomoBreak();
          CT.toast('🥧 파이 타이머 집중 끝! ☕ 휴식 시간이에요');
        } else {
          p.phase = 'focus';
          p.remaining = pomoTotal('focus');
          p.endAt = Date.now() + p.remaining;
          CT.audio.timerDone();
          CT.toast('☕ 휴식 끝! 🥧 다시 시작해요');
        }
      }
      render();
      ensurePieLoop();
    } else if (S.mode === 'stopwatch' && S.sw.running) {
      render();
    }
  }

  function flashDone() {
    els.ringWrap.animate(
      [{ transform: 'scale(1)' }, { transform: 'scale(1.04)' }, { transform: 'scale(1)' }, { transform: 'scale(1.03)' }, { transform: 'scale(1)' }],
      { duration: 700, iterations: 1 });
  }

  function toggleStart() {
    CT.audio.unlock();
    const m = S.mode;
    if (m === 'digital') {
      const d = S.digital;
      if (d.running) { d.remaining = Math.max(0, d.endAt - Date.now()); d.running = false; }
      else {
        if (d.remaining <= 0) d.remaining = d.total;
        if (d.remaining <= 0) d.remaining = 15 * 60 * 1000;
        d.endAt = Date.now() + d.remaining; d.running = true; CT.audio.pop();
      }
    } else if (m === 'pomo') {
      const p = S.pomo;
      if (p.running) { p.remaining = Math.max(0, p.endAt - Date.now()); p.running = false; }
      else {
        const total = pomoTotal(p.phase);
        if (p.remaining <= 0) p.remaining = total;
        p.endAt = Date.now() + p.remaining; p.running = true; CT.audio.pop();
      }
    } else {
      const w = S.sw;
      if (w.running) { w.elapsed += Date.now() - w.startAt; w.running = false; }
      else { w.startAt = Date.now(); w.running = true; CT.audio.pop(); }
    }
    render();
  }

  function doReset() {
    const m = S.mode;
    if (m === 'digital') {
      S.digital.remaining = S.digital.total; S.digital.running = false;
    } else if (m === 'pomo') {
      S.pomo.running = false; S.pomo.phase = 'focus'; S.pomo.remaining = pomoTotal('focus');
    } else {
      S.sw.running = false; S.sw.elapsed = 0; S.sw.laps = []; S.sw.startAt = 0;
    }
    render();
  }

  function doSecondary() {
    const m = S.mode;
    if (m === 'pomo') {
      const p = S.pomo;
      p.phase = p.phase === 'focus' ? 'break' : 'focus';
      p.remaining = pomoTotal(p.phase);
      if (p.running) p.endAt = Date.now() + p.remaining;
      CT.audio.pop(); render();
    } else if (m === 'stopwatch') {
      const w = S.sw;
      const el = w.running ? w.elapsed + (Date.now() - w.startAt) : w.elapsed;
      if (el <= 0) return;
      w.laps.push({ lap: el - (w.laps.length ? w.laps[w.laps.length - 1].total : 0), total: el });
      CT.audio.tick(); render();
    }
  }

  function setDigitalMin(min, sec) {
    const d = S.digital;
    const total = Math.max(1, Math.round(min * 60 + (sec || 0))) * 1000;
    d.total = total; d.remaining = total; d.running = false; d.lastMin = min;
    render();
  }

  /* ── 원판 클릭·드래그로 분 맞추기 ── */
  function pieMinFromEvent(e) {
    const r = els.pie.getBoundingClientRect();
    if (!r.width) return null;
    const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    let deg = Math.atan2(dx, -dy) * 180 / Math.PI;
    if (deg < 0) deg += 360;
    let m = Math.round(deg / 6); if (m === 0) m = 60;
    return CT.clamp(m, 1, 60);
  }
  function setPieMin(min) {
    const p = S.pomo;
    p.focusMin = CT.clamp(min, 1, 60); p.focusSec = 0; p.phase = 'focus'; p.running = false;
    p.remaining = pomoTotal('focus');
    savePieCfg(); render();
  }
  let pieDrag = false;

  function toggleFull() {
    const on = document.body.classList.toggle('focus-timer');
    if (on) {
      try { const p = document.documentElement.requestFullscreen && document.documentElement.requestFullscreen(); if (p && p.catch) p.catch(() => {}); } catch (e) {}
    } else {
      try { if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {}); } catch (e) {}
    }
    els.full.textContent = on ? '⛶ 나가기' : '⛶ 전체 화면';
    CT.app && CT.app.relayout && setTimeout(CT.app.relayout, 60);
  }

  function init() {
    els = {
      modes: $('#tmModes'), sound: $('#tmSound'), full: $('#tmFull'), ringWrap: $('#tmRingWrap'),
      prog: $('#tmRingProg'), knob: $('#tmRingKnob'), label: $('#tmLabel'), time: $('#tmTime'),
      timeInputs: $('#tmTimeInputs'), tmMin: $('#tmMin'), tmSec: $('#tmSec'),
      pieRow: $('#tmPieRow'), pieMin: $('#tmPieMin'), pieSec: $('#tmPieSec'), pomoFocus: $('#tmPomoFocus'), pomoBreak: $('#tmPomoBreak'),
      start: $('#tmStart'), reset: $('#tmReset'), skip: $('#tmSkip'),
      pomoCfg: $('#tmPomoCfg'), pomoInfo: $('#tmPomoInfo'),
      pie: $('#tmPieSvg'), pieSlice: $('#tmPieSlice'), pieTicks: $('#tmPieTicks'), pieNums: $('#tmPieNums'), pieKnob: $('#tmPieKnob'), pieNeedle: $('#tmPieNeedle'),
      laps: $('#tmLaps'), titleRow: $('#tmTitleRow'), title: $('#tmTitle'),
      ringSvg: $('#tmRingSvg'), analog: $('#tmAnalog'), center: $('#tmCenter'), clockFoot: $('#tmClockFoot'),
      cfDate: $('#cfDate'), cfTime: $('#cfTime'), dclock: $('#tmDClock'), dcDate: $('#dcDate'), dcToggle: $('#dcToggle'),
      dcAmpm: $('#dcAmpm'), dcHms: $('#dcHms'), dcTime: $('#dcTime'), ahHour: $('#ahHour'), ahMin: $('#ahMin'), ahSec: $('#ahSec'),
      ahTicks: $('#ahTicks'), ahNums: $('#ahNums'), controls: $('#tmControls'),
      ckModes: $('#ckModes'), ckRingWrap: $('#ckRingWrap')
    };
    els.prog.style.strokeDasharray = C.toFixed(2);
    els.prog.style.strokeDashoffset = C.toFixed(2);
    buildPie();
    if (els.pie) {
      els.pie.addEventListener('pointerdown', (e) => {
        if (S.mode !== 'pomo') return;
        pieDrag = true; try { els.pie.setPointerCapture(e.pointerId); } catch (err) {}
        const m = pieMinFromEvent(e); if (m) { setPieMin(m); CT.audio.tick(); }
      });
      els.pie.addEventListener('pointermove', (e) => {
        if (!pieDrag || S.mode !== 'pomo') return;
        const m = pieMinFromEvent(e); if (m && m !== S.pomo.focusMin) { setPieMin(m); CT.audio.tick(); }
      });
      const endDrag = () => { pieDrag = false; };
      els.pie.addEventListener('pointerup', endDrag);
      els.pie.addEventListener('pointercancel', endDrag);
    }

    els.dcToggle.addEventListener('click', () => {
      S.clock24 = !S.clock24; CT.store.set('ct_clock24_v1', S.clock24);
      CT.audio.tick(); lastDigitalStr = ''; updateClock();
    });
    if (els.ckModes) els.ckModes.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
      if (b.dataset.cmode === S.clockMode) return;
      S.clockMode = b.dataset.cmode; lastDigitalStr = '';
      CT.audio.tick(); renderClock();
    }));

    els.modes.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
      if (b.dataset.mode === S.mode) return;
      // 다른 모드로 갈 때는 재생만 멈춤
      if (S.digital.running) { S.digital.remaining = Math.max(0, S.digital.endAt - Date.now()); S.digital.running = false; }
      if (S.pomo.running) { S.pomo.remaining = Math.max(0, S.pomo.endAt - Date.now()); S.pomo.running = false; }
      if (S.sw.running) { S.sw.elapsed += Date.now() - S.sw.startAt; S.sw.running = false; }
      S.mode = b.dataset.mode;
      CT.audio.tick(); render();
    }));
    els.start.addEventListener('click', toggleStart);
    els.reset.addEventListener('click', doReset);
    els.skip.addEventListener('click', doSecondary);
    /* ── 숫자 직접 입력 (디지털 타이머 · 파이 타이머) — Enter 또는 ▶ 시작으로 바로 재생 ── */
    [els.tmMin, els.tmSec].forEach((inp) => {
      inp.addEventListener('input', () => { onlyDigits(inp, 2); applyDigitalInputs(); });
      inp.addEventListener('focus', () => { try { inp.select(); } catch (e) {} });
      inp.addEventListener('blur', () => { if (!inp.value) inp.value = '00'; render(); });
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); applyDigitalInputs(); toggleStart(); } });
    });
    if (els.pieMin && els.pieSec) {
      [els.pieMin, els.pieSec].forEach((inp) => {
        inp.addEventListener('input', () => {
          if (S.pomo.running) return;
          onlyDigits(inp, 2);
          applyPomoInputs(Number(els.pieMin.value || 0), Number(els.pieSec.value || 0));
        });
        inp.addEventListener('focus', () => { try { inp.select(); } catch (e) {} });
        inp.addEventListener('blur', () => { render(); });
        inp.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' && !e.isComposing) {
            e.preventDefault();
            applyPomoInputs(Number(els.pieMin.value || 0), Number(els.pieSec.value || 0));
            if (!S.pomo.running) toggleStart();
          }
        });
      });
    }
    if (els.pomoFocus) {
      els.pomoFocus.addEventListener('input', () => {
        onlyDigits(els.pomoFocus, 2);
        applyPomoInputs(Number(els.pomoFocus.value || 0), S.pomo.focusSec);
      });
      els.pomoFocus.addEventListener('focus', () => { try { els.pomoFocus.select(); } catch (e) {} });
      els.pomoFocus.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); applyPomoInputs(Number(els.pomoFocus.value || 0), S.pomo.focusSec); if (!S.pomo.running) toggleStart(); } });
    }
    if (els.pomoBreak) {
      els.pomoBreak.addEventListener('input', () => {
        onlyDigits(els.pomoBreak, 2);
        const p = S.pomo; p.breakMin = CT.clamp(Number(els.pomoBreak.value || 1), 1, 30);
        if (p.phase === 'break' && !p.running) p.remaining = pomoTotal('break');
        savePieCfg(); render();
      });
      els.pomoBreak.addEventListener('focus', () => { try { els.pomoBreak.select(); } catch (e) {} });
      els.pomoBreak.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); render(); if (!S.pomo.running) toggleStart(); } });
    }
    if (els.title) {
      els.title.value = S.title;
      els.title.addEventListener('input', CT.debounce(() => {
        S.title = els.title.value; CT.store.set('ct_timer_title_v1', S.title);
      }, 200));
      els.title.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); els.title.blur(); if (S.mode !== 'stopwatch' && !S.digital.running && S.mode === 'digital') toggleStart(); }
      });
    }
    els.full.addEventListener('click', toggleFull);
    els.sound.addEventListener('click', () => CT.audio.setEnabled(!CT.audio.enabled));

    document.addEventListener('fullscreenchange', () => {
      if (!document.fullscreenElement && document.body.classList.contains('focus-timer') && !window.__ctForceExit) {
        // 사용자가 기기 뒤로가기·ESC로 전체 화면을 빠져나오면 화면도 되돌림
        document.body.classList.remove('focus-timer');
        els.full.textContent = '⛶ 전체 화면';
      }
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && document.body.classList.contains('focus-timer')) toggleFull();
    });
    window.addEventListener('resize', render);
    tickTimer = setInterval(tick, 80);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { tick(); if (clockActive) ensureClockLoop(); } });
    render();
    renderClock();
  }

  CT.timer = {
    init,
    onShow: () => { clockActive = false; render(); },
    onShowClock: () => { clockActive = true; renderClock(); ensureClockLoop(); },
    onHideClock: () => { clockActive = false; },
    get mode() { return S.mode; },
    get clockMode() { return S.clockMode; }
  };
})();
