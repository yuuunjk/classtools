/* ═══ 교실 도구 · 🔔 NN초 전 알림 (v1.2.0) ═══
   디지털 타이머 · 파이 타이머 · 청소·1인1역 카운트다운에 공통으로 쓰는 아주 작은 ‘🔔 NN초’ 칩 + 미니 팝오버.
   · NN초가 남는 순간 부드러운 마림바 예비 알림음 1회(playPreWarnSound)
   · ‘NN초 전부터 초침 소리’ 체크 시 NN초 이하 1초까지 매 초 째깍 소리
   · 스톱워치·시계에는 표시하지 않는다. localStorage(ct_prewarn_v1)에 저장. */
(function () {
  const CT = window.CT = window.CT || {};
  const DEF = { sec: 10, beep: true, tick: false };

  function load() {
    const v = CT.store.get('ct_prewarn_v1', null) || {};
    const sec = CT.clamp(Math.round(Number(v.sec)), 0, 60);
    return {
      sec: Number.isFinite(sec) ? sec : DEF.sec,
      beep: v.beep !== false,
      tick: !!v.tick && (Number.isFinite(sec) ? sec : DEF.sec) > 0
    };
  }
  let cfg = load();
  if (!Number.isFinite(Number((CT.store.get('ct_prewarn_v1', null) || {}).sec))) cfg.sec = DEF.sec;
  function save() { CT.store.set('ct_prewarn_v1', { sec: cfg.sec, beep: cfg.beep, tick: cfg.tick }); }

  const mounts = [];
  function refreshAll() { mounts.forEach((m) => m.refresh()); }

  function playPreWarnSound() {
    if (!CT.audio || !CT.audio.enabled) return;
    try { CT.audio.preWarn(); } catch (e) {}
  }

  /* ── 아주 작은 🔔 칩 + 미니 팝오버 ── */
  function mount(host) {
    if (!host) return null;
    host.classList.add('pw-slot');
    host.innerHTML =
      `<button class="pill-btn pw-btn" type="button" aria-haspopup="true" aria-expanded="false" title="종료 전 알림 설정">🔔<b class="pw-btn-txt"></b></button>` +
      `<div class="pw-pop" hidden role="dialog" aria-label="종료 전 알림 설정">` +
        `<div class="pw-pop-t">🔔 종료 전 알림</div>` +
        `<div class="pw-row"><span class="pw-lbl">몇 초 전에</span>` +
          `<button class="pw-step" type="button" data-pw="−5" aria-label="5초 줄이기">−</button>` +
          `<input class="pw-num" type="number" inputmode="numeric" min="0" max="60" step="1" aria-label="몇 초 전">` +
          `<button class="pw-step" type="button" data-pw="+5" aria-label="5초 늘리기">＋</button>` +
          `<span class="pw-unit">초</span></div>` +
        `<label class="pw-chk"><input type="checkbox" data-pw-beep><span>🔔 예비 알림음 (딸깍딸깍 마림바)</span></label>` +
        `<label class="pw-chk"><input type="checkbox" data-pw-tick><span>⏱️ <b data-pw-sec></b>초 전부터 초침 째깍 소리</span></label>` +
        `<div class="pw-hint">0초 = 둘 다 끔 · 소리 ON일 때만 들려요</div>` +
      `</div>`;
    const btn = host.querySelector('.pw-btn');
    const pop = host.querySelector('.pw-pop');
    const num = host.querySelector('.pw-num');
    const beep = host.querySelector('[data-pw-beep]');
    const tick = host.querySelector('[data-pw-tick]');
    const secB = host.querySelector('[data-pw-sec]');
    const bt = host.querySelector('.pw-btn-txt');

    function refresh() {
      bt.textContent = cfg.sec > 0 ? `${cfg.sec}초` : '';
      btn.classList.toggle('on', cfg.sec > 0);
      btn.title = cfg.sec > 0 ? `종료 ${cfg.sec}초 전 알림` : '종료 전 알림 꺼짐';
      if (document.activeElement !== num) num.value = cfg.sec;
      beep.checked = cfg.beep; tick.checked = cfg.tick; secB.textContent = cfg.sec;
      tick.disabled = cfg.sec <= 0; beep.disabled = cfg.sec <= 0;
    }
    function close() { pop.hidden = true; btn.setAttribute('aria-expanded', 'false'); }
    function open() { mounts.forEach((m) => { if (m !== handle) m.close(); }); pop.hidden = false; btn.setAttribute('aria-expanded', 'true'); }
    function setSec(v) {
      cfg.sec = CT.clamp(Math.round(Number(v) || 0), 0, 60);
      if (cfg.sec <= 0) cfg.tick = false;
      save(); refreshAll();
    }
    btn.addEventListener('click', (e) => { e.stopPropagation(); CT.audio.unlock(); CT.audio.tick(); if (pop.hidden) open(); else close(); });
    pop.addEventListener('click', (e) => e.stopPropagation());
    pop.querySelectorAll('[data-pw]').forEach((b) => b.addEventListener('click', () => {
      const d = Number(String(b.dataset.pw).replace('−', '-').replace('+', ''));
      setSec(cfg.sec + d); CT.audio.tick();
    }));
    num.addEventListener('input', () => { const v = String(num.value || '').replace(/\D/g, '').slice(0, 2); if (v !== num.value) num.value = v; setSec(Number(v || 0)); });
    num.addEventListener('change', () => { setSec(Number(num.value || 0)); num.value = cfg.sec; });
    beep.addEventListener('change', () => { cfg.beep = beep.checked; save(); refreshAll(); CT.audio.tick(); });
    tick.addEventListener('change', () => {
      cfg.tick = tick.checked;
      if (cfg.tick && cfg.sec <= 0) cfg.sec = 10;
      save(); refreshAll(); CT.audio.tick();
    });
    const handle = { refresh, close, el: host };
    mounts.push(handle);
    refresh();
    return handle;
  }
  document.addEventListener('click', () => { mounts.forEach((m) => m.close()); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') mounts.forEach((m) => m.close()); });

  /* ── 카운트다운 감시기 — 남은 ms 가 줄어드는 순간을 본다 ── */
  function watcher() {
    let prev = null, key = null;
    return {
      reset() { prev = null; key = null; },
      /* remMs: 남은 밀리초, runKey: 이번 ‘실행’을 구분하는 값(보통 endAt) */
      update(remMs, runKey) {
        const sec = Math.max(0, Math.ceil(remMs / 1000));
        if (runKey !== key) {
          key = runKey; prev = sec;
          if (sec > 0 && cfg.sec > 0 && sec <= cfg.sec) {
            if (cfg.beep) playPreWarnSound();
            if (cfg.tick) CT.audio.countTick();
          }
          return;
        }
        if (sec === prev) return;
        if (sec > 0 && cfg.sec > 0 && sec <= cfg.sec) {
          if (cfg.beep && prev > cfg.sec && sec <= cfg.sec) playPreWarnSound();
          if (cfg.tick) CT.audio.countTick();
        }
        prev = sec;
      }
    };
  }

  CT.prewarn = {
    mount, watcher, playPreWarnSound,
    get config() { return { sec: cfg.sec, beep: cfg.beep, tick: cfg.tick }; },
    set(v) { if (v && Number.isFinite(Number(v.sec))) cfg.sec = CT.clamp(Math.round(Number(v.sec)), 0, 60); if (v && typeof v.beep === 'boolean') cfg.beep = v.beep; if (v && typeof v.tick === 'boolean') cfg.tick = v.tick; save(); refreshAll(); }
  };
  /* 혹시 다른 코드가 이름 그대로 부를 수도 있게 */
  window.playPreWarnSound = playPreWarnSound;
})();
