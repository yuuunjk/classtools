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
    drum() { noise({ t: 0.16, v: 0.22, freq: 220, q: 1.2 }); tone({ f: 180, f2: 70, t: 0.16, type: 'sine', v: 0.22 }); },
    countBeep() { tone({ f: 520, t: 0.13, type: 'square', v: 0.12 }); },
    goGun() {
      noise({ t: 0.32, v: 0.42, freq: 2100, q: 0.5, type: 'highpass' });
      tone({ f: 880, f2: 1320, t: 0.28, type: 'square', v: 0.15 });
    },
    fanfare() {
      const seq = [[523.25, 0.00], [659.25, 0.11], [783.99, 0.22], [1046.5, 0.33], [1318.5, 0.48]];
      seq.forEach(([f, d]) => tone({ f, t: d > 0.4 ? 0.42 : 0.18, type: 'triangle', v: 0.17, delay: d }));
      tone({ f: 523.25, t: 0.6, type: 'sine', v: 0.08, delay: 0.5 });
      tone({ f: 783.99, t: 0.6, type: 'sine', v: 0.07, delay: 0.5 });
      noise({ t: 0.35, v: 0.16, freq: 5000, q: 0.6, type: 'highpass', delay: 0.5 }); // 색종이 팡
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
