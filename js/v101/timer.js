/* ═══ ① 타이머 — 디지털 · 🥧 파이 타이머 · 스톱워치 · 시계 ═══ */
(function () {
  const CT = window.CT;
  const $ = CT.$;
  const C = 2 * Math.PI * 170;
  const PIE_R = 132; // 파이 반지름(viewBox 400 기준)
  let els = {};
  let tickTimer = null;

  const S = {
    mode: 'digital',
    focusText: CT.store.get('ct_timer_focus_v1', '') || '',
    clock24: CT.store.get('ct_clock24_v1', true) !== false,
    digital: { total: 15 * 60 * 1000, remaining: 15 * 60 * 1000, running: false, endAt: 0, lastMin: 15 },
    pomo: { focusMin: 25, breakMin: 5, phase: 'focus', remaining: 25 * 60 * 1000, running: false, endAt: 0, sessions: 0 },
    sw: { elapsed: 0, running: false, startAt: 0, laps: [] }
  };

  /* 오늘 뽀모도로 세션 수 + 파이 타이머 저장값 */
  (function loadPomoSessions() {
    const saved = CT.store.get('ct_pomo_v1', null);
    if (saved && saved.date === CT.todayKey()) S.pomo.sessions = saved.n || 0;
    const pie = CT.store.get('ct_pie_v1', null);
    if (pie) {
      if (pie.focus) S.pomo.focusMin = CT.clamp(Number(pie.focus) || 25, 1, 60);
      if (pie.break) S.pomo.breakMin = CT.clamp(Number(pie.break) || 5, 1, 30);
      S.pomo.remaining = S.pomo.focusMin * 60 * 1000;
    }
  })();
  function savePomoSessions() { CT.store.set('ct_pomo_v1', { date: CT.todayKey(), n: S.pomo.sessions }); }
  function savePieCfg() { CT.store.set('ct_pie_v1', { focus: S.pomo.focusMin, break: S.pomo.breakMin }); }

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

  /* ── 시계 모드 (아날로그 · 디지털) ── */
  let clockRAF = 0, analogBuilt = false, lastDigitalStr = '';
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
    if (S.mode !== 'analog' && S.mode !== 'clock') return;
    const now = new Date();
    const h = now.getHours(), mi = now.getMinutes(), s = now.getSeconds(), ms = now.getMilliseconds();
    const dateTxt = CT.fmtNoticeDate(now);
    if (S.mode === 'analog') {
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
    if (S.mode !== 'analog' && S.mode !== 'clock') return;
    updateClock();
    clockRAF = requestAnimationFrame(clockLoop);
  }
  function ensureClockLoop() { if (!clockRAF) clockRAF = requestAnimationFrame(clockLoop); }

  /* ── 🥧 파이 타이머 원판 ── */
  let pieRAF = 0;
  function buildPie() {
    if (!els.pieTicks || els.pieTicks.childNodes.length) return;
    let ticks = '', nums = '';
    for (let i = 0; i < 60; i++) {
      const major = i % 5 === 0;
      const a = i * 6 * Math.PI / 180;
      const r1 = 143, r2 = major ? 161 : 154;
      ticks += `<line x1="${(200 + Math.sin(a) * r1).toFixed(1)}" y1="${(200 - Math.cos(a) * r1).toFixed(1)}" x2="${(200 + Math.sin(a) * r2).toFixed(1)}" y2="${(200 - Math.cos(a) * r2).toFixed(1)}" stroke="${major ? '#6B5338' : '#C9B494'}" stroke-width="${major ? 3.4 : 1.6}" stroke-linecap="round"/>`;
    }
    for (let m = 5; m <= 60; m += 5) {
      const a = m * 6 * Math.PI / 180;
      const r = 171;
      nums += `<text x="${(200 + Math.sin(a) * r).toFixed(1)}" y="${(200 - Math.cos(a) * r + 1).toFixed(1)}" font-size="${m % 10 === 0 ? 17 : 14.5}" font-weight="700">${m}</text>`;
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
    els.pieKnob.setAttribute('stroke', phase === 'break' ? '#2F9B76' : '#E05545');
  }
  function pieLoop() {
    if (S.mode !== 'pomo' || !S.pomo.running) { pieRAF = 0; return; }
    render();
    pieRAF = requestAnimationFrame(pieLoop);
  }
  function ensurePieLoop() { if (!pieRAF && S.mode === 'pomo' && S.pomo.running) pieRAF = requestAnimationFrame(pieLoop); }

  function render() {
    if (!els.time) return;
    const m = S.mode;
    els.modes.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.mode === m));
    const isClock = m === 'analog' || m === 'clock';
    els.ringWrap.hidden = m === 'clock';
    els.ringWrap.classList.toggle('pie-mode', m === 'pomo');
    els.ringWrap.classList.toggle('break', m === 'pomo' && S.pomo.phase === 'break');
    els.ringSvg.toggleAttribute('hidden', m === 'analog' || m === 'pomo');
    if (els.pie) els.pie.toggleAttribute('hidden', m !== 'pomo');
    els.center.hidden = m === 'analog';
    if (els.analog) els.analog.toggleAttribute('hidden', m !== 'analog');
    els.clockFoot.hidden = m !== 'analog';
    els.dclock.hidden = m !== 'clock';
    els.controls.hidden = isClock;
    els.quickRow.hidden = m !== 'digital';
    if (els.pieQuick) els.pieQuick.hidden = m !== 'pomo';
    els.focusRow.hidden = m === 'stopwatch' || isClock;
    els.pomoCfg.hidden = m !== 'pomo';
    els.laps.hidden = m !== 'stopwatch';
    els.skip.hidden = m === 'digital' || isClock;
    if (isClock) { ensureClockLoop(); updateClock(); return; }
    if (m === 'pomo') ensurePieLoop();

    if (m === 'digital') {
      const d = S.digital;
      const rem = d.running ? Math.max(0, d.endAt - Date.now()) : d.remaining;
      els.label.textContent = d.running ? '• 남은 시간' : (rem <= 0 ? '• 시간 완료!' : '• 남은 시간');
      els.time.textContent = fmt(rem);
      els.chip.textContent = `${d.lastMin}분 타이머 ✎`;
      els.chip.hidden = false;
      setRing(els.prog, d.total ? rem / d.total : 0, els.knob);
      els.start.textContent = d.running ? '⏸ 일시정지' : (rem < d.total && rem > 0 ? '▶ 계속' : '▶ 시작');
      els.reset.textContent = '↺ 초기화';
      els.quickRow.querySelectorAll('.chip').forEach((c) => c.classList.toggle('sel', Number(c.dataset.min) === d.lastMin));
    } else if (m === 'pomo') {
      const p = S.pomo;
      const totalMin = p.phase === 'focus' ? p.focusMin : p.breakMin;
      const total = totalMin * 60 * 1000;
      const rem = p.running ? Math.max(0, p.endAt - Date.now()) : p.remaining;
      els.label.textContent = p.phase === 'break' ? '☕ 휴식 시간' : (p.running ? '• 남은 시간' : (rem <= 0 ? '• 시간 완료!' : '🥧 파이 타이머'));
      els.time.textContent = fmt(rem);
      els.chip.hidden = true;
      drawPie(rem, p.phase);
      els.start.textContent = p.running ? '⏸ 일시정지' : (rem < total && rem > 0 ? '▶ 계속' : '▶ 시작');
      els.skip.textContent = '⏭ 건너뛰기';
      els.pomoFocusVal.textContent = p.focusMin;
      els.pomoBreakVal.textContent = p.breakMin;
      els.pomoInfo.textContent = `🍅 오늘 ${p.sessions}세션`;
      els.prog.style.stroke = p.phase === 'focus' ? '#F4A928' : '#63B98A';
      if (els.pieQuick) els.pieQuick.querySelectorAll('.chip').forEach((c) => c.classList.toggle('sel', p.phase === 'focus' && Number(c.dataset.pmin) === p.focusMin));
    } else {
      const w = S.sw;
      const el = w.running ? w.elapsed + (Date.now() - w.startAt) : w.elapsed;
      els.label.textContent = w.running ? '• 기록 중' : '• 스톱워치';
      els.time.textContent = fmtSW(el);
      els.chip.hidden = true;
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
          p.remaining = p.breakMin * 60 * 1000;
          p.endAt = Date.now() + p.remaining;
          CT.audio.pomoBreak();
          CT.toast('🥧 파이 타이머 집중 끝! ☕ 휴식 시간이에요');
        } else {
          p.phase = 'focus';
          p.remaining = p.focusMin * 60 * 1000;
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
        const total = (p.phase === 'focus' ? p.focusMin : p.breakMin) * 60 * 1000;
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
      S.pomo.running = false; S.pomo.phase = 'focus'; S.pomo.remaining = S.pomo.focusMin * 60 * 1000;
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
      p.remaining = (p.phase === 'focus' ? p.focusMin : p.breakMin) * 60 * 1000;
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

  function openTimeModal() {
    const d = S.digital;
    let mm = Math.floor(d.remaining / 60000), ss = Math.round((d.remaining % 60000) / 1000);
    const modal = CT.openModal(`
      <div class="modal-head"><div class="modal-title">⏱️ 타이머 시간 설정</div><button class="modal-close" data-close>✕</button></div>
      <div class="cln-time-set" style="padding:10px 0 4px">
        <div class="stp-group">
          <button class="stp-btn lg" data-t="m-">−</button><b class="stp-val lg" id="ttM" style="font-size:28px;min-width:52px;text-align:center">${CT.pad2(mm)}</b><button class="stp-btn lg" data-t="m+">+</button><span class="stp-unit">분</span>
        </div><span class="cln-colon">:</span>
        <div class="stp-group">
          <button class="stp-btn lg" data-t="s-">−</button><b class="stp-val lg" id="ttS" style="font-size:28px;min-width:52px;text-align:center">${CT.pad2(ss)}</b><button class="stp-btn lg" data-t="s+">+</button><span class="stp-unit">초</span>
        </div>
      </div>
      <div class="cln-hint" style="text-align:center">분은 0~99분, 초는 5초씩 움직여요.</div>
      <div class="set-actions" style="justify-content:center;margin-top:12px"><button class="btn primary" data-apply>적용</button></div>
    `);
    const mEl = modal.querySelector('#ttM'), sEl = modal.querySelector('#ttS');
    const paint = () => { mEl.textContent = CT.pad2(mm); sEl.textContent = CT.pad2(ss); };
    modal.querySelectorAll('[data-t]').forEach((b) => b.addEventListener('click', () => {
      const k = b.dataset.t;
      if (k === 'm-') mm = CT.clamp(mm - 1, 0, 99);
      if (k === 'm+') mm = CT.clamp(mm + 1, 0, 99);
      if (k === 's-') ss = (ss - 5 + 60) % 60;
      if (k === 's+') ss = (ss + 5) % 60;
      paint(); CT.audio.tick();
    }));
    modal.querySelector('[data-close]').addEventListener('click', CT.closeModal);
    modal.querySelector('[data-apply]').addEventListener('click', () => {
      let totalSec = mm * 60 + ss; if (totalSec <= 0) totalSec = 60;
      const d2 = S.digital; d2.total = totalSec * 1000; d2.remaining = d2.total; d2.running = false; d2.lastMin = Math.floor(totalSec / 60);
      CT.closeModal(); render();
    });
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
    p.focusMin = CT.clamp(min, 1, 60); p.phase = 'focus'; p.running = false;
    p.remaining = p.focusMin * 60 * 1000;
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
      prog: $('#tmRingProg'), knob: $('#tmRingKnob'), label: $('#tmLabel'), time: $('#tmTime'), chip: $('#tmChip'),
      start: $('#tmStart'), reset: $('#tmReset'), skip: $('#tmSkip'), quickRow: $('#tmQuickRow'),
      pomoCfg: $('#tmPomoCfg'), pomoFocusVal: $('#tmPomoFocusVal'), pomoBreakVal: $('#tmPomoBreakVal'), pomoInfo: $('#tmPomoInfo'),
      pie: $('#tmPieSvg'), pieSlice: $('#tmPieSlice'), pieTicks: $('#tmPieTicks'), pieNums: $('#tmPieNums'), pieKnob: $('#tmPieKnob'), pieNeedle: $('#tmPieNeedle'),
      pieQuick: $('#tmPieQuick'),
      laps: $('#tmLaps'), focusRow: $('#tmFocusRow'), focus: $('#tmFocus'),
      ringSvg: $('#tmRingSvg'), analog: $('#tmAnalog'), center: $('#tmCenter'), clockFoot: $('#tmClockFoot'),
      cfDate: $('#cfDate'), cfTime: $('#cfTime'), dclock: $('#tmDClock'), dcDate: $('#dcDate'), dcToggle: $('#dcToggle'),
      dcAmpm: $('#dcAmpm'), dcHms: $('#dcHms'), dcTime: $('#dcTime'), ahHour: $('#ahHour'), ahMin: $('#ahMin'), ahSec: $('#ahSec'),
      ahTicks: $('#ahTicks'), ahNums: $('#ahNums'), controls: $('#tmControls')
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
    if (els.pieQuick) els.pieQuick.querySelectorAll('[data-pmin]').forEach((c) => c.addEventListener('click', () => {
      CT.audio.tick(); setPieMin(Number(c.dataset.pmin));
    }));

    els.dcToggle.addEventListener('click', () => {
      S.clock24 = !S.clock24; CT.store.set('ct_clock24_v1', S.clock24);
      CT.audio.tick(); lastDigitalStr = ''; updateClock();
    });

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
    els.chip.addEventListener('click', openTimeModal);
    els.quickRow.querySelectorAll('.chip').forEach((c) => c.addEventListener('click', () => {
      CT.audio.tick(); setDigitalMin(Number(c.dataset.min), 0);
    }));
    els.pomoCfg.querySelectorAll('[data-pstep]').forEach((b) => b.addEventListener('click', () => {
      const p = S.pomo, d = Number(b.dataset.d);
      if (b.dataset.pstep === 'focus') p.focusMin = CT.clamp(p.focusMin + d, 1, 60);
      else p.breakMin = CT.clamp(p.breakMin + d, 1, 30);
      p.running = false; p.phase = 'focus'; p.remaining = p.focusMin * 60 * 1000;
      savePieCfg(); CT.audio.tick(); render();
    }));
    els.focus.value = S.focusText;
    els.focus.addEventListener('input', CT.debounce(() => {
      S.focusText = els.focus.value; CT.store.set('ct_timer_focus_v1', S.focusText);
    }, 250));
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
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { tick(); if (S.mode === 'analog' || S.mode === 'clock') ensureClockLoop(); } });
    render();
  }

  CT.timer = { init, onShow: () => { render(); }, get mode() { return S.mode; } };
})();
