/* ═══ ⑦ 화면 — 타임별 교실 TV·칠판 화면 (v1.6.0) ═══
   · 왼쪽 독 메뉴 `화면` 안에 아침 · 수업 중 · 쉬는시간 · 점심 · 청소 · 하교 분류
   · 아침·수업 중·쉬는시간·청소: 현재 시각(오전/오후 12시간) + 큰 제목 + 번호별 안내 문구를 바로 눌러 수정
   · 점심: lunch.js (시계 + 제목 표시 타이머 · NEIS 급식 메뉴 · 공지사항)
   · 하교: dismiss.js (인사 문구 + 요일별 하교 방법 카드 + 준비물 체크)
   · ⏸️ 화면 끄기 — 왼쪽 세로 독 맨 아래(폰은 하단 탭바 맨 오른쪽) 버튼 · 전체 블랙아웃
   · 블랙아웃 중에는 순수 검은 화면 좌하단에 `화면 켜기` 버튼 하나만 — 버튼 클릭(또는 Esc·Space·Enter)으로만 복귀 (검은 영역 탭으로는 꺼지지 않음)
   · 학급일지 연동 없음 — 이 기기의 화면 문구만 저장한다. */
(function () {
  const CT = window.CT;
  const $ = CT.$;
  const STORE = 'ct_screen_v1';
  const MAX_ITEMS = 6;
  const DEFS = [
    { id: 'morning', label: '아침', icon: '🌅', chip: '아침 · 등교', title: '아침 할 일을 해요', items: ['가방 정리하기', '알림장 확인하기', '조용히 독서하기'] },
    { id: 'class', label: '수업 중', icon: '📚', chip: '수업 중', title: '수업에 집중해요', items: ['준비물 꺼내 놓기', '선생님 설명 잘 듣기', '모르면 손 들고 묻기'] },
    { id: 'break', label: '쉬는시간', icon: '🚻', chip: '쉬는 시간', title: '쉬는 시간이에요', items: ['화장실 다녀오기', '다음 시간 교과서 준비하기', '물 마시고 쉬기'] },
    { id: 'lunch', label: '점심', icon: '🍚', chip: '점심 시간', title: '점심 시간이에요', items: ['손 씻고 급식실 가기', '골고루 먹고 남기지 않기', '식판 정리하고 교실로'] },
    { id: 'clean', label: '청소', icon: '🧹', chip: '청소 시간', title: '청소 시간이에요', items: ['책상 위 정리하기', '바닥 쓸고 닦기', '의자 넣고 줄 맞추기'] },
    { id: 'home', label: '하교', icon: '🎒', chip: '하교 시간', title: '하교 준비를 해요', items: ['책상 속 비우기', '알림장·물병 챙기기', '안전하게 인사하고 가기'] }
  ];
  const S = { active: DEFS[0].id, data: {}, visible: false, clockTimer: 0 };
  let els = {};

  function defOf(id) { return DEFS.find((d) => d.id === id) || DEFS[0]; }
  function load() {
    const saved = CT.store.get(STORE, null);
    S.data = {};
    DEFS.forEach((d) => {
      const s = saved && saved.data && saved.data[d.id];
      const title = s && typeof s.title === 'string' ? s.title : d.title;
      let items = d.items.slice();
      if (s && Array.isArray(s.items)) items = s.items.slice(0, MAX_ITEMS).map((x) => String(x == null ? '' : x));
      S.data[d.id] = { title, items };
    });
    if (saved && DEFS.some((d) => d.id === saved.active)) S.active = saved.active;
  }
  function save() { CT.store.set(STORE, { active: S.active, data: S.data }); }
  const saveSoon = CT.debounce(save, 180);

  function cleanText(t) {
    return String(t == null ? '' : t).replace(/\r/g, '').replace(/\s*\n+\s*/g, ' ').replace(/\u00a0/g, ' ').slice(0, 80);
  }

  function renderTabs() {
    if (!els.tabs) return;
    els.tabs.innerHTML = DEFS.map((d) =>
      `<button type="button" role="tab" data-sid="${d.id}" class="${d.id === S.active ? 'on' : ''}" aria-selected="${d.id === S.active}"><span class="scr-tab-ico">${d.icon}</span>${CT.esc(d.label)}</button>`).join('');
  }

  function renderItems() {
    if (!els.items) return;
    const st = S.data[S.active];
    els.items.innerHTML = st.items.map((t, i) =>
      `<div class="scr-card">` +
        `<span class="scr-num">${i + 1}</span>` +
        `<div class="scr-txt" contenteditable="true" spellcheck="false" role="textbox" aria-label="${i + 1}번 안내 문구" data-i="${i}" data-ph="안내 문구를 써 넣으세요">${CT.esc(t)}</div>` +
        `<button class="scr-del" type="button" data-del="${i}" title="이 줄 삭제" aria-label="이 줄 삭제">×</button>` +
      `</div>`).join('');
    if (els.add) els.add.hidden = st.items.length >= MAX_ITEMS;
  }

  function renderScreen() {
    const d = defOf(S.active);
    const st = S.data[S.active];
    const isLunch = S.active === 'lunch';
    const isHome = S.active === 'home';
    const special = isLunch || isHome;
    if (els.chip) els.chip.textContent = d.chip;
    if (els.screen) els.screen.dataset.sid = d.id;
    if (els.screen) els.screen.classList.toggle('scr-special', special);
    if (els.clockCol) els.clockCol.hidden = special;
    if (els.msgCol) els.msgCol.hidden = special;
    if (els.lunch) els.lunch.hidden = !isLunch;
    if (els.home) els.home.hidden = !isHome;
    if (isLunch) { if (CT.lunch) CT.lunch.onShow(); else if (els.lunch) els.lunch.hidden = true; }
    if (isHome) { if (CT.dismiss) CT.dismiss.onShow(); else if (els.home) els.home.hidden = true; }
    if (!special) {
      if (els.title && els.title.textContent !== st.title) els.title.textContent = st.title;
      renderItems();
    }
    tickClock();
  }

  function tickClock() {
    if (!els.hm) return;
    const now = new Date();
    const h = now.getHours();
    const ampm = h < 12 ? '오전' : '오후';
    const h12 = h % 12 || 12;
    if (els.ampm) els.ampm.textContent = ampm;
    if (els.hm) els.hm.textContent = CT.pad2(h12) + ':' + CT.pad2(now.getMinutes());
    if (els.date) els.date.textContent = `${now.getMonth() + 1}월 ${now.getDate()}일 ${CT.WEEK_FULL[now.getDay()]}`;
  }

  /* ── 문구 바로 고치기 (일반 화면의 제목·안내 줄만 — 점심/하교 문구는 lunch.js·dismiss.js 가 따로 저장) ── */
  function editEl(e) {
    const el = e.target.closest ? e.target.closest('[contenteditable]') : null;
    if (!el) return null;
    if (el === els.title || el.dataset.i != null) return el;
    return null;
  }
  function editableValue(el) { return cleanText(el.textContent || ''); }
  function onEditInput(e) {
    const el = editEl(e); if (!el) return;
    const st = S.data[S.active];
    if (el === els.title) st.title = editableValue(el);
    else if (el.dataset.i != null) st.items[Number(el.dataset.i)] = editableValue(el);
    saveSoon();
  }
  function onEditBlur(e) {
    const el = editEl(e); if (!el) return;
    const v = editableValue(el);
    if (el.textContent !== v) el.textContent = v;
    const st = S.data[S.active];
    if (el === els.title) st.title = v;
    else if (el.dataset.i != null) st.items[Number(el.dataset.i)] = v;
    save();
  }
  function onEditKey(e) {
    const el = editEl(e); if (!el) return;
    if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); el.blur(); }
  }
  function onEditPaste(e) {
    const el = editEl(e); if (!el) return;
    e.preventDefault();
    const txt = cleanText((e.clipboardData || window.clipboardData).getData('text'));
    try { document.execCommand('insertText', false, txt); } catch (err) { el.textContent = cleanText(el.textContent + txt); }
  }
  function addItem() {
    const st = S.data[S.active];
    if (st.items.length >= MAX_ITEMS) return;
    st.items.push(''); save(); renderItems(); CT.audio.tick();
    const last = els.items.querySelector('.scr-txt[data-i="' + (st.items.length - 1) + '"]');
    if (last) last.focus();
  }
  function removeItem(i) {
    const st = S.data[S.active];
    if (!(i >= 0 && i < st.items.length)) return;
    st.items.splice(i, 1); save(); renderItems(); CT.audio.tick();
  }

  /* ── ⏸️ 화면 끄기 (블랙아웃) — 왼쪽 세로 독 맨 아래 · 폰 하단 탭바 맨 오른쪽 ──
     v1.6.0 r6: 꺼진 동안 순수 검은 화면 위에 좌하단 `화면 켜기` 버튼 하나만 남긴다.
     독의 #railOff / #bnOff 는 평소 그대로 ⏸️ 화면 끄기 (블랙아웃 중에는 오버레이가 위를 덮는다).
     검은 영역을 눌러도 켜지지 않고 버튼 클릭 또는 Esc · Space · Enter 로만 복귀한다. */
  let offReturn = null;   // 블랙아웃을 연 버튼 (해제 시 포커스 되돌리기)
  function blackOn() {
    if (!els.black) return;
    const a = document.activeElement;
    offReturn = a && a !== document.body ? a : null;
    els.black.hidden = false;
    document.body.classList.add('scr-off');
    try { (els.blackOn || els.black).focus({ preventScroll: true }); } catch (e) {}
  }
  function blackOff() {
    if (!els.black || els.black.hidden) return;
    els.black.hidden = true;
    document.body.classList.remove('scr-off');
    const r = offReturn; offReturn = null;
    if (r && r.focus && document.contains(r)) { try { r.focus({ preventScroll: true }); } catch (e) {} }
  }

  function init() {
    els = {
      tabs: $('#scrTabs'), stage: $('#scrStage'), screen: $('#scrScreen'),
      clockCol: $('#scrClockCol'), msgCol: $('#scrMsgCol'), lunch: $('#scrLunch'), home: $('#scrHome'),
      date: $('#scrDate'), clock: $('#scrClock'), ampm: $('#scrAmpm'), hm: $('#scrHm'), chip: $('#scrChip'),
      title: $('#scrTitle'), items: $('#scrItems'), add: $('#scrAdd'), black: $('#scrBlack'), blackOn: $('#scrBlackOn'),
      railOff: $('#railOff'), bnOff: $('#bnOff')
    };
    load();
    renderTabs();
    renderScreen();

    if (els.tabs) els.tabs.addEventListener('click', (e) => {
      const b = e.target.closest('[data-sid]'); if (!b) return;
      if (b.dataset.sid === S.active) return;
      S.active = b.dataset.sid; save(); CT.audio.tick();
      renderTabs(); renderScreen();
    });
    if (els.items) {
      els.items.addEventListener('click', (e) => {
        const d = e.target.closest('[data-del]'); if (!d) return;
        removeItem(Number(d.dataset.del));
      });
    }
    if (els.add) els.add.addEventListener('click', addItem);
    const host = $('#tab-screen');
    if (host) {
      host.addEventListener('input', onEditInput);
      host.addEventListener('focusout', onEditBlur);
      host.addEventListener('keydown', onEditKey);
      host.addEventListener('paste', onEditPaste);
    }
    [els.railOff, els.bnOff].forEach((b) => { if (b) b.addEventListener('click', () => { CT.audio.unlock(); CT.audio.tick(); blackOn(); }); });
    if (els.blackOn) els.blackOn.addEventListener('click', () => { CT.audio.tick(); blackOff(); });
    document.addEventListener('keydown', (e) => {
      if (!els.black || els.black.hidden) return;
      if (e.key === 'Escape' || e.key === ' ' || e.key === 'Spacebar' || e.key === 'Enter') { e.preventDefault(); blackOff(); }
    });
  }

  function onShow() {
    S.visible = true;
    renderTabs(); renderScreen();
    clearInterval(S.clockTimer);
    S.clockTimer = setInterval(tickClock, 1000);
    tickClock();
  }
  function onHide() {
    S.visible = false;
    clearInterval(S.clockTimer); S.clockTimer = 0;
    if (CT.dismiss) CT.dismiss.onHide();
    if (CT.lunch) CT.lunch.onHide();
    blackOff();
  }

  CT.screen = {
    init, onShow, onHide,
    blackOn, blackOff,
    debug: { get active() { return S.active; }, get data() { return S.data; }, get blackout() { return !!(els.black && !els.black.hidden); } }
  };
})();
