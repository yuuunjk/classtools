/* ═══ ② 학생용 체크리스트 — 4열 · 손그림 타원 동그라미 ═══ */
(function () {
  const CT = window.CT;
  const $ = CT.$;
  const DEF = [
    { title: '알림장 확인', color: 'red' },
    { title: '수학익힘 제출', color: 'orange' },
    { title: '우유 팩 정리', color: 'green' },
    { title: '교과서 꺼내기', color: 'blue' }
  ];
  const COLORS = {
    red: { c: '#E05545', t: '#FDECE9' },
    orange: { c: '#F09A2E', t: '#FEF1DF' },
    green: { c: '#3FA65B', t: '#E9F6EC' },
    blue: { c: '#3D8BDB', t: '#E9F2FC' }
  };
  /* 손그림 타원 (살짝 두 바퀴 겹쳐 그린 느낌의 열린 곡선) */
  const OVAL_D = 'M9 24 C 11 9, 44 3, 84 5 C 106 6, 117 15, 112 26 C 106 38, 72 42, 40 40 C 18 39, 4 32, 8 20 C 11 12, 26 6, 46 4';

  let st = null;
  let els = {};
  let low = !!CT.store.get('ct_ck_low_v1', false);

  /* 🧒 저학년 낮게 보기 — 카드를 3칸×8줄로 눌러 담아 화면 아래쪽에 모은다 */
  function applyLow() {
    if (!els.grid) return;
    els.grid.classList.toggle('low', low);
    if (els.low) {
      els.low.classList.toggle('on', low);
      els.low.innerHTML = `🧒 저학년 낮게 보기 <b>${low ? 'ON' : 'OFF'}</b>`;
    }
  }

  function load() {
    const saved = CT.store.get('ct_check_v1', null) || {};
    const titles = DEF.map((d, i) => (saved.titles && typeof saved.titles[i] === 'string' && saved.titles[i].trim()) ? saved.titles[i] : d.title);
    const n = CT.getStudents().length;
    const done = [0, 1, 2, 3].map((c) => {
      const row = (saved.done && Array.isArray(saved.done[c])) ? saved.done[c] : [];
      const out = [];
      for (let i = 0; i < n; i++) out.push(!!row[i]);
      return out;
    });
    st = { titles, done };
  }
  function save() { CT.store.set('ct_check_v1', st); }

  function resizeDone() {
    const n = CT.getStudents().length;
    st.done = st.done.map((row) => {
      const out = [];
      for (let i = 0; i < n; i++) out.push(!!row[i]);
      return out;
    });
  }

  function build() {
    const students = CT.getStudents();
    const n = students.length;
    els.grid.innerHTML = DEF.map((d, ci) => {
      const col = COLORS[d.color];
      const title = st.titles[ci] || d.title;
      const btns = students.map((name, i) => `
        <button class="stu" type="button" data-col="${ci}" data-i="${i}" aria-pressed="false">
          <span class="stu-txt"><b class="stu-num">${i + 1}</b><span class="stu-name">${CT.esc(name || ('학생' + (i + 1)))}</span></span>
          <svg class="stu-oval" viewBox="0 0 120 44" preserveAspectRatio="none" aria-hidden="true"><path pathLength="1" d="${OVAL_D}"/></svg>
        </button>`).join('');
      return `
        <div class="ck-col" data-col="${ci}" style="--c:${col.c};--ct:${col.t}">
          <div class="ck-col-head">
            <span class="ck-badge">${ci + 1}</span>
            <div class="ck-col-title" contenteditable="plaintext-only" spellcheck="false" data-title="${ci}" title="눌러서 제목 고치기">${CT.esc(title)}</div>
            <button class="ck-mini ck-edit" type="button" data-edit="${ci}" title="제목 고치기" aria-label="제목 고치기">✎</button>
            <button class="ck-mini ck-reset" type="button" data-reset="${ci}" title="이 열만 초기화" aria-label="이 열만 초기화">↺</button>
          </div>
          <div class="ck-col-count"><b data-cnum="${ci}">0</b><span>/${n}</span><div class="ck-bar"><i data-cbar="${ci}"></i></div></div>
          <div class="ck-names">${btns}</div>
        </div>`;
    }).join('');
    els.grid.classList.toggle('num-only', CT.getNumOnly());
    els.meta.textContent = `4개 항목 · ${n}명`;
    els.allDen.textContent = '/ ' + n;
    // 적용된 상태 반영
    els.grid.querySelectorAll('.stu').forEach((b) => {
      const ci = Number(b.dataset.col), i = Number(b.dataset.i);
      const on = !!st.done[ci][i];
      b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    initOvals();
    updateCounts();
  }

  /* 손그림 타원 둘레 길이를 재서 그려지는 애니메이션 준비 (숨겨진 화면에서는 0이므로 보일 때 다시) */
  function initOvals() {
    els.grid.querySelectorAll('.stu-oval path').forEach((p) => {
      if (p.dataset.len) return;
      let L = 0; try { L = p.getTotalLength(); } catch (e) {}
      if (!L) return;
      p.dataset.len = L.toFixed(1);
      p.style.strokeDasharray = L.toFixed(1);
      const on = p.closest('.stu').classList.contains('on');
      p.style.strokeDashoffset = on ? '0' : L.toFixed(1);
    });
  }
  function setOval(btn, on) {
    const p = btn.querySelector('.stu-oval path'); if (!p) return;
    if (!p.dataset.len) initOvals();
    if (!p.dataset.len) return;
    p.style.strokeDashoffset = on ? '0' : p.dataset.len;
  }

  function updateCounts() {
    const n = CT.getStudents().length;
    let allDone = 0;
    for (let ci = 0; ci < 4; ci++) {
      let cnt = 0;
      for (let i = 0; i < n; i++) if (st.done[ci][i]) cnt++;
      const num = els.grid.querySelector(`[data-cnum="${ci}"]`);
      const bar = els.grid.querySelector(`[data-cbar="${ci}"]`);
      if (num) num.textContent = cnt;
      if (bar) bar.style.width = (n ? (cnt / n) * 100 : 0) + '%';
    }
    for (let i = 0; i < n; i++) {
      if (st.done[0][i] && st.done[1][i] && st.done[2][i] && st.done[3][i]) allDone++;
    }
    els.allNum.textContent = allDone;
    els.allBar.style.width = (n ? (allDone / n) * 100 : 0) + '%';
  }

  function bindGrid() {
    els.grid.addEventListener('click', (e) => {
      const stu = e.target.closest('.stu');
      if (stu) {
        const ci = Number(stu.dataset.col), i = Number(stu.dataset.i);
        st.done[ci][i] = !st.done[ci][i];
        stu.classList.toggle('on', st.done[ci][i]);
        stu.setAttribute('aria-pressed', st.done[ci][i] ? 'true' : 'false');
        setOval(stu, st.done[ci][i]);
        CT.audio.tick(); save(); updateCounts();
        return;
      }
      const rs = e.target.closest('[data-reset]');
      if (rs) {
        const ci = Number(rs.dataset.reset);
        st.done[ci] = st.done[ci].map(() => false);
        save(); build(); CT.audio.pop();
        CT.toast(`${ci + 1}번 ‘${st.titles[ci]}’ 열을 초기화했어요`);
        return;
      }
      const ed = e.target.closest('[data-edit]');
      if (ed) {
        const el = els.grid.querySelector(`[data-title="${ed.dataset.edit}"]`);
        if (el) {
          el.focus();
          const r = document.createRange(); r.selectNodeContents(el);
          const s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
        }
      }
    });
    els.grid.addEventListener('focusin', (e) => {
      const t = e.target.closest('.ck-col-title');
      if (t) { t.dataset.prev = t.textContent.trim() || st.titles[Number(t.dataset.title)]; }
    });
    els.grid.addEventListener('input', (e) => {
      const t = e.target.closest('.ck-col-title');
      if (!t) return;
      if (t.textContent.includes('\n')) t.textContent = t.textContent.replace(/\n/g, ' ');
      const ci = Number(t.dataset.title);
      st.titles[ci] = (t.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 18) || DEF[ci].title;
      save();
    });
    els.grid.addEventListener('keydown', (e) => {
      const t = e.target.closest('.ck-col-title');
      if (t && e.key === 'Enter') { e.preventDefault(); t.blur(); }
    });
    els.grid.addEventListener('focusout', (e) => {
      const t = e.target.closest('.ck-col-title');
      if (!t) return;
      const ci = Number(t.dataset.title);
      const txt = (t.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 18);
      if (!txt) { st.titles[ci] = (t.dataset.prev || DEF[ci].title); }
      else st.titles[ci] = txt;
      t.textContent = st.titles[ci];
      save();
    });
  }

  function init() {
    els = {
      grid: $('#ckGrid'), meta: $('#ckMeta'), allNum: $('#ckAllNum'), allDen: $('#ckAllDen'), allBar: $('#ckAllBar'), resetAll: $('#ckResetAll'), low: $('#ckLow')
    };
    load(); build(); bindGrid();
    applyLow();
    if (els.low) els.low.addEventListener('click', () => {
      low = !low; CT.store.set('ct_ck_low_v1', low); applyLow(); CT.audio.tick();
      CT.toast(low ? '🧒 저학년도 손이 닿는 낮은 곳에 모았어요' : '체크리스트를 원래 크기로 돌렸어요');
      onShow();
    });
    els.resetAll.addEventListener('click', () => {
      st.done = [0, 1, 2, 3].map(() => CT.getStudents().map(() => false));
      save(); build(); CT.audio.pop();
      CT.toast('체크리스트를 모두 초기화했어요');
    });
    window.addEventListener('resize', () => { updateCounts(); });
  }

  function onRosterChange() {
    if (!st) return;
    resizeDone(); save(); build();
  }
  function refresh() {
    if (els.grid) { els.grid.classList.toggle('num-only', CT.getNumOnly()); updateCounts(); }
  }
  function onShow() { applyLow(); initOvals(); updateCounts(); }

  CT.checklist = { init, onShow, onRosterChange, refresh };
})();
