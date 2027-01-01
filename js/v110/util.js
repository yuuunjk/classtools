/* ═══ 교실 도구 · 공용 유틸 ═══ */
(function () {
  const CT = (window.CT = window.CT || {});
  CT.$ = (sel, root) => (root || document).querySelector(sel);
  CT.$$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  CT.store = {
    get(key, def) {
      try { const v = localStorage.getItem(key); return v == null ? def : JSON.parse(v); } catch (e) { return def; }
    },
    set(key, val) {
      try { localStorage.setItem(key, JSON.stringify(val)); return true; } catch (e) { return false; }
    },
    del(key) { try { localStorage.removeItem(key); } catch (e) {} }
  };

  CT.pad2 = (n) => String(n).padStart(2, '0');
  CT.WEEK_FULL = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'];
  CT.WEEK_SHORT = ['일', '월', '화', '수', '목', '금', '토'];
  CT.fmtNoticeDate = (d) => `${d.getMonth() + 1}월 ${d.getDate()}일 (${CT.WEEK_FULL[d.getDay()]})`;
  CT.fmtHeaderDate = (d) => `${d.getMonth() + 1}월 ${d.getDate()}일 (${CT.WEEK_SHORT[d.getDay()]})`;
  CT.dateKey = (d) => `${d.getFullYear()}-${CT.pad2(d.getMonth() + 1)}-${CT.pad2(d.getDate())}`;
  CT.parseDateKey = (key) => { const p = String(key).split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); };
  CT.addDays = (key, n) => { const d = CT.parseDateKey(key); d.setDate(d.getDate() + n); return CT.dateKey(d); };
  CT.todayKey = () => CT.dateKey(new Date());

  CT.esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  CT.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  CT.rand = (a, b) => a + Math.random() * (b - a);
  CT.randInt = (a, b) => Math.floor(CT.rand(a, b + 1));
  CT.shuffle = (arr) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  CT.debounce = (fn, ms) => { let t; return function (...a) { clearTimeout(t); t = setTimeout(() => fn.apply(this, a), ms); }; };
  CT.uid = () => Math.random().toString(36).slice(2, 9);

  /* 기본 가상 학생 명단 (실제 인물 정보 아님) — 남 12 · 여 12 */
  CT.DEFAULT_STUDENTS = ['민준', '서연', '지호', '하은', '도윤', '채원', '예준', '수아', '건우', '유나', '시우', '지아',
    '준서', '하린', '연우', '소울', '도현', '예린', '우진', '나윤', '현우', '서아', '지민', '하율'];
  CT.DEFAULT_GENDERS = ['M', 'F', 'M', 'F', 'M', 'F', 'M', 'F', 'M', 'F', 'M', 'F',
    'M', 'F', 'M', 'F', 'M', 'F', 'M', 'F', 'M', 'F', 'M', 'F'];

  CT.getStudents = function () {
    const saved = CT.store.get('ct_students_v1', null);
    if (Array.isArray(saved) && saved.length) return saved.map((n) => String(n == null ? '' : n));
    return CT.DEFAULT_STUDENTS.slice();
  };
  /* 성별('M' 남 / 'F' 여 / null 미정) — 명단과 같은 순서 */
  CT.getGenders = function () {
    const stus = CT.getStudents();
    const saved = CT.store.get('ct_genders_v1', null);
    if (Array.isArray(saved)) return stus.map((_, i) => (saved[i] === 'M' || saved[i] === 'F') ? saved[i] : null);
    const def = CT.DEFAULT_STUDENTS;
    const same = stus.length === def.length && stus.every((n, i) => n === def[i]);
    return same ? CT.DEFAULT_GENDERS.slice() : stus.map(() => null);
  };
  CT.setGenders = function (list) {
    CT.store.set('ct_genders_v1', (list || []).map((g) => (g === 'M' || g === 'F') ? g : null));
  };
  CT.setStudents = function (list, genders) {
    CT.store.set('ct_students_v1', list);
    if (Array.isArray(genders)) CT.setGenders(list.map((_, i) => genders[i]));
    else {
      const cur = CT.getGenders();
      CT.setGenders(list.map((_, i) => cur[i] || null));
    }
    if (CT.checklist) CT.checklist.onRosterChange();
    if (CT.picker) CT.picker.onRosterChange();
  };
  CT.studentLabel = function (i, name) {
    return name && name.trim() ? name.trim() : `학생${i + 1}`;
  };
  CT.getClass = function () { return CT.store.get('ct_class_v1', '6학년 2반') || '6학년 2반'; };
  CT.getNumOnly = function () { return !!CT.store.get('ct_numonly_v1', false); };

  CT.getGroups = function () {
    const def = { count: 6, list: [] };
    const g = CT.store.get('ct_groups_v1', null) || def;
    const count = CT.clamp(Number(g.count) || 6, 2, 8);
    const defaults = ['turtle', 'rabbit', 'fox', 'dog', 'cat', 'penguin', 'sports', 'mini'];
    const list = [];
    for (let i = 0; i < 8; i++) {
      const old = (g.list || [])[i];
      list.push({
        name: (old && typeof old.name === 'string' && old.name.trim()) ? old.name.slice(0, 10) : `${i + 1}모둠`,
        charId: (old && old.charId && CT.sprites && CT.sprites.byId[old.charId]) ? old.charId : defaults[i]
      });
    }
    return { count, list };
  };
  CT.saveGroups = function (g) {
    g.count = CT.clamp(Number(g.count) || 6, 2, 8);
    CT.store.set('ct_groups_v1', g);
  };

  /* ─── 토스트 ─── */
  CT.toast = function (msg, opts) {
    opts = opts || {};
    const root = CT.$('#toastRoot'); if (!root) return;
    const el = document.createElement('div');
    el.className = 'toast';
    el.innerHTML = CT.esc(msg) + (opts.actionLabel ? ` <button type="button">${CT.esc(opts.actionLabel)}</button>` : '');
    if (opts.actionLabel) {
      el.querySelector('button').addEventListener('click', () => { try { opts.onAction && opts.onAction(); } finally { el.remove(); } });
    }
    root.appendChild(el);
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 280); }, opts.dur || 2600);
  };

  /* ─── 모달 ─── */
  CT.openModal = function (html, cls) {
    const root = CT.$('#modalRoot');
    root.innerHTML = `<div class="modal-back"><div class="modal ${cls || ''}" role="dialog" aria-modal="true">${html}</div></div>`;
    root.classList.add('open');
    const back = root.querySelector('.modal-back');
    back.addEventListener('pointerdown', (e) => { if (e.target === back) CT.closeModal(); });
    return root.querySelector('.modal');
  };
  CT.closeModal = function () {
    const root = CT.$('#modalRoot');
    root.classList.remove('open'); root.innerHTML = '';
  };
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      const root = CT.$('#modalRoot');
      if (root && root.classList.contains('open')) { CT.closeModal(); }
    }
  });
  CT.confirm = function (title, desc, okLabel, danger) {
    return new Promise((resolve) => {
      const root = CT.$('#modalRoot');
      const prev = root.innerHTML; const wasOpen = root.classList.contains('open');
      const wrap = document.createElement('div');
      wrap.className = 'modal-back';
      wrap.innerHTML = `<div class="confirm-box"><div class="cm-t">${CT.esc(title)}</div><div class="cm-d">${CT.esc(desc || '')}</div>
        <div class="cm-btns"><button class="btn ghost" data-c="0">취소</button><button class="btn ${danger ? 'danger-btn' : 'primary'}" data-c="1" style="${danger ? 'background:#E05545;color:#fff;border:1.5px solid #C94335' : ''}">${CT.esc(okLabel || '확인')}</button></div></div>`;
      root.appendChild(wrap);
      root.classList.add('open');
      const done = (v) => { wrap.remove(); if (!wasOpen) { root.classList.remove('open'); root.innerHTML = prev; } resolve(v); };
      wrap.addEventListener('pointerdown', (e) => { if (e.target === wrap) done(false); });
      wrap.querySelector('[data-c="0"]').addEventListener('click', () => done(false));
      wrap.querySelector('[data-c="1"]').addEventListener('click', () => done(true));
    });
  };

  /* ─── 공용 색 팔레트 ─── */
  CT.NOTICE_COLORS = { white: '#FFF8E7', yellow: '#F7D964', pink: '#F7A6BC', mint: '#93E2BA' };
})();
