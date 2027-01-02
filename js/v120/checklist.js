/* ═══ ② 학생용 체크리스트 — 🙋 개인 | 👥 모둠 · v1.4.0: 항목 추가/삭제 · 위아래좌우 중앙 정렬 · 모둠 2×2 카드 ═══ */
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
    blue: { c: '#3D8BDB', t: '#E9F2FC' },
    purple: { c: '#8A6BD8', t: '#F1ECFC' },
    teal: { c: '#2FA6A0', t: '#E4F5F4' },
    pink: { c: '#DD6A9B', t: '#FCEAF2' },
    brown: { c: '#B5803E', t: '#F7EEE0' }
  };
  const COLOR_LIST = ['red', 'orange', 'green', 'blue', 'purple', 'teal', 'pink', 'brown'];
  const MAX_ITEMS = 8;
  const NEW_TITLE = '새 항목';
  /* 손그림 타원 (살짝 두 바퀴 겹쳐 그린 느낌의 열린 곡선) */
  const OVAL_D = 'M9 24 C 11 9, 44 3, 84 5 C 106 6, 117 15, 112 26 C 106 38, 72 42, 40 40 C 18 39, 4 32, 8 20 C 11 12, 26 6, 46 4';
  const FILTERS = ['all', 'M', 'F', 'odd', 'even'];
  const G_MAX = 12;                      // 모둠 최대 12
  const G_DONE_LEN = 12;                 // 모둠 완료 상태는 항상 12칸으로 저장(모둠 수를 바꿔도 살아 있게)

  let st = null;
  let els = {};
  let low = !!CT.store.get('ct_ck_low_v1', false);
  let mode = CT.store.get('ct_ck_mode_v1', 'person') === 'group' ? 'group' : 'person';
  let filter = FILTERS.includes(CT.store.get('ct_ck_filter_v1', 'all')) ? CT.store.get('ct_ck_filter_v1', 'all') : 'all';
  let gcount = CT.clamp(Number(CT.store.get('ct_ck_gcount_v1', 4)) || 4, 2, G_MAX);

  /* 🧒 저학년 낮게 보기 — 카드를 화면 아래쪽에 모은다 */
  function applyLow() {
    if (!els.grid) return;
    els.grid.classList.toggle('low', low);
    if (els.low) {
      els.low.classList.toggle('on', low);
      els.low.innerHTML = `🧒 저학년 낮게 보기 <b>${low ? 'ON' : 'OFF'}</b>`;
    }
  }

  function blankRow(len) { return Array.from({ length: len }, () => false); }
  function fitLen(row, len) {
    if (!Array.isArray(row)) return blankRow(len);
    const out = [];
    for (let i = 0; i < len; i++) out.push(!!row[i]);
    return out;
  }

  function normTitle(t, i) {
    if (typeof t === 'string' && t.trim()) return t.trim().slice(0, 18);
    if (DEF[i]) return DEF[i].title;
    return NEW_TITLE;
  }
  function normItems(list) {
    if (!Array.isArray(list) || !list.length) return null;
    return list.slice(0, MAX_ITEMS).map((it, i) => {
      const src = (it && typeof it === 'object') ? it : { title: it };
      const col = COLOR_LIST.includes(src.color) ? src.color : COLOR_LIST[i % COLOR_LIST.length];
      return { title: normTitle(src.title, i), color: col };
    });
  }

  function load() {
    const savedP = CT.store.get('ct_check_v1', null) || {};
    const savedG = CT.store.get('ct_check_g_v1', null) || {};
    let items = normItems(savedP.items) || normItems(savedG.items);
    if (!items) {
      /* 예전 형식 { titles:[4], done:[4][...] } → 항목 4개로 변환 */
      items = DEF.map((d, i) => {
        let title = d.title;
        if (savedP.titles && typeof savedP.titles[i] === 'string' && savedP.titles[i].trim()) title = savedP.titles[i].trim().slice(0, 18);
        else if (savedG.titles && typeof savedG.titles[i] === 'string' && savedG.titles[i].trim()) title = savedG.titles[i].trim().slice(0, 18);
        return { title, color: d.color };
      });
    }
    const n = CT.getStudents().length;
    const doneP = items.map((_, c) => fitLen(savedP.done && savedP.done[c], n));
    const doneG = items.map((_, c) => fitLen(savedG.done && savedG.done[c], G_DONE_LEN));
    st = { items, person: doneP, group: doneG };
  }
  function doneOf(m) { return m === 'group' ? st.group : st.person; }
  function save() {
    CT.store.set('ct_check_v1', { items: st.items, done: st.person });
    CT.store.set('ct_check_g_v1', { items: st.items, done: st.group });
  }

  function resizeDone() {
    const n = CT.getStudents().length;
    st.person = st.person.map((row) => fitLen(row, n));
  }

  /* 대상 목록 — 개인: 필터에 맞는 학생(원래 번호 유지) / 모둠: 1모둠~N모둠 */
  function roster() {
    if (mode === 'group') {
      const out = [];
      for (let i = 0; i < gcount; i++) out.push({ i, num: i + 1, name: `${i + 1}모둠` });
      return out;
    }
    const stus = CT.getStudents(), gens = CT.getGenders();
    const out = [];
    for (let i = 0; i < stus.length; i++) {
      const num = i + 1, g = gens[i];
      if (filter === 'M' && g !== 'M') continue;
      if (filter === 'F' && g !== 'F') continue;
      if (filter === 'odd' && num % 2 === 0) continue;
      if (filter === 'even' && num % 2 === 1) continue;
      out.push({ i, num, name: CT.studentLabel(i, stus[i]) });
    }
    return out;
  }

  /* 모둠 카드 안 모둠 버튼 열 수 — 모둠 수에 맞춰 컴팩트하게 */
  function groupCols(n) {
    if (n <= 1) return 1;
    if (n === 2) return 2;
    if (n === 3) return 3;
    if (n === 4) return 2;
    if (n <= 6) return 3;
    if (n <= 8) return 4;
    return 4;
  }

  function build() {
    const rows = roster();
    const done = doneOf(mode);
    const N = st.items.length;
    els.grid.classList.toggle('group-mode', mode === 'group');
    els.grid.classList.toggle('mode-person', mode !== 'group');
    els.grid.classList.toggle('mode-group', mode === 'group');
    els.grid.classList.toggle('many', mode === 'group' && gcount > 4);
    els.grid.dataset.n = String(N);
    els.grid.style.setProperty('--gcols', String(groupCols(gcount)));
    els.grid.innerHTML = st.items.map((it, ci) => {
      const col = COLORS[it.color] || COLORS.red;
      const title = it.title || NEW_TITLE;
      const btns = rows.map((r) => `
        <button class="stu" type="button" data-col="${ci}" data-i="${r.i}" aria-pressed="false" title="${CT.esc(r.name)}">
          <span class="stu-txt"><b class="stu-num">${r.num}</b><span class="stu-name">${CT.esc(r.name)}</span></span>
          <svg class="stu-oval" viewBox="0 0 120 44" preserveAspectRatio="none" aria-hidden="true"><path pathLength="1" d="${OVAL_D}"/></svg>
        </button>`).join('');
      return `
        <div class="ck-col" data-col="${ci}" style="--c:${col.c};--ct:${col.t}">
          <div class="ck-col-head">
            <span class="ck-badge">${ci + 1}</span>
            <div class="ck-col-title" contenteditable="plaintext-only" spellcheck="false" data-title="${ci}" title="눌러서 제목 고치기">${CT.esc(title)}</div>
            <button class="ck-mini ck-edit" type="button" data-edit="${ci}" title="제목 고치기" aria-label="제목 고치기">✎</button>
            <button class="ck-mini ck-reset" type="button" data-reset="${ci}" title="이 항목만 초기화" aria-label="이 항목만 초기화">↺</button>
            <button class="ck-mini ck-del" type="button" data-del="${ci}" title="이 항목 지우기" aria-label="이 항목 지우기">×</button>
          </div>
          <div class="ck-col-count"><b data-cnum="${ci}">0</b><span>/${rows.length}</span><div class="ck-bar"><i data-cbar="${ci}"></i></div></div>
          <div class="ck-names">${btns || `<div class="ck-empty">${mode === 'group' ? '모둠 수를 골라 주세요' : '이 조건에 맞는 학생이 없어요'}</div>`}</div>
        </div>`;
    }).join('');
    els.grid.classList.toggle('num-only', CT.getNumOnly());
    els.meta.textContent = mode === 'group'
      ? `${N}개 항목 · ${gcount}모둠`
      : `${N}개 항목 · ${FILTER_LABEL[filter]} ${rows.length}명`;
    if (els.allLbl) els.allLbl.textContent = mode === 'group' ? '모두 끝낸 모둠' : '모두 끝낸 학생';
    els.allDen.textContent = '/ ' + rows.length;
    els.grid.querySelectorAll('.stu').forEach((b) => {
      const ci = Number(b.dataset.col), i = Number(b.dataset.i);
      const on = !!(done[ci] && done[ci][i]);
      b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    syncTopUI();
    initOvals();
    updateCounts();
  }
  const FILTER_LABEL = { all: '전체', M: '남', F: '여', odd: '홀수', even: '짝수' };

  function syncTopUI() {
    if (els.modeSeg) els.modeSeg.querySelectorAll('[data-ckmode]').forEach((b) => b.classList.toggle('on', b.dataset.ckmode === mode));
    if (els.filter) {
      els.filter.hidden = mode !== 'person';
      els.filter.querySelectorAll('[data-ckf]').forEach((b) => b.classList.toggle('on', b.dataset.ckf === filter));
    }
    if (els.gCount) els.gCount.hidden = mode !== 'group';
    if (els.gNum) els.gNum.textContent = gcount;
    if (els.addBtn) els.addBtn.disabled = st.items.length >= MAX_ITEMS;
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
    const rows = roster();
    const done = doneOf(mode);
    const N = st.items.length;
    const total = rows.length;
    for (let ci = 0; ci < N; ci++) {
      let cnt = 0;
      rows.forEach((r) => { if (done[ci] && done[ci][r.i]) cnt++; });
      const num = els.grid.querySelector(`[data-cnum="${ci}"]`);
      const bar = els.grid.querySelector(`[data-cbar="${ci}"]`);
      if (num) num.textContent = cnt;
      if (bar) bar.style.width = (total ? (cnt / total) * 100 : 0) + '%';
    }
    let allDone = 0;
    rows.forEach((r) => {
      let ok = N > 0;
      for (let c = 0; c < N; c++) { if (!done[c] || !done[c][r.i]) { ok = false; break; } }
      if (ok) allDone++;
    });
    els.allNum.textContent = allDone;
    els.allBar.style.width = (total ? (allDone / total) * 100 : 0) + '%';
  }

  function addItem() {
    if (st.items.length >= MAX_ITEMS) { CT.toast(`항목은 최대 ${MAX_ITEMS}개까지 만들 수 있어요`); return; }
    const ci = st.items.length;
    st.items.push({ title: NEW_TITLE, color: COLOR_LIST[ci % COLOR_LIST.length] });
    st.person.push(blankRow(CT.getStudents().length));
    st.group.push(blankRow(G_DONE_LEN));
    save(); build(); CT.audio.pop();
    const t = els.grid.querySelector(`[data-title="${ci}"]`);
    if (t) {
      t.focus();
      const r = document.createRange(); r.selectNodeContents(t);
      const s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
    }
  }
  function delItem(ci) {
    if (st.items.length <= 1) { CT.toast('체크리스트 항목은 최소 1개는 있어야 해요'); return; }
    if (!st.items[ci]) return;
    const snap = { items: JSON.parse(JSON.stringify(st.items)), person: JSON.parse(JSON.stringify(st.person)), group: JSON.parse(JSON.stringify(st.group)) };
    st.items.splice(ci, 1); st.person.splice(ci, 1); st.group.splice(ci, 1);
    save(); build(); CT.audio.tick();
    CT.toast(`‘${snap.items[ci].title}’ 항목을 지웠어요`, {
      actionLabel: '되돌리기',
      onAction: () => { st = snap; save(); build(); }
    });
  }

  function bindGrid() {
    els.grid.addEventListener('click', (e) => {
      const stu = e.target.closest('.stu');
      if (stu) {
        const ci = Number(stu.dataset.col), i = Number(stu.dataset.i);
        const done = doneOf(mode);
        if (!done[ci] || i >= done[ci].length) return;
        done[ci][i] = !done[ci][i];
        stu.classList.toggle('on', done[ci][i]);
        stu.setAttribute('aria-pressed', done[ci][i] ? 'true' : 'false');
        setOval(stu, done[ci][i]);
        CT.audio.tick(); save(); updateCounts();
        return;
      }
      const rs = e.target.closest('[data-reset]');
      if (rs) {
        const ci = Number(rs.dataset.reset);
        const done = doneOf(mode);
        done[ci] = done[ci].map(() => false);
        save(); build(); CT.audio.pop();
        CT.toast(`${ci + 1}번 ‘${st.items[ci].title}’ 항목을 초기화했어요`);
        return;
      }
      const dl = e.target.closest('[data-del]');
      if (dl) { delItem(Number(dl.dataset.del)); return; }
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
      if (t) { t.dataset.prev = t.textContent.trim() || (st.items[Number(t.dataset.title)] || {}).title; }
    });
    els.grid.addEventListener('input', (e) => {
      const t = e.target.closest('.ck-col-title');
      if (!t) return;
      if (t.textContent.includes('\n')) t.textContent = t.textContent.replace(/\n/g, ' ');
      const ci = Number(t.dataset.title);
      if (!st.items[ci]) return;
      st.items[ci].title = (t.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 18) || (DEF[ci] ? DEF[ci].title : NEW_TITLE);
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
      if (!st.items[ci]) return;                      // 항목이 지워진 뒤 포커스가 빠질 때
      const txt = (t.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 18);
      if (!txt) { st.items[ci].title = (t.dataset.prev || (DEF[ci] ? DEF[ci].title : NEW_TITLE)); }
      else st.items[ci].title = txt;
      t.textContent = st.items[ci].title;
      save();
    });
  }

  function setMode(m) {
    if (m !== 'group' && m !== 'person') return;
    if (m === mode) return;
    mode = m;
    CT.store.set('ct_ck_mode_v1', mode);
    CT.audio.tick();
    build();
    CT.toast(mode === 'group' ? '👥 모둠 체크리스트' : '🙋 개인 체크리스트');
  }
  function setFilter(f) {
    if (!FILTERS.includes(f) || f === filter) return;
    filter = f; CT.store.set('ct_ck_filter_v1', filter);
    CT.audio.tick(); build();
  }
  function setGCount(n) {
    const v = CT.clamp(Number(n) || gcount, 2, G_MAX);
    if (v === gcount) return;
    gcount = v; CT.store.set('ct_ck_gcount_v1', gcount);
    CT.audio.tick(); build();
  }

  function init() {
    els = {
      grid: $('#ckGrid'), meta: $('#ckMeta'), allNum: $('#ckAllNum'), allDen: $('#ckAllDen'), allBar: $('#ckAllBar'),
      resetAll: $('#ckResetAll'), low: $('#ckLow'), modeSeg: $('#ckMode'), filter: $('#ckFilter'), allLbl: $('#ckAllLbl'),
      gCount: $('#ckGCount'), gNum: $('#ckGNum'), gDown: $('#ckGDown'), gUp: $('#ckGUp'), addBtn: $('#ckAddItem')
    };
    load(); build(); bindGrid();
    applyLow();
    if (els.low) els.low.addEventListener('click', () => {
      low = !low; CT.store.set('ct_ck_low_v1', low); applyLow(); CT.audio.tick();
      CT.toast(low ? '🧒 저학년도 손이 닿는 낮은 곳에 모았어요' : '체크리스트를 원래 크기로 돌렸어요');
      onShow();
    });
    if (els.modeSeg) els.modeSeg.addEventListener('click', (e) => {
      const b = e.target.closest('[data-ckmode]'); if (!b) return;
      setMode(b.dataset.ckmode);
    });
    if (els.filter) els.filter.addEventListener('click', (e) => {
      const b = e.target.closest('[data-ckf]'); if (!b) return;
      setFilter(b.dataset.ckf);
    });
    if (els.gDown) els.gDown.addEventListener('click', () => setGCount(gcount - 1));
    if (els.gUp) els.gUp.addEventListener('click', () => setGCount(gcount + 1));
    if (els.addBtn) els.addBtn.addEventListener('click', () => { CT.audio.tick(); addItem(); });
    els.resetAll.addEventListener('click', () => {
      const done = doneOf(mode);
      for (let c = 0; c < st.items.length; c++) done[c] = done[c].map(() => false);
      save(); build(); CT.audio.pop();
      CT.toast(mode === 'group' ? '모둠 체크리스트를 모두 초기화했어요' : '체크리스트를 모두 초기화했어요');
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
  function onShow() { applyLow(); syncTopUI(); initOvals(); updateCounts(); }

  CT.checklist = {
    init, onShow, onRosterChange, refresh,
    get mode() { return mode; }, get filter() { return filter; }, get groupCount() { return gcount; },
    get items() { return st ? st.items.map((it) => ({ title: it.title, color: it.color })) : []; }
  };
})();
