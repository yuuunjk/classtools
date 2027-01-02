/* ═══ ⚙️ 설정 — 👥 학생 명단 · 🎒 하교 · 🍱 급식 (v1.6.0) ═══
   · 학생 명단: 번호·이름·성별, 번호만 보기, 효과음 (이 기기에만 저장)
   · 하교: 하교 인사 문구(모든 요일 공용 · 기본값 `오늘도 수고했어요!` · 비우면 화면에서 숨김)
          + 월~금 요일별 하교 방법(정문·돌봄교실·늘봄교실·방과후교실 + 추가/이름·아이콘·색·삭제)과
          학생 명단·세부 태그 편집 — 바로 저장되고 화면 → 하교 에 즉시 반영
   · 급식: NEIS 학교 검색(교육청·학교 코드)과 NEIS API 키(선택) — 바로 저장, 오늘 급식을 미리 보여 준다 */
(function () {
  const CT = window.CT;
  let work = { names: [], genders: [] };
  let modalEl = null, dDay = null, sTab = 'students';
  let mResults = null, mSearchQ = '', mSearchMsg = '';

  /* 한 줄 = '1 민준 남' · '민준 여' · '민준(남)' 등 — 끝의 남/여 토큰을 성별로 파싱 */
  function parseRows(text) {
    const lines = String(text || '').replace(/\r/g, '').split('\n');
    while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
    while (lines.length && !lines[0].trim()) lines.shift();
    return lines.slice(0, 40).map((ln) => {
      let t = ln.replace(/^\s*\d+\s*[\.\)\:]?\s*/, '').trim();
      let gender = null;
      const m = t.match(/[\s(\[]*(남자|남|여자|여|male|female|m|f)[\s)\]]*$/i);
      if (m && m.index > 0) {
        const tok = m[1].toLowerCase();
        gender = (tok === '남' || tok === '남자' || tok === 'm' || tok === 'male') ? 'M' : 'F';
        t = t.slice(0, m.index).trim();
      }
      return { name: t, gender };
    });
  }
  function rowsToText(rows) {
    return rows.map((r, i) => `${i + 1} ${r.name}${r.gender === 'M' ? ' 남' : r.gender === 'F' ? ' 여' : ''}`.trim()).join('\n');
  }

  function renderGenderChips(modal) {
    const box = modal.querySelector('#setGenderChips');
    if (!box) return;
    box.innerHTML = work.names.map((n, i) => {
      const g = work.genders[i];
      return `<span class="sg-row"><b class="sg-num">${i + 1}</b><span class="sg-name">${CT.esc(n || '(이름 없음)')}</span><span class="sg-btns"><button type="button" class="${g === 'M' ? 'on m' : ''}" data-gi="${i}" data-g="M">남</button><button type="button" class="${g === 'F' ? 'on f' : ''}" data-gi="${i}" data-g="F">여</button></span></span>`;
    }).join('');
  }
  function redraw(modal) {
    modal.querySelector('#setStuCount').textContent = work.names.length;
    modal.querySelector('#setStuBadge').textContent = `학생 ${work.names.length}명`;
    modal.querySelector('#setNames').value = rowsToText(work.names.map((n, i) => ({ name: n, gender: work.genders[i] })));
    renderGenderChips(modal);
  }

  /* ═════════ 🎒 하교 설정 (요일별 하교 방법·학생 명단·태그) ═════════ */
  function membersText(list) { return CT.dismiss.util.membersToText(list); }
  function dismissBox() { return modalEl ? modalEl.querySelector('#setDismiss') : null; }

  function syncDismissCard(box, mid) {
    if (!box) return;
    const D = CT.dismiss.data;
    const card = Array.from(box.querySelectorAll('.sd-method')).find((c) => c.dataset.mid === mid);
    if (!card) return;
    const arr = (D.days[dDay] && D.days[dDay][mid]) || [];
    const names = arr.map((x) => x.name);
    const cnt = card.querySelector('.sd-cnt'); if (cnt) cnt.textContent = `${arr.length}명`;
    const ta = Array.from(card.querySelectorAll('.sd-members'))[0]; if (ta) ta.rows = Math.min(8, Math.max(2, arr.length + 1));
    card.querySelectorAll('[data-srname]').forEach((b) => {
      const on = names.indexOf(b.dataset.srname) >= 0;
      b.classList.toggle('on', on);
      b.textContent = (on ? '✓ ' : '') + b.dataset.srname;
    });
  }

  function renderDismissPane() {
    const box = dismissBox(); if (!box) return;
    const D = CT.dismiss.data;
    const U = CT.dismiss.util;
    if (!U.DAYS.some((d) => d.key === dDay)) dDay = CT.dismiss.todayKey();
    const day = D.days[dDay] || {};
    const roster = Array.from(new Set((CT.getStudents() || []).map((n, i) => String(n == null ? '' : n).trim() || `학생${i + 1}`)));
    box.innerHTML =
      `<div class="sd-greetbox">` +
        `<label class="sd-greetlbl" for="sdGreet">👋 하교 인사 문구 <span>모든 요일에 함께 써요 · 비워 두면 화면에서 숨겨요</span></label>` +
        `<div class="sd-greetrow">` +
          `<input class="set-input sd-greet-input" id="sdGreet" type="text" maxlength="80" value="${CT.esc(D.greeting || '')}" placeholder="${CT.esc(CT.dismiss.DEFAULT_GREETING)}" autocomplete="off" spellcheck="false" aria-label="하교 인사 문구">` +
          `<button type="button" class="mini-btn" id="sdGreetDefault" title="기본 인사 문구로 되돌려요">기본값</button>` +
        `</div>` +
      `</div>` +
      `<div class="sd-top">` +
        `<div class="seg sd-daytabs" id="sdDayTabs" role="tablist" aria-label="요일 선택">` +
          U.DAYS.map((d) => `<button type="button" role="tab" data-sday="${d.key}" class="${d.key === dDay ? 'on' : ''}" aria-selected="${d.key === dDay}">${d.label}요일</button>`).join('') +
        `</div>` +
        `<button type="button" class="mini-btn sd-copyday" id="sdCopyDay" title="이 요일의 하교 명단을 월~금 모두에 똑같이 복사해요">월~금 모두에 복사</button>` +
      `</div>` +
      `<div class="sd-hint">📅 <b>${CT.esc(CT.dismiss.dayFull(dDay))}</b> 하교 명단 — 학생 칩을 눌러 넣고 빼거나, 아래 칸에 직접 적어요. 이름 뒤 괄호에 태그를 붙이면 화면 카드 아래 태그 칩으로 보여요. <b>예: 한지호 (영어A, 미술)</b></div>` +
      `<div class="sd-list">` + D.methods.map((m) => {
        const members = day[m.id] || [];
        const names = members.map((x) => x.name);
        return `<div class="sd-method" data-mid="${CT.esc(m.id)}" style="--c:${m.color};--c-soft:${U.hexA(m.color, .15)};--c-line:${U.hexA(m.color, .48)}">` +
          `<div class="sd-mhead">` +
            `<input class="sd-emoji" data-sf="emoji" value="${CT.esc(m.emoji)}" maxlength="4" aria-label="${CT.esc(m.label)} 아이콘" title="아이콘 (이모지)">` +
            `<input class="sd-name" data-sf="label" value="${CT.esc(m.label)}" maxlength="14" aria-label="하교 방법 이름" placeholder="하교 방법 이름">` +
            `<div class="sd-colors" role="group" aria-label="배지 색">` + U.COLORS.map((c) => `<button type="button" data-scolor="${c}" class="${String(m.color).toLowerCase() === c.toLowerCase() ? 'on' : ''}" style="background:${c}" title="색 ${c}" aria-label="색 ${c}"></button>`).join('') + `</div>` +
            `<span class="sd-cnt">${members.length}명</span>` +
            `<button type="button" class="sd-del" data-sdelmethod="${CT.esc(m.id)}" title="이 하교 방법 지우기" aria-label="이 하교 방법 지우기">🗑</button>` +
          `</div>` +
          `<div class="sd-roster" aria-label="우리 반 학생 이름 칩">` + (roster.length
            ? roster.map((n) => `<button type="button" class="sd-rchip ${names.indexOf(n) >= 0 ? 'on' : ''}" data-srname="${CT.esc(n)}" data-srmid="${CT.esc(m.id)}">${names.indexOf(n) >= 0 ? '✓ ' : ''}${CT.esc(n)}</button>`).join('')
            : '<span class="sd-no">학생 명단이 비어 있어요 — 위 칸에 직접 이름을 적어 주세요</span>') + `</div>` +
          `<textarea class="sd-members" data-smtext="${CT.esc(m.id)}" rows="${Math.min(8, Math.max(2, members.length + 1))}" spellcheck="false" placeholder="한 줄에 한 명 · 한지호 (영어A, 미술)" aria-label="${CT.esc(m.label)} 학생 명단">${CT.esc(membersText(members))}</textarea>` +
        `</div>`;
      }).join('') + `</div>` +
      `<div class="sd-foot">` +
        `<button type="button" class="mini-btn amber" id="sdAddMethod">＋ 하교 방법 추가</button>` +
        `<span class="sd-hint" style="margin:0">방법은 최대 ${CT.dismiss.MAX_METHODS}개 · 학생이 0명인 방법은 화면 카드에 나오지 않아요</span>` +
      `</div>` +
      `<div class="sd-note">🔒 하교 명단·태그·문구는 이 기기 브라우저(localStorage)에만 저장돼요. 바꾸는 즉시 <b>화면 → 하교</b> 에 반영돼요.</div>`;
  }

  function onDismissPaneClick(e) {
    const box = dismissBox(); if (!box) return;
    const D = CT.dismiss.data;
    if (e.target.closest('#sdGreetDefault')) {
      D.greeting = CT.dismiss.DEFAULT_GREETING;
      CT.dismiss.commit();
      const gi = box.querySelector('#sdGreet'); if (gi) gi.value = D.greeting;
      CT.audio.tick(); CT.toast('기본 인사 문구로 되돌렸어요');
      return;
    }
    const dayBtn = e.target.closest('[data-sday]');
    if (dayBtn) { dDay = dayBtn.dataset.sday; CT.audio.tick(); renderDismissPane(); return; }
    if (e.target.closest('#sdCopyDay')) {
      const name = CT.dismiss.dayFull(dDay);
      CT.confirm('월~금 모두에 복사할까요?', `${name} 하교 명단을 다른 요일에도 똑같이 넣어요. 다른 요일에 적어 둔 명단은 바뀌어요.`, '복사', false).then((ok) => {
        if (!ok) return;
        const src = JSON.parse(JSON.stringify(D.days[dDay] || {}));
        CT.dismiss.util.DAYS.forEach((d) => { if (d.key !== dDay) D.days[d.key] = JSON.parse(JSON.stringify(src)); });
        CT.dismiss.commit(); renderDismissPane(); CT.audio.pop(); CT.toast(`${name} 명단을 월~금 모두에 복사했어요`);
      });
      return;
    }
    const colorBtn = e.target.closest('[data-scolor]');
    if (colorBtn) {
      const card = colorBtn.closest('.sd-method'); const m = D.methods.find((x) => x.id === card.dataset.mid);
      if (m) { m.color = colorBtn.dataset.scolor; CT.audio.tick(); CT.dismiss.commit(); renderDismissPane(); }
      return;
    }
    const delBtn = e.target.closest('[data-sdelmethod]');
    if (delBtn) {
      const mid = delBtn.dataset.sdelmethod;
      const m = D.methods.find((x) => x.id === mid); if (!m) return;
      CT.confirm('하교 방법을 지울까요?', `‘${m.label}’과(와) 그 안에 있던 학생 명단이 월~금 모두에서 빠져요.`, '지우기', true).then((ok) => {
        if (!ok) return;
        const i = D.methods.findIndex((x) => x.id === mid); if (i >= 0) D.methods.splice(i, 1);
        CT.dismiss.util.DAYS.forEach((d) => { if (D.days[d.key]) delete D.days[d.key][mid]; });
        CT.dismiss.commit(); renderDismissPane(); CT.audio.pop();
      });
      return;
    }
    if (e.target.closest('#sdAddMethod')) {
      if (D.methods.length >= CT.dismiss.MAX_METHODS) { CT.toast(`하교 방법은 최대 ${CT.dismiss.MAX_METHODS}개까지 넣을 수 있어요`); return; }
      const id = 'm' + CT.uid();
      D.methods.push({ id, label: '새 하교 방법', emoji: '🚌', color: CT.dismiss.util.COLORS[D.methods.length % CT.dismiss.util.COLORS.length] });
      CT.dismiss.util.DAYS.forEach((d) => { D.days[d.key][id] = []; });
      CT.audio.tick(); CT.dismiss.commit(); renderDismissPane();
      const inp = Array.from(box.querySelectorAll('.sd-method')).find((c) => c.dataset.mid === id);
      const nameIn = inp && inp.querySelector('.sd-name'); if (nameIn) { nameIn.focus(); nameIn.select(); }
      return;
    }
    const chip = e.target.closest('[data-srname]');
    if (chip) {
      const mid = chip.dataset.srmid, name = chip.dataset.srname;
      if (!D.days[dDay]) return;
      const arr = D.days[dDay][mid] || (D.days[dDay][mid] = []);
      const i = arr.findIndex((x) => x.name === name);
      if (i >= 0) arr.splice(i, 1);
      else {
        if (arr.length >= CT.dismiss.MAX_MEMBERS) { CT.toast(`한 방법에 ${CT.dismiss.MAX_MEMBERS}명까지 넣을 수 있어요`); return; }
        arr.push({ name, tags: [] });
      }
      CT.audio.tick(); CT.dismiss.commit();
      const ta = Array.from(box.querySelectorAll('.sd-members')).find((t) => t.dataset.smtext === mid);
      if (ta) ta.value = membersText(arr);
      syncDismissCard(box, mid);
    }
  }
  function onDismissPaneInput(e) {
    const D = CT.dismiss.data; if (!D) return;
    const t = e.target;
    if (t.id === 'sdGreet') {
      /* 입력 중에는 끝 공백을 지우지 않는다 — 띄어쓰기 중에 글자가 붙지 않게 */
      D.greeting = String(t.value == null ? '' : t.value).replace(/[\r\n]+/g, ' ').slice(0, 80);
      CT.dismiss.commit();
      return;
    }
    if (t.classList.contains('sd-name')) {
      const card = t.closest('.sd-method'); const m = D.methods.find((x) => x.id === card.dataset.mid);
      if (m) { m.label = String(t.value || '').trim().slice(0, 14); CT.dismiss.commit(); }
      return;
    }
    if (t.classList.contains('sd-emoji')) {
      const card = t.closest('.sd-method'); const m = D.methods.find((x) => x.id === card.dataset.mid);
      if (m) { m.emoji = String(t.value || '').trim().slice(0, 4) || '📌'; CT.dismiss.commit(); }
      return;
    }
    if (t.classList.contains('sd-members')) {
      const mid = t.dataset.smtext;
      if (!D.days[dDay]) return;
      D.days[dDay][mid] = CT.dismiss.util.parseMembersText(t.value);
      CT.dismiss.commit();
      syncDismissCard(dismissBox(), mid);
    }
  }
  function onDismissPaneFocusOut(e) {
    const t = e.target;
    if (t.id === 'sdGreet') {
      const D = CT.dismiss.data;
      const v = String(t.value == null ? '' : t.value).replace(/[\r\n]+/g, ' ').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
      D.greeting = v; if (t.value !== v) t.value = v;
      CT.dismiss.commit();
      return;
    }
    if (!t.classList || !t.classList.contains('sd-members')) return;
    const mid = t.dataset.smtext; const D = CT.dismiss.data; const arr = (D.days[dDay] && D.days[dDay][mid]) || [];
    const txt = membersText(arr);
    if (t.value !== txt) t.value = txt;
    CT.dismiss.commit();
    syncDismissCard(dismissBox(), mid);
  }

  /* ═════════ 🍱 급식 설정 (NEIS 학교 검색 · API 키) ═════════ */
  function mealsBox() { return modalEl ? modalEl.querySelector('#setMeals') : null; }

  function paintMealsPreview() {
    const pv = modalEl ? modalEl.querySelector('#smPreview') : null; if (!pv) return;
    const cfg = CT.meals.cfg();
    const st = CT.meals.state();
    let inner = '';
    if (!cfg.school || st.status === 'noschool') inner = '<div class="sm-pv-empty">학교를 고르면 오늘의 급식이 여기에 미리 보여요</div>';
    else if (st.status === 'loading') inner = '<div class="sm-pv-empty">급식을 불러오는 중…</div>';
    else if (st.status === 'ok') {
      inner = `<div class="sm-pv-head"><b>${st.isToday ? '오늘의 급식' : '다음 급식'}</b><span>${CT.esc(st.dateLabel || '')}</span>${st.kcal ? `<i>${CT.esc(st.kcal)}</i>` : ''}</div>` +
        `<div class="sm-pv-dish">${(st.dishes || []).map((d) => CT.esc(d.name) + (d.codes && d.codes.length ? ` <small>(${d.codes.join('.')})</small>` : '')).join(' · ')}</div>`;
    } else inner = `<div class="sm-pv-empty">${CT.esc(st.msg || '급식 정보가 없어요')}</div>`;
    pv.innerHTML = inner + `<div class="sm-pv-foot"><button type="button" class="mini-btn sm-pv-refresh" data-smrefresh ${st.status === 'loading' ? 'disabled' : ''}>↻ 새로고침</button></div>`;
  }

  function renderMealsPane() {
    const box = mealsBox(); if (!box) return;
    const cfg = CT.meals.cfg(); const sc = cfg.school;
    box.innerHTML =
      `<div class="sm-sec">🏫 우리 학교</div>` +
      (sc
        ? `<div class="sm-school"><span class="sm-school-ico" aria-hidden="true">🏫</span><div class="sm-school-tx"><b>${CT.esc(sc.name)}</b><span>${CT.esc([sc.officeName, sc.addr].filter(Boolean).join(' · '))}</span></div><button type="button" class="mini-btn" id="smClear" title="지정한 학교를 지워요">지우기</button></div>`
        : '<div class="sm-noschool">아직 학교를 정하지 않았어요 — 아래에서 학교를 찾아 눌러 주세요</div>') +
      `<div class="sm-search"><input class="set-input" id="smQuery" type="text" placeholder="학교 이름 검색 (예: 잠원초)" autocomplete="off" spellcheck="false" aria-label="학교 이름 검색" value="${CT.esc(mSearchQ)}"><button type="button" class="btn primary sm-go" id="smGo">🔍 검색</button></div>` +
      `<div class="sm-results" id="smResults">${mSearchMsg ? `<div class="sm-note">${CT.esc(mSearchMsg)}</div>` : ''}</div>` +
      `<div class="sm-sec">🍱 지금 급식 <span class="sub">NEIS 급식식단정보 · 중식</span></div>` +
      `<div class="sm-preview" id="smPreview"></div>` +
      `<div class="sm-sec">🔑 NEIS API 키 <span class="sub">선택 사항 · 없어도 불러와요</span></div>` +
      `<div class="sm-keyrow"><input class="set-input" id="smKey" type="text" autocomplete="off" spellcheck="false" placeholder="비워 두어도 오늘 급식은 불러와요" aria-label="NEIS API 키" value="${CT.esc(cfg.key || '')}"><button type="button" class="mini-btn" id="smKeySave">저장</button></div>` +
      `<div class="sd-hint" style="margin:2px 0 0">키 없이도 NEIS 공개 호출로 급식을 불러와요. 호출이 많을 때만 <b>open.neis.go.kr</b>에서 무료로 받은 인증키를 넣어 주세요. 키는 이 기기에만 저장되고 앱 코드에는 들어가지 않아요.</div>` +
      `<div class="sd-note">🔒 학교·인증키는 이 기기 브라우저(localStorage)에만 저장돼요. 학교를 고르면 <b>화면 → 점심</b> 에 오늘의 급식이 바로 나와요.</div>`;
    if (mResults && mResults.length) {
      box.querySelector('#smResults').innerHTML = mResults.slice(0, 20).map((r, i) =>
        `<button type="button" class="sm-row${sc && sc.office === r.office && sc.code === r.code ? ' on' : ''}" data-school-idx="${i}"><b>${CT.esc(r.name)}</b><span>${CT.esc([r.kind, r.officeName, r.addr].filter(Boolean).join(' · '))}</span></button>`).join('');
    }
    paintMealsPreview();
  }

  async function doSchoolSearch() {
    const box = mealsBox(); if (!box) return;
    const qEl = box.querySelector('#smQuery'); if (!qEl) return;
    const q = qEl.value.trim(); mSearchQ = q;
    const resBox = box.querySelector('#smResults');
    if (!q) { mResults = null; mSearchMsg = '학교 이름을 넣고 검색해 주세요 (예: 잠원초)'; resBox.innerHTML = `<div class="sm-note">${CT.esc(mSearchMsg)}</div>`; qEl.focus(); return; }
    mResults = null; mSearchMsg = ''; resBox.innerHTML = '<div class="sm-note">찾는 중…</div>';
    const res = await CT.meals.searchSchools(q);
    if (!mealsBox()) return;
    if (!res.ok) { mSearchMsg = res.msg || '검색 결과가 없어요'; resBox.innerHTML = `<div class="sm-note">${CT.esc(mSearchMsg)}</div>`; return; }
    mResults = res.rows;
    resBox.innerHTML = mResults.slice(0, 20).map((r, i) =>
      `<button type="button" class="sm-row" data-school-idx="${i}"><b>${CT.esc(r.name)}</b><span>${CT.esc([r.kind, r.officeName, r.addr].filter(Boolean).join(' · '))}</span></button>`).join('') +
      (mResults.length > 20 ? `<div class="sm-note">결과가 많아 앞의 20곳만 보여요 — 학교 이름을 조금 더 넣어 보세요</div>` : '');
  }

  function onMealsPaneClick(e) {
    const box = mealsBox(); if (!box) return;
    if (e.target.closest('#smGo')) { CT.audio.tick(); doSchoolSearch(); return; }
    const row = e.target.closest('[data-school-idx]');
    if (row && mResults) {
      const r = mResults[Number(row.dataset.schoolIdx)]; if (!r) return;
      CT.meals.setSchool(r); CT.audio.pop();
      CT.toast(`🍱 ${r.name} 급식을 연결했어요`);
      mResults = null; mSearchMsg = ''; renderMealsPane();
      return;
    }
    if (e.target.closest('#smClear')) {
      CT.meals.clearSchool(); CT.audio.tick(); mResults = null; mSearchMsg = ''; renderMealsPane();
      CT.toast('학교 지정을 지웠어요'); return;
    }
    if (e.target.closest('#smKeySave')) {
      const inp = box.querySelector('#smKey');
      const changed = CT.meals.setKey(inp ? inp.value : '');
      CT.audio.tick(); CT.toast(changed ? 'NEIS API 키를 저장했어요' : '저장된 키와 같아요');
      renderMealsPane(); return;
    }
    if (e.target.closest('[data-smrefresh]')) { CT.audio.tick(); CT.meals.refresh(); }
  }
  function onMealsPaneKey(e) {
    if (e.target && e.target.id === 'smQuery' && e.key === 'Enter' && !e.isComposing) { e.preventDefault(); doSchoolSearch(); }
    if (e.target && e.target.id === 'smKey' && e.key === 'Enter' && !e.isComposing) { e.preventDefault(); const b = mealsBox() && mealsBox().querySelector('#smKeySave'); if (b) b.click(); }
  }

  /* ═════════ 설정 창 열기 ═════════ */
  function setTab(tab) {
    if (!['students', 'dismiss', 'meals'].includes(tab)) tab = 'students';
    sTab = tab;
    if (!modalEl) return;
    modalEl.querySelectorAll('#setTabs [data-stab]').forEach((b) => { const on = b.dataset.stab === tab; b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); });
    modalEl.querySelectorAll('.set-pane').forEach((p) => { p.hidden = p.dataset.pane !== tab; });
    if (tab === 'dismiss') renderDismissPane();
    if (tab === 'meals') renderMealsPane();
  }

  function open(tab) {
    const numOnly = CT.getNumOnly();
    if (typeof tab !== 'string' || !['students', 'dismiss', 'meals'].includes(tab)) tab = 'students';
    dDay = CT.dismiss ? CT.dismiss.todayKey() : 'mon';
    mResults = null; mSearchQ = ''; mSearchMsg = '';
    const modal = CT.openModal(`
      <div class="modal-head"><div class="modal-title">⚙️ 교실 도구 설정</div><span class="modal-sub">이 기기에만 저장돼요</span><button class="modal-close" type="button" data-close>✕</button></div>
      <div class="seg set-tabs" id="setTabs" role="tablist" aria-label="설정 분류">
        <button type="button" role="tab" data-stab="students">👥 학생 명단</button>
        <button type="button" role="tab" data-stab="dismiss">🎒 하교</button>
        <button type="button" role="tab" data-stab="meals">🍱 급식</button>
      </div>
      <div class="set-pane" data-pane="students">
        <div class="set-grid">
          <div class="set-field">
            <label class="set-label" for="setNames">👥 학생 명단 <span class="sub">한 줄에 한 명 · 번호를 붙여도 돼요 (예: 1 민준 남 · 2 서연 여)</span></label>
            <div class="set-row">
              <div class="stp-group"><span class="stp-lbl">인원수</span><button class="stp-btn" type="button" id="setStuDown">−</button><b id="setStuCount">0</b><span class="stp-unit">명</span><button class="stp-btn" type="button" id="setStuUp">+</button></div>
              <span class="set-count" id="setStuBadge">학생 0명</span>
            </div>
            <textarea class="set-textarea" id="setNames" rows="7" spellcheck="false" placeholder="1 민준 남&#10;2 서연 여&#10;3 지호 남…"></textarea>
            <div class="set-gender-head"><span class="set-label" style="margin:0">🚻 성별 <span class="sub">학생별 남/여를 눌러 바꿔요 · 개인 뽑기 남/여 필터에 쓰여요</span></span></div>
            <div class="set-genders" id="setGenderChips"></div>
            <div class="set-inline">
              <span class="set-label" style="margin:0">🔢 번호만 보기 <span class="sub">체크리스트에서 번호만 크게</span></span>
              <label class="switch"><input type="checkbox" id="setNumOnly" ${numOnly ? 'checked' : ''}><span class="sw-track"><i></i></span><b class="sw-lbl" id="setNumOnlyLbl">${numOnly ? 'ON' : 'OFF'}</b></label>
            </div>
          </div>
          <div class="set-field">
            <div class="set-inline">
              <span class="set-label" style="margin:0">🔊 효과음</span>
              <label class="switch"><input type="checkbox" id="setSound" ${CT.audio.enabled ? 'checked' : ''}><span class="sw-track"><i></i></span></label>
            </div>
          </div>
          <div class="set-actions">
            <button class="btn primary" type="button" id="setSave">저장하고 닫기</button>
            <button class="btn ghost" type="button" id="setResetRoster">학생 명단 기본값으로</button>
            <button class="btn ghost danger" type="button" id="setWipe">모든 기록 지우기</button>
          </div>
          <div class="set-privacy">🔒 학생 명단과 기록은 이 기기 브라우저(localStorage)에만 저장돼요. 어디에도 전송하지 않아요. 기본 명단은 가상의 이름이에요.</div>
        </div>
      </div>
      <div class="set-pane" data-pane="dismiss" hidden><div id="setDismiss"></div></div>
      <div class="set-pane" data-pane="meals" hidden><div id="setMeals"></div></div>
    `, 'wide set-modal');
    modalEl = modal;

    work.names = CT.getStudents().slice(0, 40);
    work.genders = CT.getGenders().slice(0, 40);
    redraw(modal);

    const namesEl = modal.querySelector('#setNames');
    namesEl.addEventListener('input', () => {
      const rows = parseRows(namesEl.value);
      work.names = rows.map((r) => r.name); work.genders = rows.map((r) => r.gender);
      modal.querySelector('#setStuCount').textContent = rows.length;
      modal.querySelector('#setStuBadge').textContent = `학생 ${rows.length}명`;
      renderGenderChips(modal);
    });
    modal.querySelector('#setGenderChips').addEventListener('click', (e) => {
      const b = e.target.closest('button[data-g]'); if (!b) return;
      const i = Number(b.dataset.gi);
      work.genders[i] = (work.genders[i] === b.dataset.g) ? null : b.dataset.g;
      renderGenderChips(modal);
      namesEl.value = rowsToText(work.names.map((n, k) => ({ name: n, gender: work.genders[k] })));
      CT.audio.tick();
    });
    modal.querySelector('#setStuDown').addEventListener('click', () => {
      const rows = parseRows(namesEl.value);
      work.names = rows.map((r) => r.name); work.genders = rows.map((r) => r.gender);
      if (work.names.length <= 1) { CT.toast('학생은 최소 1명이에요'); return; }
      work.names.pop(); work.genders.pop(); redraw(modal); CT.audio.tick();
    });
    modal.querySelector('#setStuUp').addEventListener('click', () => {
      const rows = parseRows(namesEl.value);
      work.names = rows.map((r) => r.name); work.genders = rows.map((r) => r.gender);
      if (work.names.length >= 40) { CT.toast('학생은 최대 40명까지 넣을 수 있어요'); return; }
      work.names.push(''); work.genders.push(null); redraw(modal); CT.audio.tick();
      namesEl.scrollTop = namesEl.scrollHeight;
    });
    modal.querySelector('#setNumOnly').addEventListener('change', (e) => {
      CT.store.set('ct_numonly_v1', e.target.checked);
      modal.querySelector('#setNumOnlyLbl').textContent = e.target.checked ? 'ON' : 'OFF';
      if (CT.checklist) CT.checklist.refresh();
      CT.audio.tick();
    });
    modal.querySelector('#setSound').addEventListener('change', (e) => { CT.audio.setEnabled(e.target.checked); });
    modal.querySelector('#setResetRoster').addEventListener('click', () => {
      work.names = CT.DEFAULT_STUDENTS.slice(); work.genders = CT.DEFAULT_GENDERS.slice(); redraw(modal); CT.audio.pop();
      CT.toast('기본 명단으로 돌렸어요 · ‘저장하고 닫기’를 누르면 적용돼요');
    });
    modal.querySelector('#setWipe').addEventListener('click', async () => {
      const ok = await CT.confirm('모든 기록을 지울까요?', '학생 명단·체크리스트·안내·알림장·화면·하교·급식 설정이 모두 처음 상태로 돌아가요.', '지우기', true);
      if (!ok) return;
      try {
        const keys = [];
        for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.indexOf('ct_') === 0) keys.push(k); }
        keys.forEach((k) => localStorage.removeItem(k));
      } catch (e) {}
      location.reload();
    });
    modal.querySelector('[data-close]').addEventListener('click', () => { CT.closeModal(); });

    const saveAll = () => {
      const rows = parseRows(namesEl.value).slice(0, 40);
      const names = rows.map((r) => r.name);
      const genders = rows.map((r) => r.gender);
      if (names.length < 1) { CT.toast('학생을 1명 이상 넣어 주세요'); namesEl.focus(); return false; }
      CT.setStudents(names, genders);
      if (CT.picker) CT.picker.onRosterChange();
      if (CT.checklist) CT.checklist.onShow();
      CT.toast(`저장했어요 · 학생 ${names.length}명`);
      return true;
    };
    modal.querySelector('#setSave').addEventListener('click', () => { if (saveAll()) CT.closeModal(); });
    namesEl.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); if (saveAll()) CT.closeModal(); } });

    modal.querySelector('#setTabs').addEventListener('click', (e) => {
      const b = e.target.closest('[data-stab]'); if (!b) return;
      CT.audio.tick(); setTab(b.dataset.stab);
    });
    const dBtnHost = modal.querySelector('#setDismiss');
    dBtnHost.addEventListener('click', onDismissPaneClick);
    dBtnHost.addEventListener('input', onDismissPaneInput);
    dBtnHost.addEventListener('focusout', onDismissPaneFocusOut);
    const mBox = modal.querySelector('#setMeals');
    mBox.addEventListener('click', onMealsPaneClick);
    mBox.addEventListener('keydown', onMealsPaneKey);

    /* 모달 바깥을 눌러 닫기 — 편집 중 실수로 닫히지 않게 텍스트 칸 밖(배경)만 */
    const back = CT.$('#modalRoot .modal-back');
    if (back) back.addEventListener('pointerdown', (e) => { if (e.target === back) CT.closeModal(); });

    setTab(tab);
  }

  if (window.CT && CT.meals) CT.meals.onUpdate(() => { if (modalEl && document.querySelector('#modalRoot.open') && modalEl.querySelector('#setMeals .sm-preview')) paintMealsPreview(); });

  CT.settings = { open };
})();
