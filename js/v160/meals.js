/* ═══ 🍱 급식 — NEIS(교육정보 개방 포털) 급식식단정보 · 학교 검색 (v1.6.0) ═══
   · 설정 → 급식 에서 학교를 고르면 오늘(또는 다음 평일) 중식 메뉴를 자동으로 불러온다.
   · NEIS 오픈 API(open.neis.go.kr) — 인증키 없이도 공개 호출이 되고, 키를 넣으면 정식 키로 부른다.
   · 인증키·학교 정보는 이 기기 브라우저(localStorage: ct_meals_v1)에만 저장한다. 코드에 하드코딩하지 않는다.
   · 학급일지와 연동하지 않는 독립 구현. */
(function () {
  const CT = window.CT;
  const STORE = 'ct_meals_v1';
  const BASE = 'https://open.neis.go.kr/hub';
  const FRESH_MS = 10 * 60 * 1000;        // 같은 날짜 급식 결과를 다시 부르지 않는 시간
  const MAX_WEEKDAYS = 7;                 // 오늘부터 다음 평일 최대 7일까지 살펴본다 (주말·휴교일은 건너뜀)
  const S = { cfg: { key: '', school: null }, cache: {}, cur: { status: 'noschool' }, listeners: [], token: 0 };

  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function esc(s) { return CT.esc(s); }

  /* ── 저장된 학교·키 (이 기기 전용) ── */
  function normSchool(v) {
    if (!v || typeof v !== 'object') return null;
    const name = String(v.name || '').trim().slice(0, 40);
    const office = String(v.office || '').trim().slice(0, 12);
    const code = String(v.code || '').trim().slice(0, 12);
    if (!name || !office || !code) return null;
    return { name, office, officeName: String(v.officeName || '').trim().slice(0, 30), code, addr: String(v.addr || '').trim().slice(0, 80) };
  }
  function loadCfg() {
    const sv = CT.store.get(STORE, null);
    if (sv && typeof sv === 'object') {
      S.cfg.key = typeof sv.key === 'string' ? sv.key.trim().slice(0, 200) : '';
      S.cfg.school = normSchool(sv.school);
    }
  }
  function saveCfg() { CT.store.set(STORE, { key: S.cfg.key, school: S.cfg.school }); }

  function notify() {
    S.listeners.forEach((fn) => { try { fn(S.cur); } catch (e) {} });
  }
  function setCur(c) { S.cur = c; notify(); }

  /* ── 응답 파싱 ── */
  /* "현미밥 <br/>두부명란젓찌개 (5)<br/>닭갈비볶음 (2.5.6.12.13.15.16)" → [{name:'두부명란젓찌개', codes:[5]}, …] */
  function parseDishes(raw) {
    return String(raw || '').replace(/<br\s*\/?>/gi, '\n').split(/\r?\n/).map((s) => s.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()).filter(Boolean).map((line) => {
      const codes = [];
      const tail = /^(.*?)\s*[（(]([\d.\s]{1,60})[)）]\s*$/.exec(line);
      let name = line;
      if (tail && tail[1].trim()) {
        name = tail[1].trim();
        tail[2].split(/[.\s]+/).forEach((t) => { const n = parseInt(t, 10); if (n >= 1 && n <= 19 && codes.indexOf(n) < 0) codes.push(n); });
      }
      name = name.replace(/[*※]+/g, ' ').replace(/\s+/g, ' ').trim();
      return { name, codes };
    }).filter((d) => d.name);
  }
  function rowsOf(j, key) {
    const arr = j && j[key];
    if (!Array.isArray(arr)) return null;
    let rows = [];
    arr.forEach((sec) => { if (sec && Array.isArray(sec.row)) rows = sec.row; });
    return rows;
  }
  function resultOf(j) { return { code: (j && j.RESULT && j.RESULT.CODE) || '', msg: (j && j.RESULT && j.RESULT.MESSAGE) || '' }; }

  function keyQuery() { return S.cfg.key ? '&KEY=' + encodeURIComponent(S.cfg.key) : ''; }
  function ymdOf(d) { return `${d.getFullYear()}${CT.pad2(d.getMonth() + 1)}${CT.pad2(d.getDate())}`; }
  function dateOfYmd(ymd) { return new Date(Number(ymd.slice(0, 4)), Number(ymd.slice(4, 6)) - 1, Number(ymd.slice(6, 8))); }
  function curFrom(ymd, r, todayYmd) {
    const d = dateOfYmd(ymd);
    return {
      status: 'ok', ymd, isToday: ymd === todayYmd,
      dateLabel: `${d.getMonth() + 1}월 ${d.getDate()}일 (${CT.WEEK_SHORT[d.getDay()]})`,
      dishes: r.dishes || [],
      kcal: String(r.kcal || '').replace(/\s*Kcal/i, ' kcal').trim()
    };
  }

  /* 하루치 중식 — { state:'ok'|'none'|'error', dishes?, kcal?, msg? } */
  async function fetchDay(ymd) {
    const sc = S.cfg.school;
    if (!sc) return { state: 'none' };
    const url = `${BASE}/mealServiceDietInfo?Type=json&pIndex=1&pSize=10` +
      `&ATPT_OFCDC_SC_CODE=${encodeURIComponent(sc.office)}&SD_SCHUL_CODE=${encodeURIComponent(sc.code)}&MLSV_YMD=${ymd}${keyQuery()}`;
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) return { state: 'error', msg: 'NEIS 서버에 연결하지 못했어요 (' + res.status + ')' };
    const j = await res.json();
    const rows = rowsOf(j, 'mealServiceDietInfo');
    if (rows) {
      const row = rows.find((r) => String(r.MMEAL_SC_NM || '') === '중식') || rows[0];
      if (!row) return { state: 'none' };
      const dishes = parseDishes(row.DDISH_NM);
      if (!dishes.length) return { state: 'none' };
      return { state: 'ok', dishes, kcal: String(row.CAL_INFO || '').trim() };
    }
    const res0 = resultOf(j);
    if (res0.code === 'INFO-200') return { state: 'none' };
    if (/^ERROR-3(00|01|33|36|37|38)$/.test(res0.code)) {
      return { state: 'error', msg: 'NEIS 인증키를 확인해 주세요' + (res0.msg ? ' (' + res0.msg + ')' : '') };
    }
    return { state: 'error', msg: res0.msg || '급식 정보를 읽지 못했어요' };
  }

  /* 오늘(또는 다음 평일) 급식 불러오기 — force = 캐시를 무시하고 새로 부름 */
  async function load(force) {
    const sc = S.cfg.school;
    if (!sc || !sc.office || !sc.code) { S.token++; setCur({ status: 'noschool' }); return S.cur; }
    const token = ++S.token;
    const now = new Date(); now.setHours(0, 0, 0, 0);
    const todayYmd = ymdOf(now);
    const cands = [];
    for (let i = 0; i < 20 && cands.length < MAX_WEEKDAYS; i++) {
      const d = new Date(now.getTime()); d.setDate(d.getDate() + i);
      const dow = d.getDay();
      if (dow === 0 || dow === 6) continue;
      cands.push(ymdOf(d));
    }
    /* 캐시에 답이 있으면 바로 — 없으면 '불러오는 중' */
    if (!force) {
      for (const k of cands) {
        const c = S.cache[k];
        if (c && c.at && Date.now() - c.at < FRESH_MS) {
          if (c.state === 'ok') { setCur(curFrom(k, c, todayYmd)); return S.cur; }
          if (c.state === 'none') continue;
        }
        break;
      }
    }
    if (S.cur.status !== 'ok') setCur({ status: 'loading' });
    for (const k of cands) {
      let r = !force ? S.cache[k] : null;
      const fresh = r && r.at && Date.now() - r.at < FRESH_MS;
      if (!fresh || r.state === 'error') {
        try { r = await fetchDay(k); r.at = Date.now(); }
        catch (e) { r = { state: 'error', msg: '인터넷 연결을 확인해 주세요', at: Date.now() }; }
        S.cache[k] = r;
      }
      if (token !== S.token) return S.cur;      // 그사이 학교가 바뀌었으면 버린다
      if (r.state === 'ok') { setCur(curFrom(k, r, todayYmd)); return S.cur; }
      if (r.state === 'error') { setCur({ status: 'error', msg: r.msg || '급식을 불러오지 못했어요' }); return S.cur; }
    }
    setCur({ status: 'none', msg: '앞으로 2주 안에는 급식 정보가 없어요' });
    return S.cur;
  }

  /* ── 설정 → 급식: 학교 검색·선택·키 ── */
  async function searchSchools(q) {
    q = String(q || '').trim();
    if (!q) return { ok: false, msg: '학교 이름을 넣고 검색해 주세요' };
    const url = `${BASE}/schoolInfo?Type=json&pIndex=1&pSize=30&SCHUL_NM=${encodeURIComponent(q)}${keyQuery()}`;
    try {
      const res = await fetch(url, { cache: 'no-store' });
      const j = await res.json();
      const rows = rowsOf(j, 'schoolInfo');
      const res0 = resultOf(j);
      if (!rows) return { ok: false, msg: res0.code === 'INFO-200' ? '검색 결과가 없어요 · 학교 이름을 조금 더 넣어 보세요' : ('학교를 찾지 못했어요' + (res0.msg ? ' (' + res0.msg + ')' : '')) };
      const list = rows.map((r) => ({
        name: String(r.SCHUL_NM || '').trim(), office: String(r.ATPT_OFCDC_SC_CODE || '').trim(),
        officeName: String(r.ATPT_OFCDC_SC_NM || '').trim(), code: String(r.SD_SCHUL_CODE || '').trim(),
        addr: String(r.ORG_RDNMA || '').trim(), kind: String(r.SCHUL_KND_SC_NM || '').trim()
      })).filter((r) => r.name && r.office && r.code);
      if (!list.length) return { ok: false, msg: '검색 결과가 없어요 · 학교 이름을 조금 더 넣어 보세요' };
      return { ok: true, rows: list };
    } catch (e) {
      return { ok: false, msg: '학교를 찾지 못했어요 · 인터넷 연결을 확인해 주세요' };
    }
  }
  function setSchool(row) {
    const sc = normSchool(row);
    if (!sc) return false;
    S.cfg.school = sc; saveCfg(); S.cache = {};
    load(true);
    return true;
  }
  function clearSchool() { S.cfg.school = null; saveCfg(); S.cache = {}; S.token++; setCur({ status: 'noschool' }); }
  function setKey(v) {
    const k = String(v || '').trim().slice(0, 200);
    const changed = k !== S.cfg.key;
    S.cfg.key = k; saveCfg();
    if (changed) { S.cache = {}; if (S.cfg.school) load(true); }
    return changed;
  }

  function init() {
    loadCfg();
    if (S.cfg.school) load(false);
  }
  function onUpdate(fn) { if (typeof fn === 'function') S.listeners.push(fn); }

  CT.meals = {
    init, load, refresh: () => load(true), state: () => S.cur, onUpdate,
    cfg: () => clone(S.cfg), searchSchools, setSchool, clearSchool, setKey,
    parseDishes, debug: S
  };
})();
