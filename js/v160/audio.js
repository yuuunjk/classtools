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
    /* v1.5.0 — 더 긴박하고 리드미컬한 정글 타악 BGM (외부 음원 0 · Web Audio 합성)
       · 16분음표 그리드(4마디 × 16 = 64스텝) · 기본 128 BPM
       · 빠른 봉고·콩가 엇박 패턴 + 클라베/우드블록 + 16분 셰이커 + 통통 튀는 베이스 펄스
       · 마림바 스타카토 리프(짧은 감쇠) + 폭포 진입(tension) 시 템포·층이 한 단계 더 쫄깃해진다
       · 컴프레서로 감싸 출력이 넘치지 않게(클리핑 0) */
    const BASE_BPM = 128;
    const VOL = 0.17;
    const st = { wanted: false, timer: 0, nextT: 0, step: 0, tempo: 1, tension: false, master: null, comp: null };
    /* v1.6.0 r4 — 정글 드롭 BGM 은 사용자가 준 mp3(assets/audio/jungle-bgm.mp3 · 30초 루프)를 먼저 쓰고,
       파일을 못 읽는 기기에서만 아래 Web Audio 합성 BGM(외부 음원 0)으로 폴백한다.
       배속(1x·1.5x·2x)·슬로모션(0.55)·폭포 텐션(×1.07)은 재생 속도(playbackRate)로, 소리 ON/OFF·초기화·탭 이동은 즉시 정지로 연동한다. */
    const MP_SRC = 'assets/audio/jungle-bgm.mp3';
    const mp = { el: null, failed: false };
    function mpEl() {
      if (mp.el) return mp.el;
      try {
        const a = new Audio();
        a.preload = 'auto'; a.loop = true; a.volume = 0.62;
        try { a.setAttribute('playsinline', ''); } catch (e) {}
        a.addEventListener('error', () => {
          mp.failed = true;
          try { a.pause(); } catch (e) {}
          if (st.wanted && enabled) begin();      /* mp3 를 못 읽으면 합성 BGM 으로 폴백 */
        });
        a.src = MP_SRC;
        mp.el = a;
      } catch (e) { mp.el = null; mp.failed = true; }
      return mp.el;
    }
    function mpRate() { return Math.max(0.25, Math.min(2, st.tempo * (st.tension ? 1.07 : 1))); }
    function mpApply() {
      const a = mp.el; if (!a) return;
      try { a.preservesPitch = true; a.mozPreservesPitch = true; a.webkitPreservesPitch = true; } catch (e) {}
      try { a.playbackRate = mpRate(); } catch (e) {}
    }
    function mpHalt(reset) {
      const a = mp.el; if (!a) return;
      try { a.pause(); if (reset) a.currentTime = 0; } catch (e) {}
    }
    function mpPlay(fromStart) {
      if (mp.failed || !enabled || !st.wanted) return false;
      const a = mpEl(); if (!a) return false;
      try { if (fromStart) a.currentTime = 0; } catch (e) {}
      mpApply();
      try {
        const p = a.play();
        if (p && typeof p.then === 'function') p.catch(() => {
          /* 실제로 파일을 못 읽은 경우에만 합성 BGM 폴백 (자동재생 차단은 폴백하지 않음) */
          if (st.wanted && enabled && (a.error || a.networkState === 3)) { mp.failed = true; begin(); }
        });
      } catch (e) {}
      return true;
    }
    function stopSynth() {
      if (st.timer) { clearInterval(st.timer); st.timer = 0; }
      const c = ctx; if (c && st.master) { try { st.master.gain.cancelScheduledValues(c.currentTime); st.master.gain.setValueAtTime(0.0001, c.currentTime + 0.04); } catch (e) {} }
    }
    const F = {
      A2: 110.0, C3: 130.81, D3: 146.83, E3: 164.81, G3: 196.0, A3: 220.0,
      C4: 261.63, D4: 293.66, E4: 329.63, G4: 392.0, A4: 440.0,
      C5: 523.25, D5: 587.33, E5: 659.25, G5: 783.99, A5: 880.0, C6: 1046.5, D6: 1174.66, E6: 1318.5
    };
    /* 봉고/콩가 16분 패턴 — 'L' 낮은 통, 'M' 가운데 콩가, 'H' 높은 슬랩, 'c' 클라베(우드), '.' 쉼 */
    const PERC = [
      'L..H..M.L.H..M..',
      'L.MH..L.M.H.c.H.',
      'L..H.ML.H..M..H.',
      'L.MH.L..H.ML.HMH'
    ];
    /* 베이스 펄스 (스텝, 주파수, 세기) — 8분음표 질주에 싱커페이션 */
    const BASS = [
      [0, F.A2, 1], [2, F.A2, .7], [3, F.A2, .85], [5, F.C3, .75], [6, F.A2, .9], [8, F.A2, .9], [10, F.G3, .65], [11, F.A2, .8], [13, F.E3, .7], [14, F.A2, .85],
      [16, F.A2, 1], [18, F.A2, .7], [19, F.C3, .8], [21, F.D3, .8], [22, F.A2, .9], [24, F.A2, .9], [26, F.E3, .7], [27, F.D3, .75], [29, F.C3, .8], [30, F.A2, .8],
      [32, F.C3, 1], [34, F.C3, .7], [35, F.C3, .85], [37, F.E3, .75], [38, F.C3, .9], [40, F.C3, .9], [42, F.G3, .65], [43, F.C3, .8], [45, F.E3, .7], [46, F.C3, .85],
      [48, F.G3, 1], [50, F.G3, .7], [51, F.G3, .85], [53, F.A3, .75], [54, F.G3, .9], [56, F.G3, .9], [58, F.D3, .75], [59, F.E3, .8], [61, F.D3, .8], [62, F.G3, .95], [63, F.E3, .8]
    ];
    /* 마림바 스타카토 리프 (스텝, 주파수, 세기) — 짧고 또렷하게 통통 튀는 4마디 */
    const MARIMBA = [
      [0, F.A5, 1], [1, F.G5, .7], [2, F.A5, .85], [3, F.C6, .9], [6, F.A5, .8], [7, F.G5, .75],
      [8, F.E5, .9], [9, F.G5, .8], [10, F.A5, .95], [12, F.C6, .9], [13, F.D6, .85], [14, F.C6, .8],
      [16, F.A5, 1], [17, F.G5, .7], [18, F.E5, .85], [19, F.G5, .85], [22, F.A5, .9], [23, F.C6, .85],
      [24, F.D6, .95], [25, F.C6, .8], [26, F.A5, .9], [28, F.G5, .85], [29, F.E5, .8], [30, F.G5, .85],
      [32, F.C6, 1], [33, F.A5, .75], [34, F.G5, .85], [35, F.E5, .85], [38, F.G5, .9], [39, F.A5, .85],
      [40, F.C6, .95], [41, F.D6, .85], [42, F.C6, .9], [44, F.A5, .9], [45, F.G5, .8], [46, F.E5, .85],
      [48, F.G5, 1], [49, F.A5, .8], [50, F.C6, .9], [51, F.D6, .9], [54, F.E6, 1], [55, F.D6, .85],
      [56, F.C6, .95], [57, F.A5, .85], [58, F.G5, .9], [60, F.A5, .95], [61, F.C6, .95], [62, F.A5, .9], [63, F.G5, .85]
    ];
    /* 텐션(폭포 구간) 전용 하이 봉고 16분 고스트 + 낮은 톰 롤 */
    const TENS_HI = [2, 4, 6, 7, 10, 12, 14, 15];

    function ctxNow() { return ctx ? ctx.currentTime : 0; }
    function master() {
      const c = ac(); if (!c) return null;
      if (!st.master || st.master.context !== c) {
        st.master = c.createGain(); st.master.gain.value = VOL;
        try {
          st.comp = c.createDynamicsCompressor();
          st.comp.threshold.value = -15; st.comp.knee.value = 16; st.comp.ratio.value = 4.5;
          st.comp.attack.value = 0.004; st.comp.release.value = 0.16;
          st.master.connect(st.comp); st.comp.connect(c.destination);
        } catch (e) { st.master.connect(c.destination); }
      }
      return st.master;
    }
    function out() { return master(); }

    function marimba(t, f, v, long) {
      const c = ctx, m = out(); if (!c || !m) return;
      try {
        const o1 = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(), g2 = c.createGain();
        o1.type = 'sine'; o1.frequency.setValueAtTime(f, t);
        o2.type = 'triangle'; o2.frequency.setValueAtTime(f * 2, t);
        g2.gain.value = 0.3; o2.connect(g2); g2.connect(g); o1.connect(g); g.connect(m);
        const dur = long ? 0.34 : 0.17;                    /* 스타카토 — 짧고 또렷하게 */
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.5 * v, t + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o1.start(t); o2.start(t); o1.stop(t + dur + 0.04); o2.stop(t + dur + 0.04);
      } catch (e) {}
    }
    function bass(t, f, v) {
      const c = ctx, m = out(); if (!c || !m) return;
      try {
        const o = c.createOscillator(), g = c.createGain(), flt = c.createBiquadFilter();
        o.type = 'triangle'; o.frequency.setValueAtTime(f, t);
        flt.type = 'lowpass'; flt.frequency.setValueAtTime(520, t); flt.frequency.exponentialRampToValueAtTime(180, t + 0.16);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.58 * (v || 1), t + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.17);
        o.connect(flt); flt.connect(g); g.connect(m); o.start(t); o.stop(t + 0.2);
      } catch (e) {}
    }
    function bongoLow(t, v) {
      const c = ctx, m = out(); if (!c || !m) return;
      try {
        const o = c.createOscillator(), g = c.createGain();
        o.type = 'sine'; o.frequency.setValueAtTime(190, t); o.frequency.exponentialRampToValueAtTime(102, t + 0.095);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.78 * v, t + 0.005);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.145);
        o.connect(g); g.connect(m); o.start(t); o.stop(t + 0.17);
      } catch (e) {}
    }
    function congaMid(t, v) {
      const c = ctx, m = out(); if (!c || !m) return;
      try {
        const o = c.createOscillator(), g = c.createGain();
        o.type = 'sine'; o.frequency.setValueAtTime(300, t); o.frequency.exponentialRampToValueAtTime(190, t + 0.05);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5 * v, t + 0.003);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.085);
        o.connect(g); g.connect(m); o.start(t); o.stop(t + 0.1);
      } catch (e) {}
    }
    function bongoHigh(t, v) {
      const c = ctx, m = out(); if (!c || !m) return;
      try {
        const o = c.createOscillator(), g = c.createGain();
        o.type = 'sine'; o.frequency.setValueAtTime(420, t); o.frequency.exponentialRampToValueAtTime(270, t + 0.045);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.44 * v, t + 0.003);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.075);
        o.connect(g); g.connect(m); o.start(t); o.stop(t + 0.09);
        const len = Math.floor(c.sampleRate * 0.04), buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.2);
        const src = c.createBufferSource(); src.buffer = buf;
        const flt = c.createBiquadFilter(); flt.type = 'bandpass'; flt.frequency.value = 1850; flt.Q.value = 1.1;
        const ng = c.createGain(); ng.gain.value = 0.26 * v;
        src.connect(flt); flt.connect(ng); ng.connect(m); src.start(t);
      } catch (e) {}
    }
    function shaker(t, v) {
      const c = ctx, m = out(); if (!c || !m) return;
      try {
        const len = Math.floor(c.sampleRate * 0.03), buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.9);
        const src = c.createBufferSource(); src.buffer = buf;
        const flt = c.createBiquadFilter(); flt.type = 'highpass'; flt.frequency.value = 6400;
        const ng = c.createGain(); ng.gain.value = 0.085 * v;
        src.connect(flt); flt.connect(ng); ng.connect(m); src.start(t);
      } catch (e) {}
    }
    function clabe(t, v) {
      const c = ctx, m = out(); if (!c || !m) return;
      try {
        const o = c.createOscillator(), g = c.createGain();
        o.type = 'square'; o.frequency.setValueAtTime(1480, t);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.15 * v, t + 0.002);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.035);
        o.connect(g); g.connect(m); o.start(t); o.stop(t + 0.045);
        const o2 = c.createOscillator(), g2 = c.createGain();
        o2.type = 'sine'; o2.frequency.setValueAtTime(2200, t);
        g2.gain.setValueAtTime(0.0001, t); g2.gain.exponentialRampToValueAtTime(0.1 * v, t + 0.0015);
        g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.02);
        o2.connect(g2); g2.connect(m); o2.start(t); o2.stop(t + 0.03);
      } catch (e) {}
    }
    function tom(t, v, f0) {
      const c = ctx, m = out(); if (!c || !m) return;
      try {
        const o = c.createOscillator(), g = c.createGain();
        o.type = 'sine'; o.frequency.setValueAtTime(f0 || 110, t); o.frequency.exponentialRampToValueAtTime((f0 || 110) * 0.62, t + 0.11);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5 * v, t + 0.005);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
        o.connect(g); g.connect(m); o.start(t); o.stop(t + 0.18);
      } catch (e) {}
    }

    function scheduleStep(i, t) {
      const s = ((i % 64) + 64) % 64;
      const bar = Math.floor(s / 16), inBar = s % 16;
      const ten = st.tension;
      /* 마림바 스타카토 리프 */
      for (let k = 0; k < MARIMBA.length; k++) {
        const m = MARIMBA[k];
        if (m[0] === s) {
          marimba(t, m[1], m[2], false);
          if (ten) marimba(t, m[1] * 1.5, m[2] * 0.42, false);   /* 텐션: 5도 위 반짝임 */
        }
      }
      /* 베이스 펄스 */
      for (let k = 0; k < BASS.length; k++) {
        const b = BASS[k];
        if (b[0] === s) bass(t, b[1], b[2] * (ten ? 1.1 : 1));
      }
      /* 봉고/콩가/클라베 16분 그리드 */
      const pat = PERC[bar][inBar];
      if (pat === 'L') bongoLow(t, 0.95);
      else if (pat === 'M') congaMid(t, 0.95);
      else if (pat === 'H') bongoHigh(t, 0.9);
      else if (pat === 'c') clabe(t, 1);
      /* 셰이커 — 16분마다, 엇박 강세 */
      shaker(t, inBar % 4 === 2 ? 0.95 : inBar % 2 === 1 ? 0.6 : 0.32);
      /* 낮은 톰 — 마디 첫 박과 4박 뒤(긴박한 심장박동) */
      if (inBar === 0 || inBar === 8) tom(t, ten ? 0.9 : 0.62, 108);
      if (ten) {
        /* 폭포 진입 — 하이 봉고 16분 고스트 + 톰 롤로 텐션 상승 */
        if (TENS_HI.indexOf(inBar) >= 0) bongoHigh(t, 0.5);
        if (inBar % 4 === 3) tom(t, 0.55, 150);
      }
    }
    function stepDur() {
      const bpm = BASE_BPM * (st.tension ? 1.07 : 1);
      return 60 / bpm / 4 / st.tempo;
    }
    function tick() {
      const c = ctx; if (!c || !st.wanted || !enabled) return;
      const dur = stepDur();
      let guard = 0;
      while (st.nextT < c.currentTime + 0.12 && guard++ < 32) {
        if (st.nextT < c.currentTime - 0.05) st.nextT = c.currentTime + 0.02;
        scheduleStep(st.step, st.nextT);
        st.step++; st.nextT += dur;
      }
    }
    function begin() {
      const c = ac(); if (!c || !enabled || !st.wanted) return;
      master(); if (st.master) { try { st.master.gain.cancelScheduledValues(c.currentTime); st.master.gain.setValueAtTime(VOL, c.currentTime); } catch (e) {} }
      if (st.timer) return;
      st.step = 0; st.nextT = c.currentTime + 0.06;
      st.timer = setInterval(tick, 24);
      tick();
    }
    return {
      start(tempo) {
        try { RACE_BGM.stop(); } catch (e) {}
        st.wanted = true; st.tension = false; if (tempo) st.tempo = tempo;
        /* mp3 우선 — 로드 실패(mp.failed)일 때만 합성 BGM */
        if (!mp.failed) { mpHalt(true); if (mpPlay(true)) return; }
        begin();
      },
      stop() {
        st.wanted = false; st.tension = false;
        mpHalt(true);
        stopSynth();
      },
      setTempo(t) { st.tempo = Math.max(0.5, Math.min(2, t || 1)); mpApply(); },
      setTension(on) { st.tension = !!on; mpApply(); },
      mute() {
        mpHalt(false);
        if (st.timer) { clearInterval(st.timer); st.timer = 0; }
        const c = ctx; if (c && st.master) { try { st.master.gain.cancelScheduledValues(c.currentTime); st.master.gain.setValueAtTime(0.0001, c.currentTime); } catch (e) {} }
      },
      unmute() { if (!st.wanted) return; if (!mp.failed) { if (mpPlay(false)) return; } begin(); },
      get playing() { const a = mp.el; if (a && !a.paused) return true; return !!st.timer; },
      get wanted() { return st.wanted; },
      get tension() { return st.tension; },
      get mode() { const a = mp.el; if (!mp.failed && a && !a.paused) return 'mp3'; return st.timer ? 'synth' : 'off'; }
    };
  })();


  /* ═════════ 🏃🏁 달리기·레이싱 전용 BGM — 사용자가 준 mp3 두 곡(v1.6.0 r2) ═════════
     · animal : 상큼 발랄 ‘동물 달리기’ 배경음악 (assets/audio/animal-race.mp3 · 30초 루프)
     · car    : 손에 땀 쥐는 ‘자동차 레이싱’ 배경음악 (assets/audio/car-race.mp3 · 30초 루프)
     소리 ON/OFF 토글 · 초기화 · 탭 이동 · 경기 종료(빵빠레 직전)에 즉시 정지하고, 다시 시작하면 처음부터 루프 재생한다.
     막판 25% 결승 구간에서는 setEnergy(true) → 재생 속도를 살짝 올려(1.12x) 박진감을 더한다. */
  const RACE_BGM = (function () {
    const TRACKS = {
      animal: { src: 'assets/audio/animal-race.mp3', vol: 1.0 },
      car: { src: 'assets/audio/car-race.mp3', vol: 0.78 }
    };
    const st = { wanted: false, theme: 'animal', energy: 1 };
    const els = { animal: null, car: null };
    function get(theme) {
      const k = theme === 'car' ? 'car' : 'animal';
      let a = els[k];
      if (!a) {
        try {
          a = new Audio();
          a.src = TRACKS[k].src;
          a.loop = true; a.preload = 'auto'; a.volume = TRACKS[k].vol;
          try { a.setAttribute('playsinline', ''); } catch (e) {}
          els[k] = a;
        } catch (e) { return null; }
      }
      return a;
    }
    function halt(a) {
      if (!a) return;
      try { a.pause(); a.currentTime = 0; } catch (e) {}
    }
    function haltAll(except) {
      Object.keys(els).forEach((k) => { const a = els[k]; if (a && a !== except) halt(a); });
    }
    function play(a) {
      if (!a || !enabled) return;
      try {
        const p = a.play();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      } catch (e) {}
    }
    function applyRate(a) {
      if (!a) return;
      try { a.preservesPitch = true; a.mozPreservesPitch = true; a.webkitPreservesPitch = true; } catch (e) {}
      try { a.playbackRate = Math.max(0.75, Math.min(1.5, st.energy)); } catch (e) {}
    }
    return {
      start(theme) {
        st.theme = theme === 'car' ? 'car' : 'animal';
        st.energy = 1;
        try { BGM.stop(); } catch (e) {}      // 정글 드롭 합성 BGM 과 겹치지 않게
        st.wanted = true;
        if (!enabled) return;
        const a = get(st.theme); if (!a) return;
        haltAll(a);
        try { a.volume = TRACKS[st.theme].vol; } catch (e) {}
        applyRate(a);
        try { a.currentTime = 0; } catch (e) {}
        play(a);
      },
      stop() {
        st.wanted = false;
        haltAll(null);
      },
      /* 소리 OFF — 멈추되 ‘틀어 둔 상태’는 기억해 두었다가 unmute 에서 처음부터 다시 재생 */
      mute() { haltAll(null); },
      unmute() {
        if (!st.wanted || !enabled) return;
        const a = get(st.theme); if (!a) return;
        try { a.currentTime = 0; } catch (e) {}
        applyRate(a); play(a);
      },
      /* 막판 25% 결승 구간 — 재생 속도(템포)를 살짝 올려 박진감 업 */
      setEnergy(high) {
        st.energy = high ? 1.12 : 1;
        const a = els[st.theme];
        if (a && !a.paused) applyRate(a);
        else if (a) applyRate(a);
      },
      /* 미리 받아 두기 — 처음 ▶ 를 누를 때 로딩 지연이 없도록 */
      preload() { get('animal'); get('car'); },
      get playing() { const a = els[st.theme]; return !!(a && !a.paused); },
      get wanted() { return st.wanted; },
      get theme() { return st.theme; },
      get energy() { return st.energy; }
    };
  })();

  /* ═════════ 🏎️ 엔진음 — 레이싱 ‘3, 2, 1 → 출발!’ 과 통째로 맞춘 mp3 (v1.6.0 r4) ═════════
     assets/audio/race-engine-start.mp3 (4.0초 · 44.1kHz 스테레오 · 272kbps) — 녹음 안에 카운트가 들어 있다:
       · 0.10~0.39초 부릉 → 0.81~1.16초 부릉 → 1.60~2.00초 부릉  (시동/대기 세 번 · 간격 약 0.77초)
       · 2.37~3.25초 큰 가속(피크 3.1초) → 3.3~3.95초 공회전 여운
     그래서 picker.js 가 카운트다운 ‘3’ 이 뜰 때(카운트 시작과 동시에) 이 파일을 틀고 0.77초×3 뒤 ‘출발!’ 을 띄워
     큰 가속 피크가 ‘출발!’ 과 정확히 겹치게 한다. (아래 레이싱 시작 시퀀스 참고)
     · 소리 ON/OFF 연동 · 탭·분류 이동/초기화/소리 끄기 시 즉시 정지(ENGINE.stop)
     · 파일을 못 읽는 기기에서만 기존 Web Audio 합성 ‘부릉~’(약 0.86초)으로 폴백한다. */
  const ENGINE = (function () {
    const SRC = 'assets/audio/race-engine-start.mp3';
    const DUR_MS = 4000, FALLBACK_MS = 860;
    const st = { el: null, failed: false, token: 0 };
    function getEl() {
      if (st.el) return st.el;
      try {
        const a = new Audio();
        a.preload = 'auto'; a.volume = 1;
        try { a.setAttribute('playsinline', ''); } catch (e) {}
        a.addEventListener('error', () => { st.failed = true; });
        a.src = SRC;
        st.el = a;
      } catch (e) { st.el = null; st.failed = true; }
      return st.el;
    }
    function stop() {
      st.token++;
      if (!st.el) return;
      try { st.el.pause(); st.el.currentTime = 0; } catch (e) {}
    }
    function play() {
      if (!enabled) return 0;
      if (st.failed) { try { engineSynth(); } catch (e) {} return FALLBACK_MS; }
      const a = getEl();
      if (!a) { try { engineSynth(); } catch (e) {} return FALLBACK_MS; }
      stop();                                   /* 이전 재생이 겹치지 않게 멈추고 */
      const my = ++st.token;
      try { a.currentTime = 0; a.volume = 1; } catch (e) {}
      try {
        const p = a.play();
        if (p && typeof p.then === 'function') {
          p.catch(() => {
            if (st.token !== my) return;
            /* 자동재생 차단은 폴백하지 않는다 — 실제로 파일을 못 읽었을 때만 합성음으로 */
            if (st.failed || a.error || a.networkState === 3) { st.failed = true; try { engineSynth(); } catch (e) {} }
          });
        }
      } catch (e) { st.failed = true; try { engineSynth(); } catch (e2) {} return FALLBACK_MS; }
      return DUR_MS;
    }
    return { play, stop, get el() { return st.el; }, get failed() { return st.failed; } };
  })();
  /* 기존 Web Audio 합성 엔진음 — mp3 로드 실패 기기에서만 쓰는 폴백 */
  function engineSynth() {
    if (!enabled) return; const c = ac(); if (!c) return;
    try {
      const t0 = c.currentTime + 0.02;
      const comp = c.createDynamicsCompressor();
      comp.threshold.value = -14; comp.knee.value = 16; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.16;
      const bus = c.createGain(); bus.gain.value = 0.9;
      bus.connect(comp); comp.connect(c.destination);
      /* 배기음 몸통 — 톱니 3겹(기본 + 옥타브 위 + 한 옥타브 아래) */
      [[1, 0.5], [2.01, 0.2], [0.5, 0.26]].forEach(([mult, vol]) => {
        const o = c.createOscillator(), flt = c.createBiquadFilter(), g = c.createGain();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(58 * mult, t0);
        o.frequency.exponentialRampToValueAtTime(148 * mult, t0 + 0.26);   // 부릉-
        o.frequency.exponentialRampToValueAtTime(112 * mult, t0 + 0.44);
        o.frequency.exponentialRampToValueAtTime(212 * mult, t0 + 0.64);   // -릉!
        o.frequency.exponentialRampToValueAtTime(96 * mult, t0 + 0.86);
        flt.type = 'lowpass'; flt.Q.value = 2.4;
        flt.frequency.setValueAtTime(340, t0);
        flt.frequency.exponentialRampToValueAtTime(1500, t0 + 0.26);
        flt.frequency.exponentialRampToValueAtTime(720, t0 + 0.44);
        flt.frequency.exponentialRampToValueAtTime(2300, t0 + 0.64);
        flt.frequency.exponentialRampToValueAtTime(560, t0 + 0.9);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(vol, t0 + 0.05);
        g.gain.setValueAtTime(vol, t0 + 0.68);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.92);
        o.connect(flt); flt.connect(g); g.connect(bus);
        o.start(t0); o.stop(t0 + 0.96);
      });
      /* 배기 노이즈 — 회전이 오를 때 ‘그르릉’ */
      const len = Math.floor(c.sampleRate * 0.86);
      const buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) { const k = i / len; d[i] = (Math.random() * 2 - 1) * Math.pow(1 - k, 1.2) * Math.min(1, k * 7); }
      const src = c.createBufferSource(); src.buffer = buf;
      const nf = c.createBiquadFilter(); nf.type = 'bandpass'; nf.Q.value = 0.9;
      nf.frequency.setValueAtTime(850, t0); nf.frequency.exponentialRampToValueAtTime(2400, t0 + 0.5); nf.frequency.exponentialRampToValueAtTime(1100, t0 + 0.86);
      const ng = c.createGain();
      ng.gain.setValueAtTime(0.0001, t0); ng.gain.exponentialRampToValueAtTime(0.13, t0 + 0.09); ng.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.88);
      src.connect(nf); nf.connect(ng); ng.connect(bus);
      src.start(t0);
    } catch (e) {}
  }
  /* 레이싱 출발 엔진음 — mp3(race-engine-start.mp3) 우선, 실패 시 합성 폴백. 돌려주는 값 = 출발 대기(ms) */
  function engineRev() { return ENGINE.play(); }
  function stopEngine() { ENGINE.stop(); }

  /* 🎺 기존 Web Audio 합성 빵빠레 — mp3 로드 실패 기기에서만 쓰는 폴백 */
  function fanfareSynth() {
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
  }

  /* ═════════ 🎺 결과 발표 빵빠레 — 사용자가 준 mp3(v1.6.0 r4: 더 신나는 새 녹음으로 교체) ═════════
     assets/audio/race-fanfare.mp3 하나로 모든 결과 발표(이름 카드 · 모둠 룰렛 · 정글 드롭 ·
     동물 달리기 · 자동차 레이싱 · 우당탕탕 달리기)를 통일한다.
     소리 ON/OFF 연동 · 이전 재생을 멈추고 처음부터 1회만 재생 · mp3 로드 실패 시에만 Web Audio 폴백. */
  const FANFARE = (function () {
    const SRC = 'assets/audio/race-fanfare.mp3';
    const st = { el: null, failed: false, pending: false, token: 0 };
    function getEl() {
      if (st.el) return st.el;
      try {
        const a = new Audio();
        a.preload = 'auto'; a.volume = 1;
        try { a.setAttribute('playsinline', ''); } catch (e) {}
        a.addEventListener('error', () => {
          st.failed = true;
          if (st.pending) { st.pending = false; try { fanfareSynth(); } catch (e) {} }
        });
        a.src = SRC;
        st.el = a;
      } catch (e) { st.el = null; st.failed = true; }
      return st.el;
    }
    function stop() {
      st.token++; st.pending = false;
      if (st.el) { try { st.el.pause(); st.el.currentTime = 0; } catch (e) {} }
    }
    function play() {
      if (!enabled) return;
      if (st.failed) { fanfareSynth(); return; }
      const a = getEl();
      if (!a) { fanfareSynth(); return; }
      stop();                                   // 이전 빵빠레가 겹치지 않게 멈추고
      const my = ++st.token;
      try { a.currentTime = 0; a.volume = 1; } catch (e) {}   // 처음부터
      st.pending = true;
      try {
        const p = a.play();
        if (p && typeof p.then === 'function') {
          p.then(() => { if (st.token === my) st.pending = false; }, () => {
            if (st.token !== my) return;        // 그 사이 새 재생이 시작됐으면 무시
            /* 자동재생 차단은 폴백하지 않는다 — 실제로 파일을 못 읽었을 때만 합성음으로 */
            if (st.pending && (st.failed || a.error || a.networkState === 3)) { st.pending = false; try { fanfareSynth(); } catch (e) {} }
            else st.pending = false;
          });
        } else st.pending = false;
      } catch (e) { st.pending = false; fanfareSynth(); }
    }
    return { play, stop, get el() { return st.el; }, get failed() { return st.failed; } };
  })();

  const A = {
    get enabled() { return enabled; },
    setEnabled(v) {
      enabled = !!v; CT.store.set('ct_sound_v1', enabled);
      if (enabled) { BGM.unmute(); RACE_BGM.unmute(); A.pop(); } else { BGM.mute(); RACE_BGM.mute(); FANFARE.stop(); ENGINE.stop(); }
      listeners.forEach((fn) => { try { fn(enabled); } catch (e) {} });
    },
    bgm: BGM,
    raceBgm: RACE_BGM,
    startAnimalBgm() { RACE_BGM.start('animal'); },
    startCarBgm() { RACE_BGM.start('car'); },
    stopRaceBgm() { RACE_BGM.stop(); },
    preloadRaceBgm() { RACE_BGM.preload(); },
    engineRev,
    stopEngine,
    /* 탭·메뉴·분류 이동으로 진행 중 경기를 즉시 리셋할 때 — 모든 경기 오디오(BGM·엔진음·빵빠레·정글 BGM) 즉시 정지 */
    stopGameAudio() {
      try { RACE_BGM.stop(); } catch (e) {}
      try { FANFARE.stop(); } catch (e) {}
      try { ENGINE.stop(); } catch (e) {}
      try { BGM.stop(); } catch (e) {}
    },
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
    wheelTick(power) {
      // 룰렛 포인터가 조각 경계를 넘을 때 ‘딸깍!’ — 짧고 맑은 나무·금속 소리
      // v1.6.0 r2: power(0.35~1) — 막판 한 칸씩 넘어갈 때는 조금 더 묵직하고 또렷하게(‘또각!’)
      const k = Math.max(0.35, Math.min(1, power == null ? 0.7 : power));
      const n = (k - 0.35) / 0.65;   // 0 = 빠를 때, 1 = 막판
      tone({ f: 1180 - n * 150, t: 0.03 + n * 0.024, type: 'triangle', v: 0.06 + n * 0.06 });
      tone({ f: 1560 - n * 150, t: 0.016, type: 'square', v: 0.018 + n * 0.018 });
      noise({ t: 0.022 + n * 0.014, v: 0.04 + n * 0.05, freq: 3200 - n * 600, q: 1.5, type: 'bandpass' });
    },
    drum() { noise({ t: 0.16, v: 0.22, freq: 220, q: 1.2 }); tone({ f: 180, f2: 70, t: 0.16, type: 'sine', v: 0.22 }); },
    countBeep() { tone({ f: 520, t: 0.13, type: 'square', v: 0.12 }); },
    goGun() {
      noise({ t: 0.32, v: 0.42, freq: 2100, q: 0.5, type: 'highpass' });
      tone({ f: 880, f2: 1320, t: 0.28, type: 'square', v: 0.15 });
    },
    fanfare() {
      /* 🎺 v1.6.0 r3 — 결과 발표 빵빠레는 mp3(assets/audio/race-fanfare.mp3) 하나로 통일 */
      FANFARE.play();
    },
    stopFanfare() { FANFARE.stop(); },
    get fanfareEl() { return FANFARE.el; },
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
    /* ⏰ v1.5.0 — 소음 있는 교실용 학교 종/차임벨: 맑고 높은 배음의 3연속 알림 (딩-동-댕 ×3 고조)
       컴프레서 + 게인 보강, 소리 OFF면 완전 무음. 모든 카운트다운 타이머가 이 소리를 쓴다. */
    schoolChime(count) {
      if (!enabled) return; const c = ac(); if (!c) return;
      try {
        const now = c.currentTime + 0.03;
        const comp = c.createDynamicsCompressor();
        comp.threshold.value = -14; comp.knee.value = 18; comp.ratio.value = 5;
        comp.attack.value = 0.003; comp.release.value = 0.22;
        const bus = c.createGain(); bus.gain.value = 0.88;
        bus.connect(comp); comp.connect(c.destination);
        const hit = (f, start, dur, vol) => {
          const t0 = now + start;
          /* 배음 비율 — 맑고 높은 차임벨 소리 (기본 + 2·3·4.1배음) */
          const partials = [[1, 1], [2.0, 0.42], [3.01, 0.2], [4.12, 0.09]];
          partials.forEach(([r, pv], i) => {
            const o = c.createOscillator(), g = c.createGain();
            o.type = i === 0 ? 'sine' : i === 1 ? 'triangle' : 'sine';
            o.frequency.setValueAtTime(f * r, t0);
            g.gain.setValueAtTime(0.0001, t0);
            g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol * pv), t0 + 0.006);
            g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur * (i === 0 ? 1 : 0.72));
            o.connect(g); g.connect(bus); o.start(t0); o.stop(t0 + dur + 0.05);
          });
          /* 한 옥타브 아래 몸통 — 교실 뒤까지 울리는 두께 */
          const ob = c.createOscillator(), gb = c.createGain();
          ob.type = 'sine'; ob.frequency.setValueAtTime(f * 0.5, t0);
          gb.gain.setValueAtTime(0.0001, t0); gb.gain.exponentialRampToValueAtTime(vol * 0.32, t0 + 0.008);
          gb.gain.exponentialRampToValueAtTime(0.0001, t0 + dur * 0.85);
          ob.connect(gb); gb.connect(bus); ob.start(t0); ob.stop(t0 + dur + 0.05);
        };
        /* 1차 딩-동-댕 */
        hit(1046.5, 0.00, 0.5, 0.2); hit(1318.5, 0.17, 0.5, 0.2); hit(1568.0, 0.34, 0.62, 0.22);
        if ((count || 3) >= 2) {
          /* 2차 — 한 단계 높게 */
          hit(1318.5, 0.92, 0.5, 0.2); hit(1568.0, 1.09, 0.5, 0.2); hit(2093.0, 1.26, 0.62, 0.22);
        }
        if ((count || 3) >= 3) {
          /* 3차 — 가장 높고 길게, 화음으로 마무리 */
          hit(1568.0, 1.86, 0.9, 0.21); hit(2093.0, 2.02, 0.95, 0.23); hit(2637.0, 2.18, 0.9, 0.16);
        }
      } catch (e) {}
    },
    timerDone() { A.schoolChime(3); },
    pomoBreak() { A.schoolChime(3); },
    cleanCalm() { A.schoolChime(3); },
    cleanStage() { A.schoolChime(2); }
  };
  CT.audio = A;
  CT.syncSoundButtons = function () {
    const txt = enabled ? '🔊 소리 ON' : '🔇 소리 OFF';
    ['#tmSound', '#pkSound', '#drSound'].forEach((s) => { const b = CT.$(s); if (b) { b.textContent = txt; b.classList.toggle('on', enabled); } });
    const sw = CT.$('#setSound'); if (sw) sw.checked = enabled;
  };
})();
