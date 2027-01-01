/* ═══ ⚙️ 설정 — 학급 이름 · 학생 명단 · 모둠 수 · 번호만 보기 · 소리 ═══ */
(function () {
  const CT = window.CT;
  let work = { names: [], count: 0, groups: 6 };

  function parseNames(text) {
    const lines = String(text || '').replace(/\r/g, '').split('\n');
    // 맨 끝의 빈 줄은 버림
    while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
    while (lines.length && !lines[0].trim()) lines.shift();
    return lines.map((ln) => ln.replace(/^\s*\d+\s*[\.\)\:]?\s*/, '').trim()).slice(0, 40);
  }
  function namesToText(names) {
    return names.map((n, i) => (n ? `${i + 1} ${n}` : `${i + 1}`)).join('\n');
  }

  function redraw(modal) {
    modal.querySelector('#setStuCount').textContent = work.names.length;
    modal.querySelector('#setStuBadge').textContent = `학생 ${work.names.length}명`;
    modal.querySelector('#setNames').value = namesToText(work.names);
    modal.querySelector('#setGrpCount').textContent = work.groups;
  }

  function open(focusClass) {
    const numOnly = CT.getNumOnly();
    const modal = CT.openModal(`
      <div class="modal-head"><div class="modal-title">⚙️ 교실 도구 설정</div><span class="modal-sub">이 기기에만 저장돼요</span><button class="modal-close" type="button" data-close>✕</button></div>
      <div class="set-grid">
        <div class="set-field">
          <label class="set-label" for="setClass">🏫 학급 이름</label>
          <input class="set-input" id="setClass" maxlength="14" value="${CT.esc(CT.getClass())}" placeholder="예: 6학년 2반" autocomplete="off">
        </div>
        <div class="set-field">
          <label class="set-label" for="setNames">👥 학생 명단 <span class="sub">한 줄에 한 명 · 번호를 붙여 붙여넣어도 돼요 (예: 1 민준)</span></label>
          <div class="set-row">
            <div class="stp-group"><span class="stp-lbl">인원수</span><button class="stp-btn" type="button" id="setStuDown">−</button><b id="setStuCount">0</b><span class="stp-unit">명</span><button class="stp-btn" type="button" id="setStuUp">+</button></div>
            <span class="set-count" id="setStuBadge">학생 0명</span>
          </div>
          <textarea class="set-textarea" id="setNames" rows="9" spellcheck="false" placeholder="1 민준&#10;2 서연&#10;3 지호…"></textarea>
          <div class="set-inline">
            <span class="set-label" style="margin:0">🔢 번호만 보기 <span class="sub">체크리스트에서 번호만 크게</span></span>
            <label class="switch"><input type="checkbox" id="setNumOnly" ${numOnly ? 'checked' : ''}><span class="sw-track"><i></i></span><b class="sw-lbl" id="setNumOnlyLbl">${numOnly ? 'ON' : 'OFF'}</b></label>
          </div>
        </div>
        <div class="set-field">
          <label class="set-label">🎭 모둠 수 <span class="sub">발표 뽑기 · 모둠 순서에 쓰여요 (2~8모둠)</span></label>
          <div class="stp-group"><button class="stp-btn" type="button" id="setGrpDown">−</button><b id="setGrpCount">6</b><span class="stp-unit">모둠</span><button class="stp-btn" type="button" id="setGrpUp">+</button></div>
        </div>
        <div class="set-inline">
          <span class="set-label" style="margin:0">🔊 효과음</span>
          <label class="switch"><input type="checkbox" id="setSound" ${CT.audio.enabled ? 'checked' : ''}><span class="sw-track"><i></i></span></label>
        </div>
        <div class="set-actions">
          <button class="btn primary" type="button" id="setSave">저장하고 닫기</button>
          <button class="btn ghost" type="button" id="setResetRoster">학생 명단 기본값으로</button>
          <button class="btn ghost danger" type="button" id="setWipe">모든 기록 지우기</button>
        </div>
        <div class="set-privacy">🔒 학생 명단과 기록은 이 기기 브라우저(localStorage)에만 저장돼요. 어디에도 전송하지 않아요. 기본 명단은 가상의 이름이에요.</div>
      </div>
    `);

    work.names = CT.getStudents().slice(0, 40);
    work.groups = CT.getGroups().count;
    redraw(modal);

    const namesEl = modal.querySelector('#setNames');
    namesEl.addEventListener('input', () => {
      const parsed = parseNames(namesEl.value);
      modal.querySelector('#setStuCount').textContent = parsed.length;
      modal.querySelector('#setStuBadge').textContent = `학생 ${parsed.length}명`;
    });
    modal.querySelector('#setStuDown').addEventListener('click', () => {
      work.names = parseNames(namesEl.value);
      if (work.names.length <= 1) { CT.toast('학생은 최소 1명이에요'); return; }
      work.names.pop(); redraw(modal); CT.audio.tick();
    });
    modal.querySelector('#setStuUp').addEventListener('click', () => {
      work.names = parseNames(namesEl.value);
      if (work.names.length >= 40) { CT.toast('학생은 최대 40명까지 넣을 수 있어요'); return; }
      work.names.push(''); redraw(modal); CT.audio.tick();
      namesEl.scrollTop = namesEl.scrollHeight;
    });
    modal.querySelector('#setGrpDown').addEventListener('click', () => { work.groups = CT.clamp(work.groups - 1, 2, 8); redraw(modal); CT.audio.tick(); });
    modal.querySelector('#setGrpUp').addEventListener('click', () => { work.groups = CT.clamp(work.groups + 1, 2, 8); redraw(modal); CT.audio.tick(); });
    modal.querySelector('#setNumOnly').addEventListener('change', (e) => {
      CT.store.set('ct_numonly_v1', e.target.checked);
      modal.querySelector('#setNumOnlyLbl').textContent = e.target.checked ? 'ON' : 'OFF';
      if (CT.checklist) CT.checklist.refresh();
      CT.audio.tick();
    });
    modal.querySelector('#setSound').addEventListener('change', (e) => { CT.audio.setEnabled(e.target.checked); });
    modal.querySelector('#setResetRoster').addEventListener('click', () => {
      work.names = CT.DEFAULT_STUDENTS.slice(); redraw(modal); CT.audio.pop();
      CT.toast('기본 명단으로 돌렸어요 · ‘저장하고 닫기’를 누르면 적용돼요');
    });
    modal.querySelector('#setWipe').addEventListener('click', async () => {
      const ok = await CT.confirm('모든 기록을 지울까요?', '학생 명단·체크리스트·칠판·알림장·모둠 설정이 모두 처음 상태로 돌아가요.', '지우기', true);
      if (!ok) return;
      try {
        const keys = [];
        for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.indexOf('ct_') === 0) keys.push(k); }
        keys.forEach((k) => localStorage.removeItem(k));
      } catch (e) {}
      location.reload();
    });
    const close = () => { CT.closeModal(); };
    modal.querySelector('[data-close]').addEventListener('click', close);

    const saveAll = () => {
      // 1) 학생 명단
      let names = parseNames(namesEl.value);
      if (names.length < 1) { CT.toast('학생을 1명 이상 넣어 주세요'); namesEl.focus(); return false; }
      if (names.length > 40) names = names.slice(0, 40);
      CT.setStudents(names);
      // 2) 학급 이름
      const cname = (modal.querySelector('#setClass').value || '').trim().slice(0, 14) || '우리 반';
      CT.store.set('ct_class_v1', cname);
      if (CT.app) CT.app.setClass(cname);
      // 3) 모둠 수
      const g = CT.getGroups(); g.count = CT.clamp(work.groups, 2, 8); CT.saveGroups(g);
      if (CT.picker) CT.picker.onRosterChange();
      if (CT.checklist) CT.checklist.onShow();
      CT.toast(`저장했어요 · 학생 ${names.length}명 · ${g.count}모둠`);
      return true;
    };
    modal.querySelector('#setSave').addEventListener('click', () => { if (saveAll()) CT.closeModal(); });
    namesEl.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); if (saveAll()) CT.closeModal(); } });
    // 이름을 고치다가 저장하지 않고 배경을 눌러 닫으면 안내
    const back = CT.$('#modalRoot .modal-back');
    if (back) back.addEventListener('pointerdown', (e) => { if (e.target === back) CT.closeModal(); });

    if (focusClass) { const c = modal.querySelector('#setClass'); c.focus(); c.select(); }
  }

  CT.settings = { open };
})();
