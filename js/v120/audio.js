/* ═══ 교실 도구 · 소리(Web Audio) ═══ */
(function () {
  const CT = window.CT;
  let ctx = null;
  let enabled = CT.store.get('ct_sound_v1', true) !== false;
  const listeners = [];

  function ac() {
    try {
      if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    } catch (e) { ctx = null; }
    return ctx;
  }

  function tone(o) {
    if (!enabled) return; const c = ac(); if (!c) return;
    const { f = 660, f2 = null, t = 0.14, type = 'sine', v = 0.16, delay = 0 } = o || {};
    try {
      const osc = c.createOscillator(), g = c.createGain();
      osc.type = type;
      const t0 = c.currentTime + delay;
      osc.frequency.setValueAtTime(f, t0);
      if (f2) osc.frequency.exponentialRampToValueAtTime(Math.max(30, f2), t0 + t);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(v, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + t);
      osc.connect(g); g.connect(c.destination);
      osc.start(t0); osc.stop(t0 + t + 0.04);
    } catch (e) {}
  }

  function noise(o) {
    if (!enabled) return; const c = ac(); if (!c) return;
    const { t = 0.28, v = 0.32, delay = 0, freq = 1400, q = 0.7, type = 'bandpass' } = o || {};
    try {
      const len = Math.floor(c.sampleRate * t);
      const buf = c.createBuffer(1, len, c.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.2);
      const src = c.createBufferSource(); src.buffer = buf;
      const flt = c.createBiquadFilter(); flt.type = type; flt.frequency.value = freq; flt.Q.value = q;
      const g = c.createGain(); g.gain.value = v;
      src.connect(flt); flt.connect(g); g.connect(c.destination);
      src.start(c.currentTime + delay);
    } catch (e) {}
  }

  /* ═════════ 🎵 정글 드롭 BGM — Web Audio 로 직접 합성(외부 음원 0) ═════════
     봉고/콩가 리듬 + 마림바 멜로디 + 가벼운 셰이커·우드블록. 4마디(32개 8분음표) 루프.
     배속(1x·1.5x·2x)에 맞춰 템포가 살짝 신나게 올라가고, 소리 OFF·완주·초기화·탭 이동 시 즉시 멈춘다. */
  const BGM = (function () {
    const BASE_STEP = 60 / 112 / 2;        // 112 BPM 의 8분음표 = 0.2679초
    const VOL = 0.19;
    const st = { wanted: false, timer: 0, nextT: 0, step: 0, tempo: 1, master: null };
    const F = {
      G2: 98.0, A2: 110.0, C3: 130.81, D3: 146.83, E3: 164.81, G3: 196.0,
      A4: 440.0, C5: 523.25, D5: 587.33, E5: 659.25, G5: 783.99, A5: 880.0, C6: 1046.5
    };
    /* 4마디 마림바 멜로디 — [스텝, 주파수, 세기] (스텝 0~31, 8분음표 기준) */
    const MELODY = [
      [0, F.C5, 1], [2, F.E5, 0.85], [3, F.G5, 0.95], [4, F.E5, 0.8], [6, F.C5, 0.8], [7, F.D5, 0.8],
      [8, F.E5, 0.95], [10, F.G5, 0.85], [11, F.A5, 1], [12, F.G5, 0.85], [14, F.E5, 0.8],
      [16, F.D5, 0.85], [17, F.E5, 0.8], [18, F.G5, 1], [20, F.E5, 0.85], [22, F.D5, 0.8], [23, F.C5, 0.8],
      [24, F.A4, 0.9], [26, F.C5, 0.85], [27, F.D5, 0.85], [28, F.E5, 0.95], [30, F.G5, 1], [31, F.A5, 0.8]
    ];
    const BASS = [
      [0, F.C3], [4, F.G2], [8, F.C3], [12, F.G2], [16, F.A2], [20, F.E3], [24, F.C3], [28, F.G2],
      [2, F.C3], [10, F.C3], [18, F.A2], [26, F.C3]
    ];
    /* 봉고/콩가 — bar(0~3) 별 8분음표 패턴: 'l'=낮은 통, 'h'=높은 슬랩, '.'=쉼 */
    const BONGO = [
      ['l', '.', 'h', 'h', 'l', 'h', '.', 'h'],
      ['l', '.', 'h', 'h', 'l', '.', 'l', 'h'],
      ['l', 'h', 'h', '.', 'l', 'h', '.', 'h'],
      ['l', '.', 'h', 'h', 'l', 'h', 'h', 'h']
    ];

    function ctxNow() { return ctx ? ctx.currentTime : 0; }
    function master() {
      const c = ac(); if (!c) return null;
      if (!st.master || st.master.context !== c) {
        st.master = c.createGain(); st.master.gain.value = VOL; st.master.connect(c.destination);
      }
      return st.master;
    }
    function out() { return master(); }

    function marimba(t, f, v) {
      const c = ctx, m = out(); if (!c || !m) return;
      try {
        const o1 = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(), g2 = c.createGain();
        o1.type = 'sine'; o1.frequency.setValueAtTime(f, t);
        o2.type = 'triangle'; o2.frequency.setValueAtTime(f * 2, t);
        g2.gain.value = 0.28; o2.connect(g2); g2.connect(g); o1.connect(g); g.connect(m);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.5 * v, t + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
        o1.start(t); o2.start(t); o1.stop(t + 0.46); o2.stop(t + 0.46);
      } catch (e) {}
    }
    function bass(t, f, v) {
      const c = ctx, m = out(); if (!c || !m) return;
      try {
        const o = c.createOscillator(), g = c.createGain();
        o.type = 'triangle'; o.frequency.setValueAtTime(f, t);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.55 * (v || 1), t + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.26);
        o.connect(g); g.connect(m); o.start(t); o.stop(t + 0.3);
      } catch (e) {}
    }
    function bongoLow(t, v) {
      const c = ctx, m = out(); if (!c || !m) return;
      try {
        const o = c.createOscillator(), g = c.createGain();
        o.type = 'sine'; o.frequency.setValueAtTime(185, t); o.frequency.exponentialRampToValueAtTime(104, t + 0.11);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.75 * v, t + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
        o.connect(g); g.connect(m); o.start(t); o.stop(t + 0.19);
      } catch (e) {}
    }
    function bongoHigh(t, v) {
      const c = ctx, m = out(); if (!c || !m) return;
      try {
        const o = c.createOscillator(), g = c.createGain();
        o.type = 'sine'; o.frequency.setValueAtTime(400, t); o.frequency.exponentialRampToValueAtTime(265, t + 0.055);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.42 * v, t + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.085);
        o.connect(g); g.connect(m); o.start(t); o.stop(t + 0.11);
        const len = Math.floor(c.sampleRate * 0.045), buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.4);
        const src = c.createBufferSource(); src.buffer = buf;
        const flt = c.createBiquadFilter(); flt.type = 'bandpass'; flt.frequency.value = 1750; flt.Q.value = 1.1;
        const ng = c.createGain(); ng.gain.value = 0.24 * v;
        src.connect(flt); flt.connect(ng); ng.connect(m); src.start(t);
      } catch (e) {}
    }
    function shaker(t, v) {
      const c = ctx, m = out(); if (!c || !m) return;
      try {
        const len = Math.floor(c.sampleRate * 0.035), buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.8);
        const src = c.createBufferSource(); src.buffer = buf;
        const flt = c.createBiquadFilter(); flt.type = 'highpass'; flt.frequency.value = 6200;
        const ng = c.createGain(); ng.gain.value = 0.09 * v;
        src.connect(flt); flt.connect(ng); ng.connect(m); src.start(t);
      } catch (e) {}
    }
    function woodblock(t, v) {
      const c = ctx, m = out(); if (!c || !m) return;
      try {
        const o = c.createOscillator(), g = c.createGain();
        o.type = 'square'; o.frequency.setValueAtTime(1120, t);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.16 * v, t + 0.003);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);
        o.connect(g); g.connect(m); o.start(t); o.stop(t + 0.05);
      } catch (e) {}
    }

    function scheduleStep(i, t) {
      const s = ((i % 32) + 32) % 32;
      const bar = Math.floor(s / 8), inBar = s % 8;
      /* 마림바 멜로디 */
      for (let k = 0; k < MELODY.length; k++) {
        const m = MELODY[k];
        if (m[0] === s) marimba(t, m[1], m[2]);
      }
      /* 베이스 */
      for (let k = 0; k < BASS.length; k++) {
        const b = BASS[k];
        if (b[0] === s) bass(t, b[1], 0.85);
      }
      /* 봉고/콩가 */
      const pat = BONGO[bar][inBar];
      if (pat === 'l') bongoLow(t, 0.9); else if (pat === 'h') bongoHigh(t, 0.85);
      if (inBar === 3 || inBar === 6) bongoHigh(t, 0.32);
      /* 셰이커 — 엇박 */
      if (inBar % 2 === 1) shaker(t, 0.9); else shaker(t, 0.35);
      /* 우드블록 — 2·4마디 끝 */
      if ((bar === 1 || bar === 3) && inBar === 7) woodblock(t, 0.9);
    }

    function tick() {
      const c = ctx; if (!c || !st.wanted || !enabled) return;
      const stepDur = BASE_STEP / st.tempo;
      let guard = 0;
      while (st.nextT < c.currentTime + 0.14 && guard++ < 24) {
        if (st.nextT < c.currentTime - 0.05) st.nextT = c.currentTime + 0.02;
        scheduleStep(st.step, st.nextT);
        st.step++; st.nextT += stepDur;
      }
    }
    function begin() {
      const c = ac(); if (!c || !enabled || !st.wanted) return;
      master(); if (st.master) { try { st.master.gain.cancelScheduledValues(c.currentTime); st.master.gain.setValueAtTime(VOL, c.currentTime); } catch (e) {} }
      if (st.timer) return;
      st.step = 0; st.nextT = c.currentTime + 0.08;
      st.timer = setInterval(tick, 28);
      tick();
    }
    return {
      start(tempo) { try { RACE_BGM.stop(); } catch (e) {} st.wanted = true; if (tempo) st.tempo = tempo; begin(); },
      stop() {
        st.wanted = false;
        if (st.timer) { clearInterval(st.timer); st.timer = 0; }
        const c = ctx; if (c && st.master) { try { st.master.gain.cancelScheduledValues(c.currentTime); st.master.gain.setValueAtTime(0.0001, c.currentTime + 0.04); } catch (e) {} }
      },
      setTempo(t) { st.tempo = Math.max(0.5, Math.min(2, t || 1)); },
      mute() {
        if (st.timer) { clearInterval(st.timer); st.timer = 0; }
        const c = ctx; if (c && st.master) { try { st.master.gain.cancelScheduledValues(c.currentTime); st.master.gain.setValueAtTime(0.0001, c.currentTime); } catch (e) {} }
      },
      unmute() { if (st.wanted) begin(); },
      get playing() { return !!st.timer; },
      get wanted() { return st.wanted; }
    };
  })();


  /* ═════════ 🏃🏁 달리기·레이싱 전용 BGM — 테마별 Web Audio 직접 합성(외부 음원 0) ═════════
     · animal : 밝고 통통 튀는 운동회 질주 — 마칭 스네어·킥·실로폰/브라스 멜로디 (136 BPM)
     · car    : 손에 땀 쥐는 아케이드 F1 서킷 — 드라이빙 8분음표 신스 베이스·킥·하이햇·긴장 리드 아르페지오 (148 BPM)
     막판 25% 결승 구간에서 setEnergy(true) → 템포·에너지가 살짝 업된다. 소리 OFF·초기화·탭 이동·빵빠레 직전 즉시 정지. */
  const RACE_BGM = (function () {
    const VOL = 0.17;
    const st = { wanted: false, theme: 'animal', timer: 0, nextT: 0, step: 0, energy: 1, master: null };
    const BP = { animal: 136, car: 148 };
    function master() {
      const c = ac(); if (!c) return null;
      if (!st.master || st.master.context !== c) { st.master = c.createGain(); st.master.gain.value = VOL; st.master.connect(c.destination); }
      return st.master;
    }
    function kick(t, v) {
      const c = ctx, m = master(); if (!c || !m) return;
      try {
        const o = c.createOscillator(), g = c.createGain();
        o.type = 'sine'; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(46, t + 0.11);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.9 * v, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
        o.connect(g); g.connect(m); o.start(t); o.stop(t + 0.18);
      } catch (e) {}
    }
    function snare(t, v) {
      const c = ctx, m = master(); if (!c || !m) return;
      try {
        const len = Math.floor(c.sampleRate * 0.11), buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.2);
        const src = c.createBufferSource(); src.buffer = buf;
        const flt = c.createBiquadFilter(); flt.type = 'bandpass'; flt.frequency.value = 1900; flt.Q.value = 0.8;
        const g = c.createGain(); g.gain.value = 0.34 * v;
        src.connect(flt); flt.connect(g); g.connect(m); src.start(t);
        const o = c.createOscillator(), og = c.createGain();
        o.type = 'triangle'; o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(140, t + 0.06);
        og.gain.setValueAtTime(0.0001, t); og.gain.exponentialRampToValueAtTime(0.22 * v, t + 0.004); og.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
        o.connect(og); og.connect(m); o.start(t); o.stop(t + 0.1);
      } catch (e) {}
    }
    function hat(t, v) {
      const c = ctx, m = master(); if (!c || !m) return;
      try {
        const len = Math.floor(c.sampleRate * 0.035), buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
        const src = c.createBufferSource(); src.buffer = buf;
        const flt = c.createBiquadFilter(); flt.type = 'highpass'; flt.frequency.value = 7200;
        const g = c.createGain(); g.gain.value = 0.13 * v;
        src.connect(flt); flt.connect(g); g.connect(m); src.start(t);
      } catch (e) {}
    }
    function xyl(t, f, v) {  /* 실로폰/마림바 — 통통 튀는 짧은 음 */
      const c = ctx, m = master(); if (!c || !m) return;
      try {
        const o = c.createOscillator(), g = c.createGain();
        o.type = 'triangle'; o.frequency.setValueAtTime(f, t);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.42 * v, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
        o.connect(g); g.connect(m); o.start(t); o.stop(t + 0.25);
      } catch (e) {}
    }
    function brass(t, f, dur, v) {  /* 브라스풍 — 필터 여는 톱니 */
      const c = ctx, m = master(); if (!c || !m) return;
      try {
        const o = c.createOscillator(), o2 = c.createOscillator(), flt = c.createBiquadFilter(), g = c.createGain();
        o.type = 'sawtooth'; o2.type = 'square'; o.frequency.setValueAtTime(f, t); o2.frequency.setValueAtTime(f * 1.004, t);
        flt.type = 'lowpass'; flt.Q.value = 1.0; flt.frequency.setValueAtTime(900, t); flt.frequency.linearRampToValueAtTime(3000, t + 0.045); flt.frequency.linearRampToValueAtTime(1500, t + dur);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.24 * v, t + 0.02); g.gain.setValueAtTime(0.24 * v, t + Math.max(0.03, dur - 0.04)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.05);
        o.connect(flt); o2.connect(flt); flt.connect(g); g.connect(m); o.start(t); o2.start(t); o.stop(t + dur + 0.09); o2.stop(t + dur + 0.09);
      } catch (e) {}
    }
    function synthBass(t, f, v, dur) {  /* 신스 베이스 — 질주하는 8분음표 */
      const c = ctx, m = master(); if (!c || !m) return;
      try {
        const o = c.createOscillator(), flt = c.createBiquadFilter(), g = c.createGain();
        o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t);
        flt.type = 'lowpass'; flt.Q.value = 3.2; flt.frequency.setValueAtTime(1100, t); flt.frequency.exponentialRampToValueAtTime(220, t + dur);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5 * v, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(flt); flt.connect(g); g.connect(m); o.start(t); o.stop(t + dur + 0.03);
      } catch (e) {}
    }
    function lead(t, f, dur, v) {  /* 아케이드 리드 아르페지오 */
      const c = ctx, m = master(); if (!c || !m) return;
      try {
        const o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain();
        o.type = 'square'; o2.type = 'sawtooth'; o.frequency.setValueAtTime(f, t); o2.frequency.setValueAtTime(f * 1.006, t);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.13 * v, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g); o2.connect(g); g.connect(m); o.start(t); o.stop(t + dur + 0.03); o2.start(t); o2.stop(t + dur + 0.03);
      } catch (e) {}
    }
    /* ── 테마별 패턴 (32개 8분음표 = 4마디) ── */
    /* 동물 달리기: 다장조 통통 튀는 행진 — 실로폰 멜로디 + 브라스 반주 + 마칭 스네어 */
    const AMEL = [[0,523.25,.9],[1,659.25,.8],[2,783.99,.95],[3,659.25,.75],[4,880,.9],[6,783.99,.8],[7,659.25,.8],
      [8,587.33,.9],[9,659.25,.8],[10,783.99,.9],[11,880,.85],[12,1046.5,1],[14,880,.8],
      [16,783.99,.9],[17,880,.8],[18,1046.5,1],[19,880,.8],[20,783.99,.9],[21,659.25,.8],[22,587.33,.85],[23,523.25,.8],
      [24,659.25,.9],[25,783.99,.85],[26,880,.9],[27,1046.5,.95],[28,880,.9],[29,1046.5,.95],[30,1174.66,1],[31,1046.5,.85]];
    const ABRASS = [[0,261.63,.16,.55],[4,329.63,.14,.5],[8,293.66,.16,.55],[12,392.0,.16,.5],[16,261.63,.16,.55],[20,329.63,.14,.5],[24,293.66,.16,.55],[28,392.0,.16,.55]];
    const ABASS = [[0,130.81],[2,130.81],[4,164.81],[6,130.81],[8,146.83],[10,146.83],[12,164.81],[14,146.83],
      [16,130.81],[18,130.81],[20,164.81],[22,130.81],[24,146.83],[26,146.83],[28,196.0],[30,164.81]];
    /* 레이싱: 라단조 질주 — 8분음표 신스 베이스 펄스 + 긴장 리드 아르페지오 + 4박 킥·하이햇 */
    const RBASS = [[0,110],[1,110],[2,110],[3,164.81],[4,110],[5,110],[6,130.81],[7,110],
      [8,98],[9,98],[10,98],[11,146.83],[12,98],[13,98],[14,123.47],[15,98],
      [16,87.31],[17,87.31],[18,87.31],[19,130.81],[20,87.31],[21,87.31],[22,103.83],[23,87.31],
      [24,82.41],[25,82.41],[26,82.41],[27,123.47],[28,82.41],[29,82.41],[30,103.83],[31,123.47]];
    const RLEAD = [[0,440,.14],[1,523.25,.12],[2,659.25,.13],[3,880,.14],[4,659.25,.1],[5,523.25,.1],[6,440,.12],[7,523.25,.11],
      [8,392,.14],[9,493.88,.12],[10,587.33,.13],[11,783.99,.14],[12,587.33,.1],[13,493.88,.1],[14,392,.12],[15,493.88,.11],
      [16,349.23,.14],[17,440,.12],[18,523.25,.13],[19,698.46,.14],[20,523.25,.1],[21,440,.1],[22,349.23,.12],[23,440,.11],
      [24,329.63,.14],[25,415.3,.12],[26,493.88,.13],[27,659.25,.14],[28,739.99,.14],[29,880,.14],[30,987.77,.15],[31,1318.5,.16]];

    function scheduleStep(i, t) {
      const s = ((i % 32) + 32) % 32, inBar = s % 8;
      const en = st.energy;
      if (st.theme === 'car') {
        for (let k = 0; k < RBASS.length; k++) if (RBASS[k][0] === s) synthBass(t, RBASS[k][1], 0.95, 0.2 / en);
        for (let k = 0; k < RLEAD.length; k++) if (RLEAD[k][0] === s) lead(t, RLEAD[k][1], RLEAD[k][2] / en, 0.95 + (en > 1 ? 0.18 : 0));
        if (s % 2 === 0) kick(t, 0.95);                       /* 4박 킥 */
        if (inBar === 2 || inBar === 6) snare(t, 0.85);
        hat(t, s % 2 ? 0.95 : 0.45);                           /* 하이햇 펄스 */
        if (en > 1 && inBar % 2 === 1) hat(t, 0.7);
      } else {
        for (let k = 0; k < AMEL.length; k++) if (AMEL[k][0] === s) xyl(t, AMEL[k][1], AMEL[k][2]);
        for (let k = 0; k < ABRASS.length; k++) if (ABRASS[k][0] === s) brass(t, ABRASS[k][1], ABRASS[k][2] / en, ABRASS[k][3]);
        for (let k = 0; k < ABASS.length; k++) if (ABASS[k][0] === s) synthBass(t, ABASS[k][1], 0.62, 0.22 / en);
        if (inBar === 0 || inBar === 4) kick(t, 0.9);
        if (inBar === 2 || inBar === 6) snare(t, 0.9);         /* 마칭 스네어 */
        if (inBar === 7) snare(t, 0.45);
        if (s % 2 === 1) hat(t, 0.7);
        if (en > 1 && inBar === 6) snare(t, 0.5);
      }
    }
    function tick() {
      const c = ctx; if (!c || !st.wanted || !enabled) return;
      const stepDur = 60 / (BP[st.theme] || 136) / 2 / st.energy;
      let guard = 0;
      while (st.nextT < c.currentTime + 0.14 && guard++ < 24) {
        if (st.nextT < c.currentTime - 0.05) st.nextT = c.currentTime + 0.02;
        scheduleStep(st.step, st.nextT);
        st.step++; st.nextT += stepDur;
      }
    }
    function begin() {
      const c = ac(); if (!c || !enabled || !st.wanted) return;
      master(); if (st.master) { try { st.master.gain.cancelScheduledValues(c.currentTime); st.master.gain.setValueAtTime(VOL, c.currentTime); } catch (e) {} }
      if (st.timer) return;
      st.step = 0; st.nextT = c.currentTime + 0.08;
      st.timer = setInterval(tick, 28);
      tick();
    }
    return {
      start(theme) {
        st.theme = theme === 'car' ? 'car' : 'animal';
        st.wanted = true; st.energy = 1;
        BGM.stop();
        begin();
      },
      stop() {
        st.wanted = false;
        if (st.timer) { clearInterval(st.timer); st.timer = 0; }
        const c = ctx; if (c && st.master) { try { st.master.gain.cancelScheduledValues(c.currentTime); st.master.gain.setValueAtTime(0.0001, c.currentTime + 0.04); } catch (e) {} }
      },
      /* 막판 25% 결승 구간 — 템포·에너지 살짝 업 */
      setEnergy(high) { st.energy = high ? 1.12 : 1; },
      mute() {
        if (st.timer) { clearInterval(st.timer); st.timer = 0; }
        const c = ctx; if (c && st.master) { try { st.master.gain.cancelScheduledValues(c.currentTime); st.master.gain.setValueAtTime(0.0001, c.currentTime); } catch (e) {} }
      },
      unmute() { if (st.wanted) begin(); },
      get playing() { return !!st.timer; },
      get wanted() { return st.wanted; },
      get theme() { return st.theme; },
      get energy() { return st.energy; }
    };
  })();

  const A = {
    get enabled() { return enabled; },
    setEnabled(v) {
      enabled = !!v; CT.store.set('ct_sound_v1', enabled);
      if (enabled) { BGM.unmute(); RACE_BGM.unmute(); A.pop(); } else { BGM.mute(); RACE_BGM.mute(); }
      listeners.forEach((fn) => { try { fn(enabled); } catch (e) {} });
    },
    bgm: BGM,
    raceBgm: RACE_BGM,
    startAnimalBgm() { RACE_BGM.start('animal'); },
    startCarBgm() { RACE_BGM.start('car'); },
    stopRaceBgm() { RACE_BGM.stop(); },
    /* 정글 드롭 — 범퍼 ‘뽕!’ · 블록 ‘톡!’ · 물 ‘풍덩’ · 결승 도착음 */
    bumper() {
      tone({ f: 560, f2: 150, t: 0.16, type: 'sine', v: 0.2 });
      tone({ f: 840, f2: 300, t: 0.08, type: 'triangle', v: 0.1 });
      noise({ t: 0.05, v: 0.1, freq: 900, q: 1.0, type: 'bandpass' });
    },
    blockTock() {
      tone({ f: 900, f2: 420, t: 0.05, type: 'square', v: 0.085 });
      noise({ t: 0.035, v: 0.13, freq: 2100, q: 1.4, type: 'bandpass' });
    },
    softTock() { tone({ f: 620, f2: 380, t: 0.04, type: 'triangle', v: 0.075 }); },
    splash() {
      noise({ t: 0.24, v: 0.2, freq: 850, q: 0.7, type: 'bandpass' });
      tone({ f: 260, f2: 90, t: 0.16, type: 'sine', v: 0.14 });
    },
    dropStart() {
      tone({ f: 392, f2: 784, t: 0.14, type: 'triangle', v: 0.12 });
      noise({ t: 0.12, v: 0.08, freq: 2600, q: 0.6, type: 'highpass' });
    },
    finishDing(rank) {
      const base = rank === 1 ? 880 : 660;
      tone({ f: base, t: 0.1, type: 'triangle', v: 0.13 });
      tone({ f: base * 1.26, t: 0.16, type: 'sine', v: 0.12, delay: 0.07 });
    },
    /* 🔔 NN초 전 예비 알림 — 부드러운 마림바 3음 */
    preWarn() {
      [[784.0, 0], [987.8, 0.11], [1318.5, 0.22]].forEach(([f, d]) => {
        tone({ f, t: 0.24, type: 'sine', v: 0.14, delay: d });
        tone({ f: f * 2, t: 0.12, type: 'triangle', v: 0.035, delay: d });
      });
    },
    /* ⏱️ NN초 전부터 초침 째깍 — 아주 작고 부드러운 째깍 */
    countTick() {
      tone({ f: 1320, t: 0.03, type: 'triangle', v: 0.075 });
      noise({ t: 0.018, v: 0.035, freq: 2800, q: 1.3, type: 'bandpass' });
    },
    onChange(fn) { listeners.push(fn); },
    unlock() { if (enabled) ac(); },
    pop() { tone({ f: 720, f2: 1080, t: 0.09, type: 'triangle', v: 0.12 }); },
    tick() { tone({ f: 980, t: 0.035, type: 'square', v: 0.05 }); },
    wheelTick() {
      // 룰렛 포인터가 조각 경계를 넘을 때 ‘딸깍!’ — 짧고 맑은 나무·금속 소리
      tone({ f: 1180, t: 0.03, type: 'triangle', v: 0.075 });
      tone({ f: 1560, t: 0.016, type: 'square', v: 0.022 });
      noise({ t: 0.022, v: 0.05, freq: 3200, q: 1.4, type: 'bandpass' });
    },
    drum() { noise({ t: 0.16, v: 0.22, freq: 220, q: 1.2 }); tone({ f: 180, f2: 70, t: 0.16, type: 'sine', v: 0.22 }); },
    countBeep() { tone({ f: 520, t: 0.13, type: 'square', v: 0.12 }); },
    goGun() {
      noise({ t: 0.32, v: 0.42, freq: 2100, q: 0.5, type: 'highpass' });
      tone({ f: 880, f2: 1320, t: 0.28, type: 'square', v: 0.15 });
    },
    fanfare() {
      // 🎺 신나는 빵빠레 — 브라스(트럼펫) 팡파레: 빠밤-빠밤-빠아암! + 팀파니·심벌
      if (!enabled) return; const c = ac(); if (!c) return;
      const now = c.currentTime;
      const master = c.createGain(); master.gain.value = 0.85; master.connect(c.destination);
      const brass = (f, start, dur, vol, type) => {
        try {
          const t0 = now + start;
          const o1 = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(), g2 = c.createGain(), flt = c.createBiquadFilter();
          o1.type = type || 'sawtooth'; o2.type = 'square';
          o1.frequency.setValueAtTime(f, t0); o2.frequency.setValueAtTime(f * 1.005, t0);
          flt.type = 'lowpass'; flt.Q.value = 1.1;
          flt.frequency.setValueAtTime(1100, t0);
          flt.frequency.linearRampToValueAtTime(3400, t0 + Math.min(0.07, dur * 0.4));
          flt.frequency.linearRampToValueAtTime(1900, t0 + dur);
          g.gain.setValueAtTime(0.0001, t0);
          g.gain.exponentialRampToValueAtTime(vol, t0 + 0.022);
          g.gain.setValueAtTime(vol, t0 + Math.max(0.03, dur - 0.07));
          g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur + 0.07);
          g2.gain.value = 0.34;
          o1.connect(g2); o2.connect(g2); g2.connect(flt); flt.connect(g); g.connect(master);
          o1.start(t0); o2.start(t0); o1.stop(t0 + dur + 0.12); o2.stop(t0 + dur + 0.12);
        } catch (e) {}
      };
      // 1) 트럼펫 팡파레: 도-미-솔-도' / 솔-도'-미' 빠밤 빠밤
      const seq = [
        [523.25, 0.00, 0.13, 0.20], [659.25, 0.13, 0.13, 0.20], [783.99, 0.26, 0.14, 0.21], [1046.5, 0.40, 0.30, 0.25],
        [783.99, 0.76, 0.11, 0.20], [1046.5, 0.87, 0.11, 0.21], [1318.5, 0.98, 0.18, 0.25]
      ];
      seq.forEach(([f, s, d, v]) => brass(f, s, d, v, 'sawtooth'));
      // 2) 마지막 풀 화음(도-미-솔-도) 길게 + 파-라-도~
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => brass(f, 1.22, 0.86, i === 3 ? 0.22 : 0.15, i % 2 ? 'sawtooth' : 'triangle'));
      [698.46, 880, 1174.66].forEach((f) => brass(f, 1.22, 0.86, 0.10, 'triangle'));
      // 3) 팀파니 쿵 + 색종이 팡 심벌
      tone({ f: 130.81, t: 0.26, type: 'triangle', v: 0.24, delay: 0 });
      tone({ f: 130.81, t: 0.3, type: 'triangle', v: 0.24, delay: 0.4 });
      tone({ f: 196, t: 0.32, type: 'triangle', v: 0.18, delay: 0.98 });
      tone({ f: 130.81, t: 0.5, type: 'triangle', v: 0.26, delay: 1.22 });
      noise({ t: 0.32, v: 0.18, freq: 5000, q: 0.6, type: 'highpass', delay: 1.22 });
      noise({ t: 0.16, v: 0.14, freq: 3200, q: 0.5, type: 'highpass', delay: 1.5 });
    },
    overtake() {
      // 짧은 ‘휙!’ — 역전 순간 (소리 ON일 때만, 너무 크지 않게)
      if (!enabled) return; const c = ac(); if (!c) return;
      try {
        const t0 = c.currentTime, len = Math.floor(c.sampleRate * 0.16);
        const buf = c.createBuffer(1, len, c.sampleRate); const d = buf.getChannelData(0);
        for (let i = 0; i < len; i++) { const k = i / len; d[i] = (Math.random() * 2 - 1) * Math.pow(1 - k, 1.7) * (1 - Math.pow(1 - k, 7)); }
        const src = c.createBufferSource(); src.buffer = buf;
        const flt = c.createBiquadFilter(); flt.type = 'bandpass'; flt.Q.value = 1.1;
        flt.frequency.setValueAtTime(650, t0); flt.frequency.exponentialRampToValueAtTime(2800, t0 + 0.11);
        const g = c.createGain(); g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(0.085, t0 + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.16);
        src.connect(flt); flt.connect(g); g.connect(c.destination); src.start(t0);
        tone({ f: 620, f2: 1240, t: 0.1, type: 'triangle', v: 0.05 });
      } catch (e) {}
    },
    wheelResolve() {
      tone({ f: 740, f2: 1110, t: 0.14, type: 'triangle', v: 0.16 });
      tone({ f: 1110, t: 0.22, type: 'sine', v: 0.14, delay: 0.12 });
    },
    timerDone() {
      [[659.25, 0], [783.99, 0.16], [1046.5, 0.32], [1046.5, 0.58]].forEach(([f, d]) =>
        tone({ f, t: 0.32, type: 'sine', v: 0.2, delay: d }));
      tone({ f: 1318.5, t: 0.5, type: 'sine', v: 0.1, delay: 0.58 });
    },
    pomoBreak() {
      [[523.25, 0], [659.25, 0.14], [523.25, 0.28]].forEach(([f, d]) => tone({ f, t: 0.3, type: 'sine', v: 0.17, delay: d }));
    },
    cleanCalm() {
      [[392, 0], [523.25, 0.22], [659.25, 0.44], [783.99, 0.66]].forEach(([f, d]) =>
        tone({ f, t: 0.65, type: 'sine', v: 0.16, delay: d }));
    },
    cleanStage() {
      [[523.25, 0], [659.25, 0.18]].forEach(([f, d]) => tone({ f, t: 0.4, type: 'sine', v: 0.16, delay: d }));
    }
  };
  CT.audio = A;
  CT.syncSoundButtons = function () {
    const txt = enabled ? '🔊 소리 ON' : '🔇 소리 OFF';
    ['#tmSound', '#pkSound', '#drSound'].forEach((s) => { const b = CT.$(s); if (b) { b.textContent = txt; b.classList.toggle('on', enabled); } });
    const sw = CT.$('#setSound'); if (sw) sw.checked = enabled;
  };
})();
