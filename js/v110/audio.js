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

  const A = {
    get enabled() { return enabled; },
    setEnabled(v) {
      enabled = !!v; CT.store.set('ct_sound_v1', enabled);
      if (enabled) A.pop();
      listeners.forEach((fn) => { try { fn(enabled); } catch (e) {} });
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
    ['#tmSound', '#pkSound'].forEach((s) => { const b = CT.$(s); if (b) { b.textContent = txt; b.classList.toggle('on', enabled); } });
    const sw = CT.$('#setSound'); if (sw) sw.checked = enabled;
  };
})();
