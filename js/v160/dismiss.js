/* ═══ 🎒 하교 안내 — 화면 → 하교 + 설정 → 하교 (v1.6.0) ═══
   · 요일별(월~금) 하교 방법(🚪 정문 · 🏠 돌봄교실 · 🌱 늘봄교실 · 🎨 방과후교실 + 자유 추가)마다
     학생 이름과 세부 태그(예: 한지호 (영어A, 미술))를 설정 → 하교 에서 요일별로 편집한다.
   · 화면 → 하교: 큰 인사 문구 + 하교 방법별 흰 카드(색 배지·인원수·이름·태그 칩) + 준비물 체크 칩
   · 인사 문구는 설정 → 🎒 하교 에서도 바꾸고(모든 요일 공용 · 기본값 `오늘도 수고했어요!` · 비우면 화면에서 숨김),
     화면에서 눌러 바로 고치기도 된다. 준비물 칩은 화면에서 편집 · 모든 설정은 localStorage(ct_dismiss_v1)에 자동 저장
   · 기본은 오늘 요일(주말이면 월요일 미리보기) · 오른쪽 위 월~금 칩으로 다른 요일 미리보기
   · 학급일지 연동 없음 — 이 기기의 설정만 저장한다. */
(function () {
  const CT = window.CT;
  const $ = CT.$;
  const STORE = 'ct_dismiss_v1';
  const DAYS = [
    { key: 'mon', label: '월', full: '월요일' },
    { key: 'tue', label: '화', full: '화요일' },
    { key: 'wed', label: '수', full: '수요일' },
    { key: 'thu', label: '목', full: '목요일' },
    { key: 'fri', label: '금', full: '금요일' }
  ];
  const COLORS = ['#4A9BE8', '#E8A33D', '#45B27A', '#E0728E', '#8B7AD8', '#3AAFA9', '#E8794A', '#7D8CA3'];
  const DEFAULT_GREETING = '오늘도 수고했어요!';
  const DEFAULT_PREP = ['책상 속 비우기', '의자 넣기', '알림장·물병 챙기기'];
  const MAX_PREP = 6;
  const MAX_METHODS = 8;
  const MAX_MEMBERS = 40;
  const DEFAULT_METHODS = [
    { id: 'gate', label: '정문', emoji: '🚪', color: '#4A9BE8' },
    { id: 'care', label: '돌봄교실', emoji: '🏠', color: '#E8A33D' },
    { id: 'neulbom', label: '늘봄교실', emoji: '🌱', color: '#45B27A' },
    { id: 'after', label: '방과후교실', emoji: '🎨', color: '#E0728E' }
  ];
  const AFTER_TAGS = [['영어A', '미술'], ['영어A'], ['미술'], ['컴퓨터']];

  const S = { data: null, day: null, visible: false, dateTimer: 0, fresh: false };   // fresh = 아직 저장 전 기본 예시(지금 명단을 따라감)

  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function todayDayKey() {
    const g = new Date().getDay();          // 0 일 … 6 토
    return (g >= 1 && g <= 5) ? DAYS[g - 1].key : 'mon';
  }
  function dayFull(key) { const d = DAYS.find((x) => x.key === key); return d ? d.full : '월요일'; }
  function hexA(hex, a) {
    const h = String(hex || '#4A9BE8').replace('#', '');
    const n = parseInt(h.length === 3 ? h.replace(/(.)/g, '$1$1') : h, 16) || 0;
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  }
  function cleanLine(t, max) {
    return String(t == null ? '' : t).replace(/[\r\n]+/g, ' ').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max || 80);
  }

  /* "한지호 (영어A, 미술)" 한 줄 → {name, tags} — 여러 줄이면 여러 명 */
  function parseMembersText(text) {
    return String(text || '').replace(/\r/g, '').split('\n').map((ln) => ln.trim()).filter(Boolean).slice(0, MAX_MEMBERS).map((ln) => {
      const m = /^(.*?)\s*[（(]([^)）]*)[)）]\s*$/.exec(ln);
      if (m) {
        const tags = m[2].split(/[,·\s]+/).map((s) => s.trim()).filter(Boolean);
        return { name: m[1].trim().slice(0, 16), tags: Array.from(new Set(tags)).slice(0, 4) };
      }
      return { name: ln.slice(0, 16), tags: [] };
    }).filter((m) => m.name);
  }
  function membersToText(list) {
    return (list || []).map((m) => (m.tags && m.tags.length ? `${m.name} (${m.tags.join(', ')})` : m.name)).join('\n');
  }
  function normMembers(list) {
    if (!Array.isArray(list)) return [];
    const out = [], seen = {};
    list.forEach((m) => {
      let name = '', tags = [];
      if (typeof m === 'string') name = m.trim();
      else if (m && typeof m === 'object') {
        name = String(m.name || '').trim();
        tags = Array.isArray(m.tags) ? m.tags.map((t) => String(t == null ? '' : t).trim()).filter(Boolean) : [];
      }
      name = name.slice(0, 16);
      if (!name || seen[name]) return;
      seen[name] = 1;
      out.push({ name, tags: Array.from(new Set(tags)).slice(0, 4) });
    });
    return out.slice(0, MAX_MEMBERS);
  }

  /* 기본 예시 — 지금 명단(기본 가상 이름)을 정문·돌봄·늘봄·방과후로 나눠 넣는다 */
  function defaultData() {
    const src = (CT.getStudents ? CT.getStudents() : CT.DEFAULT_STUDENTS).map((n, i) => String(n == null ? '' : n).trim() || `학생${i + 1}`);
    const names = src.slice(0, MAX_MEMBERS);
    const n = names.length;
    const afterN = Math.min(4, Math.max(0, n - 8));
    const neulN = Math.min(3, Math.max(0, n - afterN - 5));
    const careN = Math.min(4, Math.max(0, n - afterN - neulN - 1));
    const gateN = Math.max(0, n - afterN - neulN - careN);
    const gate = names.slice(0, gateN).map((name) => ({ name, tags: [] }));
    const care = names.slice(gateN, gateN + careN).map((name) => ({ name, tags: [] }));
    const neul = names.slice(gateN + careN, gateN + careN + neulN).map((name) => ({ name, tags: [] }));
    const after = names.slice(gateN + careN + neulN).map((name, i) => ({ name, tags: i < AFTER_TAGS.length ? AFTER_TAGS[i].slice() : [] }));
    const one = { gate, care, neulbom: neul, after };
    const days = {};
    DAYS.forEach((d) => { days[d.key] = clone(one); });
    return { methods: clone(DEFAULT_METHODS), days, greeting: DEFAULT_GREETING, prep: DEFAULT_PREP.slice() };
  }

  function normalize(saved) {
    const def = defaultData();
    if (!saved || typeof saved !== 'object') return def;
    const methods = [], seenIds = {};
    (Array.isArray(saved.methods) ? saved.methods : []).forEach((m) => {
      if (!m || typeof m !== 'object') return;
      let id = String(m.id || '').trim().slice(0, 24) || ('m' + (methods.length + 1));
      while (seenIds[id]) id += 'x';
      seenIds[id] = 1;
      if (methods.length >= MAX_METHODS) return;
      methods.push({
        id,
        label: cleanLine(m.label, 14) || '하교 방법',
        emoji: String(m.emoji || '').trim().slice(0, 4) || '📌',
        color: /^#[0-9a-fA-F]{6}$/.test(String(m.color || '')) ? m.color : COLORS[methods.length % COLORS.length]
      });
    });
    if (!methods.length) methods.push(...clone(DEFAULT_METHODS));
    const days = {};
    DAYS.forEach((dk) => {
      const src = saved.days && saved.days[dk.key] && typeof saved.days[dk.key] === 'object' ? saved.days[dk.key] : null;
      days[dk.key] = {};
      methods.forEach((m) => { days[dk.key][m.id] = src ? normMembers(src[m.id]) : (def.days[dk.key][m.id] ? clone(def.days[dk.key][m.id]) : []); });
    });
    /* v1.6.0 r6: 저장된 문구가 빈 문자열이면 ‘비움(= 화면에서 숨김)’ 으로 존중한다. greeting 키가 아예 없을 때만 기본값 */
    const greeting = (saved.greeting === undefined) ? def.greeting : cleanLine(saved.greeting, 80);
    let prep;
    if (Array.isArray(saved.prep)) prep = saved.prep.map((t) => cleanLine(t, 24)).filter(Boolean).slice(0, MAX_PREP);
    else prep = def.prep.slice();
    return { methods, days, greeting, prep };
  }

  function load() {
    const saved = CT.store.get(STORE, null);
    if (saved && typeof saved === 'object') { S.data = normalize(saved); S.fresh = false; }
    else { S.data = defaultData(); S.fresh = true; }          // 아직 편집 전 — 지금 학생 명단으로 기본 예시를 만든다
  }
  /* 저장 전이면 학생 명단이 바뀔 때마다 기본 예시를 지금 명단으로 다시 만든다 */
  function syncFresh() { if (S.fresh) S.data = defaultData(); }
  function save() { S.fresh = false; CT.store.set(STORE, S.data); }
  let saveTimer = 0;
  function saveSoon() { clearTimeout(saveTimer); saveTimer = setTimeout(save, 220); }
  function flushSave() { clearTimeout(saveTimer); save(); }
  /* 설정에서 바꾼 내용을 저장하고 화면에도 바로 반영 */
  function commit() { clearTimeout(saveTimer); save(); if (S.visible) render(); }

  /* ── 화면 → 하교 ── */
  let els = {};
  function build() {
    if (els.cards) return;
    els = {
      date: $('#shDate'), note: $('#shNote'), days: $('#shDays'), greet: $('#shGreet'),
      cards: $('#shCards'), prep: $('#shPrep')
    };
  }

  function renderDays() {
    if (!els.days) return;
    const tKey = todayDayKey();
    els.days.innerHTML = DAYS.map((d) =>
      `<button type="button" role="tab" data-dday="${d.key}" class="${d.key === S.day ? 'on' : ''}${d.key === tKey ? ' today' : ''}" aria-selected="${d.key === S.day}" title="${d.full} 하교 안내">${d.label}</button>`).join('');
    if (els.note) {
      const dow = new Date().getDay();
      const weekend = dow === 0 || dow === 6;
      els.note.hidden = !weekend || S.day !== 'mon';
      els.note.textContent = weekend ? '주말 · 월요일 미리보기' : '';
    }
  }
  function renderDate() {
    if (!els.date) return;
    const now = new Date();
    els.date.textContent = `${now.getMonth() + 1}월 ${now.getDate()}일 ${CT.WEEK_FULL[now.getDay()]}`;
  }
  function renderGreet() {
    if (!els.greet) return;
    if (document.activeElement === els.greet) return;
    const g = cleanLine(S.data.greeting, 80);
    /* 비워 두면 화면 → 하교 에서 인사 문구를 숨긴다 (설정에서 다시 넣거나 기본값 버튼) */
    els.greet.hidden = !g;
    if (!g) { if (els.greet.textContent) els.greet.textContent = ''; return; }
    if (els.greet.textContent !== g) els.greet.textContent = g;
  }
  function renderCards() {
    if (!els.cards) return;
    const D = S.data;
    const day = D.days[S.day] || {};
    const cards = D.methods.map((m) => ({ m, members: day[m.id] || [] })).filter((x) => x.members.length > 0);
    if (!cards.length) {
      els.cards.style.setProperty('--cols', 1);
      els.cards.innerHTML = '<div class="sh-empty">아직 하교 명단이 없어요<br><span>⚙️ 설정 → 🎒 하교 에서 학생 이름을 넣어 주세요</span></div>';
      return;
    }
    const n = cards.length;
    els.cards.style.setProperty('--cols', n === 1 ? 1 : n <= 4 ? 2 : 3);
    els.cards.innerHTML = cards.map(({ m, members }) => {
      const tags = [];
      members.forEach((s) => (s.tags || []).forEach((t) => { if (tags.indexOf(t) < 0) tags.push(t); }));
      return `<div class="sh-card" style="--c:${m.color};--c-soft:${hexA(m.color, .13)};--c-line:${hexA(m.color, .42)}">` +
        `<div class="sh-card-head">` +
          `<span class="sh-badge"><i aria-hidden="true">${CT.esc(m.emoji)}</i><b>${CT.esc(m.label)}</b></span>` +
          `<span class="sh-count">${members.length}명</span>` +
        `</div>` +
        `<div class="sh-names">${members.map((s) => `<span class="sh-name">${CT.esc(s.name)}</span>`).join('')}</div>` +
        (tags.length ? `<div class="sh-tags">${tags.map((t) => `<span class="sh-tag">${CT.esc(t)}</span>`).join('')}</div>` : '') +
      `</div>`;
    }).join('');
  }
  function renderPrep() {
    if (!els.prep) return;
    const p = S.data.prep;
    els.prep.innerHTML = p.map((t, i) =>
      `<span class="sh-prep-item">` +
        `<b class="sh-prep-n">${i + 1}</b>` +
        `<span class="sh-prep-t" contenteditable="true" spellcheck="false" role="textbox" aria-label="${i + 1}번 준비물 (눌러서 고치기)" data-pi="${i}" data-ph="준비물">${CT.esc(t)}</span>` +
        `<button class="sh-prep-x" type="button" data-pdel="${i}" title="이 준비물 빼기" aria-label="이 준비물 빼기">×</button>` +
      `</span>`).join('') +
      (p.length < MAX_PREP ? `<button class="sh-prep-add" type="button" id="shPrepAdd" title="준비물 추가">＋ 준비물</button>` : '');
  }
  function render() {
    build();
    if (!S.data) load();
    syncFresh();
    if (!S.day) S.day = todayDayKey();
    renderDate(); renderDays(); renderGreet(); renderCards(); renderPrep();
  }

  /* ── 문구 바로 고치기 (인사 · 준비물) ── */
  function onGreetInput() {
    if (!els.greet) return;
    S.data.greeting = cleanLine(els.greet.textContent, 80);
    saveSoon();
  }
  function onGreetBlur() {
    if (!els.greet) return;
    const v = cleanLine(els.greet.textContent, 80);
    S.data.greeting = v; flushSave();
    if (els.greet.textContent !== v) els.greet.textContent = v;
    els.greet.hidden = !v;   // 다 지우고 나가면 인사 문구를 숨긴다
  }
  function onPrepInput(e) {
    const el = e.target.closest ? e.target.closest('.sh-prep-t') : null;
    if (!el) return;
    const i = Number(el.dataset.pi);
    if (!(i >= 0 && i < S.data.prep.length)) return;
    S.data.prep[i] = cleanLine(el.textContent, 24);
    saveSoon();
  }
  function onPrepBlur(e) {
    const el = e.target.closest ? e.target.closest('.sh-prep-t') : null;
    if (!el) return;
    const i = Number(el.dataset.pi);
    if (!(i >= 0 && i < S.data.prep.length)) return;
    const v = cleanLine(el.textContent, 24);
    S.data.prep[i] = v; flushSave();
    if (el.textContent !== v) el.textContent = v;
  }
  function prepKey(e) {
    const el = e.target.closest ? e.target.closest('.sh-prep-t') : null;
    if (el && e.key === 'Enter' && !e.isComposing) { e.preventDefault(); el.blur(); }
  }
  function plainPaste(e) {
    const el = e.target.closest ? e.target.closest('#shGreet, .sh-prep-t') : null;
    if (!el) return;
    e.preventDefault();
    const txt = cleanLine((e.clipboardData || window.clipboardData).getData('text'), 80);
    try { document.execCommand('insertText', false, txt); } catch (err) { el.textContent = cleanLine(el.textContent + txt, 80); }
  }

  function init() {
    build();
    load();
    if (els.days) els.days.addEventListener('click', (e) => {
      const b = e.target.closest('[data-dday]'); if (!b) return;
      if (b.dataset.dday === S.day) return;
      S.day = b.dataset.dday; CT.audio.tick();
      renderDays(); renderCards();
    });
    if (els.greet) {
      els.greet.addEventListener('input', onGreetInput);
      els.greet.addEventListener('focusout', onGreetBlur);
      els.greet.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); els.greet.blur(); } });
    }
    if (els.prep) {
      els.prep.addEventListener('input', onPrepInput);
      els.prep.addEventListener('focusout', onPrepBlur);
      els.prep.addEventListener('keydown', prepKey);
      els.prep.addEventListener('click', (e) => {
        const x = e.target.closest('[data-pdel]');
        if (x) {
          const i = Number(x.dataset.pdel);
          if (i >= 0 && i < S.data.prep.length) { S.data.prep.splice(i, 1); save(); renderPrep(); CT.audio.tick(); }
          return;
        }
        if (e.target.closest('#shPrepAdd')) {
          if (S.data.prep.length >= MAX_PREP) return;
          S.data.prep.push(''); save(); renderPrep(); CT.audio.tick();
          const list = els.prep.querySelectorAll('.sh-prep-t');
          const last = list[list.length - 1];
          if (last) last.focus();
        }
      });
    }
    if (els.greet && els.prep) {
      const host = $('#tab-screen');
      if (host) host.addEventListener('paste', plainPaste);
    }
  }

  function onShow() {
    build();
    if (!S.data) load();
    S.visible = true;
    S.day = todayDayKey();          // 화면을 열 때마다 오늘 요일(주말이면 월요일)부터
    render();
    clearInterval(S.dateTimer);
    S.dateTimer = setInterval(renderDate, 30000);
  }
  function onHide() {
    S.visible = false;
    clearInterval(S.dateTimer); S.dateTimer = 0;
    /* 편집 중이던 문구는 예약된 저장(saveSoon)이 그대로 마저 저장한다 — 저장 전 기본 예시는 굳이 저장하지 않는다 */
  }

  CT.dismiss = {
    init, onShow, onHide, commit, render,
    todayKey: todayDayKey, dayFull, DEFAULT_GREETING,
    util: { DAYS, COLORS, parseMembersText, membersToText, normMembers, hexA, defaultData },
    get data() { if (!S.data) load(); syncFresh(); return S.data; },
    get day() { return S.day; },
    MAX_PREP, MAX_METHODS, MAX_MEMBERS,
    debug: S
  };
})();
