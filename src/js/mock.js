/* 모의고사(#/cbt): 실전 80문항 120분 / 빠른 20문항 30분. app.js 보다 먼저 로드되고 App.pages.mock(ctx) 로 호출된다 */
(function () {
  window.App = window.App || {}; App.pages = App.pages || {};
  const KEY = 'eip-mock-v1', MODES = { full: { n: 20, min: 120, label: '실전' }, quick: { n: 5, min: 30, label: '빠른' } };
  const SJS = [1, 2, 3, 4], CIRC = '①②③④⑤';
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const load = () => { try { const m = JSON.parse(localStorage.getItem(KEY)); return { cur: m && m.cur || null, hist: m && Array.isArray(m.hist) ? m.hist.filter(h => h && h.sj) : [], last: m && m.last && Array.isArray(m.last.ids) && m.last.h ? m.last : null }; } catch (e) { return { cur: null, hist: [], last: null }; } };
  const store = M => { try { localStorage.setItem(KEY, JSON.stringify(M)); } catch (e) { /* 무시 */ } };
  const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const mmss = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  const avg = sj => Math.round(SJS.reduce((a, s) => a + (sj[s] || 0), 0) / 4);

  /* 과목별 풀: QUIZ + PCH_ALL (보기 4개 이상, 과목 = byId[q.t].subj) */
  function pools(ctx) {
    const P = {}; SJS.forEach(s => P[s] = { quiz: [], past: [] });
    const add = (q, kind) => { const t = ctx.byId[q.t]; if (t && P[t.subj] && q.opts && q.opts.length >= 4) P[t.subj][kind].push(q); };
    ctx.QUIZ.forEach(q => add(q, 'quiz')); ctx.PCH_ALL.forEach(q => add(q, 'past'));
    return P;
  }
  const feasible = (p, n) => Math.min(p.past.length, Math.floor(n / 2)) + p.quiz.length >= n;

  /* 한 과목 n문항: 장(group)을 돌아가며 1개씩 뽑고, 기출은 n/2 까지만 */
  function pickSubject(ctx, p, n) {
    const by = {};
    p.quiz.concat(p.past).forEach(q => (by[ctx.byId[q.t].group] = by[ctx.byId[q.t].group] || []).push(q));
    const gs = shuffle(Object.keys(by)).map(g => shuffle(by[g])), seq = [];
    while (gs.some(g => g.length)) gs.forEach(g => g.length && seq.push(g.shift()));
    const cap = Math.floor(n / 2), out = []; let pc = 0;
    for (const q of seq) { if (out.length >= n) break; if (q.src === 'past') { if (pc >= cap) continue; pc++; } out.push(q); }
    return shuffle(out);
  }
  function build(ctx, mode) {
    const n = MODES[mode].n, P = pools(ctx), qs = [];
    for (const s of SJS) { if (!feasible(P[s], n)) return null; qs.push(...pickSubject(ctx, P[s], n)); }
    return { ids: qs.map(q => ({ k: q.src === 'past' ? 'p' : 'q', id: q.id })), order: qs.map(q => shuffle(q.opts.map((_, k) => k))) };
  }

  App.pages.mock = ctx => {
    const { state, save, byId, esc } = ctx;
    const $ = (s, r = document) => r.querySelector(s);
    const qMap = {}, pMap = {};
    ctx.QUIZ.forEach(q => qMap[q.id] = q); ctx.PCH_ALL.forEach(q => pMap[q.id] = q);
    const get = r => r.k === 'p' ? pMap[r.id] : qMap[r.id];
    const subjOf = q => byId[q.t].subj;
    const chips = q => (typeof ctx.srcChip === 'function' ? ctx.srcChip(q) : '') + (typeof ctx.hotChip === 'function' ? ctx.hotChip(q) : '');
    const M = load();
    if (M.cur && !(Array.isArray(M.cur.ids) && M.cur.ids.every(get))) M.cur = null;  // 사라진 문항이 있으면 진행 중 시험지 폐기
    if (M.last && !M.last.ids.every(get)) M.last = null;
    let root, view = '', n = 0, filter = 'all', padOpen = false, lastMin = -1;
    const wide = () => matchMedia('(min-width:1100px)').matches;   // 넓은 화면은 번호판을 늘 펼침(요약 줄은 CSS로 숨김)

    /* ───── 시작 화면 ───── */
    const startView = () => {
      view = 'start'; App.key = null; document.body.classList.remove('mock-on');
      const P = pools(ctx), ok = {}, now = Date.now();
      Object.keys(MODES).forEach(m => ok[m] = SJS.every(s => feasible(P[s], MODES[m].n)));
      const need = SJS.filter(s => !feasible(P[s], MODES.quick.n)).map(s => `${s}과목`).join(', ');
      const c = M.cur, over = c && c.deadline <= now, m = c && MODES[c.mode];
      const last = M.hist[0];
      root.innerHTML = `<div class="qwrap"><h1>모의고사</h1><p class="en">2027년부터 필기는 4과목 80문항, 120분입니다. 과목마다 40점 이상(20문항 중 8개), 평균 60점 이상(80문항 중 48개)이면 합격입니다.</p>
        ${c ? (over ? `<div class="callout warn" role="status"><b>시간이 끝난 시험지가 있습니다</b>${m.label} · ${c.ids.length}문항 · 푼 문제 ${Object.keys(c.ans).length}개<div class="hero-act"><button type="button" class="btn pri" data-a="gradeOld">채점하기</button><button type="button" class="btn" data-a="drop">버리기</button></div></div>`
          : `<div class="callout tip" role="status"><b>풀던 시험지가 있습니다</b>${m.label} · 푼 문제 ${Object.keys(c.ans).length}/${c.ids.length} · 남은 시간 ${mmss(Math.max(0, Math.round((c.deadline - now) / 1000)))}<div class="hero-act"><button type="button" class="btn pri" data-a="resume">이어서 풀기</button><button type="button" class="btn" data-a="drop">버리기</button></div></div>`) : ''}
        <div class="card"><h2 style="margin-top:0">새로 시작</h2>
          <p><b>실전</b> 과목당 20문항, 총 80문항, 120분. <b>빠른</b> 과목당 5문항, 총 20문항, 30분 (과목 2/5, 전체 12/20 이상이 합격 기준 비율).</p>
          <p class="en">기출은 한 과목의 절반까지만 나오고 나머지는 예상문제입니다. 보기 순서는 섞입니다. 시험 중에는 정답과 해설이 보이지 않습니다.</p>
          <div class="hero-act"><button type="button" class="btn pri" data-a="start" data-m="full" ${ok.full ? '' : 'disabled'}>실전 시작 (80문항 · 120분)</button><button type="button" class="btn" data-a="start" data-m="quick" ${ok.quick ? '' : 'disabled'}>빠른 시작 (20문항 · 30분)</button></div>
          ${ok.full ? '' : `<p class="en">${ok.quick ? '실전 모드는 일부 과목 문제가 부족해 아직 열 수 없습니다.' : `문제가 부족한 과목이 있어 시작할 수 없습니다: ${need}`}</p>`}</div>
        ${last && M.last ? `<p class="en">최근: ${esc(last.date)} · ${MODES[last.mode] ? MODES[last.mode].label : ''} · ${last.pass ? '✔ 합격' : '✘ 불합격'} · 평균 ${avg(last.sj)}점 · <button type="button" class="btn" data-a="showLast">결과 다시 보기</button></p>` : ''}</div>`;
    };

    /* ───── 풀이 화면 ───── */
    const left = () => Math.max(0, Math.round((M.cur.deadline - Date.now()) / 1000));
    const cnt = () => Object.keys(M.cur.ans).length;
    const examView = () => {
      view = 'exam'; document.body.classList.add('mock-on');
      root.innerHTML = `<div class="mock-bar"><span>남은 시간 <b id="mTime" class="tm${left() <= 300 ? ' warn' : ''}">${mmss(left())}</b></span><span>푼 문제 <b id="mCnt">${cnt()}/${M.cur.ids.length}</b></span><span class="sp"></span><button type="button" class="btn" data-a="pad" id="mPadBtn" aria-expanded="${padOpen}" aria-controls="mPad">번호판</button><button type="button" class="btn pri" data-a="submit">제출</button></div>
        <span id="mLive" aria-live="polite" style="position:absolute;left:-9999px"></span>
        <div class="mock-wrap" id="mBody"></div><dialog id="mDlg" aria-labelledby="mDlgT"></dialog>`;
      App.key = examKey; paint();
    };
    const paint = focusI => {
      const c = M.cur, q = get(c.ids[n]), ord = c.order[n], a = c.ans[n], tot = c.ids.length;
      const pad = SJS.map(s => { const idx = c.ids.map((_, i) => i).filter(i => subjOf(get(c.ids[i])) === s);
        return `<h4>${s}과목 ${esc(ctx.SUBJ[s])}</h4><div class="grid">${idx.map(i => { const un = c.ans[i] == null, mk = c.mark[i];
          return `<button type="button" class="${un ? '' : 'done'}${mk ? ' mark' : ''}${i === n ? ' cur' : ''}" data-a="go" data-n="${i}" aria-label="${i + 1}번 ${un ? '안 푼' : '푼'} 문제${mk ? ', 표시함' : ''}${i === n ? ', 현재' : ''}" ${filter === 'un' && !un || filter === 'mk' && !mk ? 'hidden' : ''}>${i + 1}${mk ? '⚑' : ''}</button>`; }).join('')}</div>`; }).join('');
      $('#mBody').innerHTML = `<div class="mock-main"><div class="card"><div class="q-head"><span class="chip">${n + 1} / ${tot}</span><span class="chip">${subjOf(q)}과목 ${esc(ctx.SUBJ[subjOf(q)])}</span></div>
        <div class="q-text">${esc(q.q)}</div>${(q.img || []).map(src => `<img class="q-img" src="${src}" alt="문제 그림">`).join('')}${(q.svg || []).map(x => `<div class="q-fig">${x}</div>`).join('')}
        ${ord.map((k, i) => `<button type="button" class="q-opt${a === k ? ' sel' : ''}" data-a="opt" data-k="${k}" data-i="${i}" aria-pressed="${a === k}">${i + 1}. ${esc(q.opts[k])}</button>`).join('')}</div>
        <div class="hero-act"><button type="button" class="btn" data-a="prev" ${n ? '' : 'disabled'}>이전 <kbd>←</kbd></button><button type="button" class="btn" data-a="mark" aria-pressed="${!!c.mark[n]}">⚑ 표시${c.mark[n] ? ' 해제' : ''} <kbd>M</kbd></button><button type="button" class="btn" data-a="next" ${n < tot - 1 ? '' : 'disabled'}>다음 <kbd>→</kbd></button></div></div>
        <details class="mock-pad${padOpen ? ' open' : ''}" id="mPad"${padOpen || wide() ? ' open' : ''}><summary>문제 번호판</summary><div class="flt" role="group" aria-label="번호판 필터">${[['all', '전체'], ['un', '안 푼'], ['mk', '표시']].map(([f, l]) => `<button type="button" class="chip${filter === f ? ' a' : ''}" data-a="flt" data-f="${f}" aria-pressed="${filter === f}">${l}</button>`).join('')}</div>${pad}</details>`;
      $('#mCnt').textContent = `${cnt()}/${tot}`;
      if (focusI != null) { const b = $(`#mBody [data-i="${focusI}"]`); b && b.focus({ preventScroll: true }); }
    };
    const go = i => { n = Math.max(0, Math.min(M.cur.ids.length - 1, i)); paint(); };
    const choose = i => { const c = M.cur, k = c.order[n][i]; if (k == null) return; c.ans[n] = k; store(M); paint(i); };
    const toggleMark = () => { const c = M.cur; if (c.mark[n]) delete c.mark[n]; else c.mark[n] = 1; store(M); paint(); };
    const examKey = e => {
      if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) || document.querySelector('dialog[open]') || e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key;
      if (/^[1-4]$/.test(k)) choose(+k - 1);
      else if (k === 'ArrowRight' || k === 'Enter') { if (k === 'Enter' && /BUTTON|^A$|SUMMARY/.test(e.target.tagName) && !(e.target.classList && e.target.classList.contains('q-opt'))) return; e.preventDefault(); go(n + 1); }
      else if (k === 'ArrowLeft') go(n - 1);
      else if (k === 'm' || k === 'M') toggleMark();
    };
    const tick = () => {
      if (view !== 'exam' || !M.cur) return;
      const l = left(), t = $('#mTime'); if (t) { t.textContent = mmss(l); t.classList.toggle('warn', l <= 300); }
      const m = Math.ceil(l / 60), live = $('#mLive'); if (live && m !== lastMin && (l % 60 === 0 || lastMin < 0)) { lastMin = m; live.textContent = `남은 시간 ${m}분`; }  // 1분마다만 안내
      if (l <= 0) grade();
    };
    const submitDlg = () => {
      const c = M.cur, un = c.ids.length - cnt(), mk = Object.keys(c.mark).length, d = $('#mDlg');
      d.innerHTML = `<h2 id="mDlgT" style="margin-top:0">제출할까요?</h2><p>안 푼 ${un} · 표시 ${mk}</p><div class="hero-act">${un ? '<button type="button" class="btn" data-a="dlgGo">안 푼 문제로 이동</button>' : ''}<button type="button" class="btn" data-a="dlgX">계속 풀기</button><button type="button" class="btn pri" data-a="dlgOk">제출</button></div>`;
      if (d.showModal) d.showModal(); else if (confirm(`안 푼 ${un} · 표시 ${mk}. 제출할까요?`)) grade();
    };

    /* ───── 채점·결과 ───── */
    const grade = () => {
      const c = M.cur; if (!c) return;
      const mode = MODES[c.mode], tot = {}, ok = {}, wrong = []; SJS.forEach(s => tot[s] = ok[s] = 0);
      c.ids.forEach((r, i) => { const q = get(r), s = subjOf(q); tot[s]++;
        if (c.ans[i] == null) return;
        const right = c.ans[i] === q.a; if (right) ok[s]++; else wrong.push(i);
        if (r.k === 'q') { state.answered++; if (right) state.correct++; }
        else if (right) { const w = q.wid || q.id; if (!state.pastDone.includes(w)) state.pastDone.push(w); }
        state.days[ymd(new Date())] = (state.days[ymd(new Date())] || 0) + 1; });
      wrong.forEach(i => { const q = get(c.ids[i]), k = c.ans[i]; state.pick[q.wid || q.id] = k;
        if (typeof ctx.noteWrong === 'function') ctx.noteWrong(q, k); else console.warn('noteWrong 없음: 오답 노트에 저장하지 못했습니다'); });
      save();
      const sj = {}; SJS.forEach(s => sj[s] = tot[s] ? Math.round(ok[s] / tot[s] * 100) : 0);
      const sec = Math.min(mode.min * 60, Math.round((Date.now() - c.started) / 1000));
      const h = { date: ymd(new Date()), mode: c.mode, total: c.ids.length, sj, pass: SJS.every(s => sj[s] >= 40) && avg(sj) >= 60, sec };
      M.hist = [h].concat(M.hist).slice(0, 10);
      M.last = { mode: c.mode, ids: c.ids, order: c.order, ans: c.ans, mark: c.mark, h };
      M.cur = null; store(M); resultView();
    };
    const resultView = () => {
      view = 'result'; App.key = null; document.body.classList.remove('mock-on');
      const L = M.last, h = L.h, wrong = [], skipped = [], hasPast = {};
      L.ids.forEach((r, i) => { const q = get(r); if (r.k === 'p') hasPast[subjOf(q)] = 1; if (L.ans[i] == null) skipped.push(i); else if (L.ans[i] !== q.a) wrong.push(i); });
      const card = i => { const q = get(L.ids[i]), mine = L.ans[i], pk = q.wid || q.id, had = pk in state.pick, old = state.pick[pk];
        let body;
        if (typeof ctx.reviewCard === 'function') { if (mine != null) state.pick[pk] = mine; else delete state.pick[pk]; body = ctx.reviewCard(q); if (had) state.pick[pk] = old; else delete state.pick[pk]; }  // reviewCard 가 state.pick 을 읽으므로 잠깐만 덮어씀
        else body = `<div class="card rv"><div class="rv-q">${esc(q.q)}</div><ol class="rv-opts">${q.opts.map((o, k) => `<li class="${k === q.a ? 'ok' : k === mine ? 'no' : ''}"><span>${CIRC[k]}</span>${esc(o)}${k === q.a ? '<em>✓ 정답</em>' : k === mine ? '<em>✗ 내 답</em>' : ''}</li>`).join('')}</ol>${q.exp ? `<div class="rv-exp">${esc(q.exp)}</div>` : ''}</div>`;
        const extra = typeof ctx.reviewCard === 'function' ? '' : ` ${chips(q)}${q.t ? ` <a href="#/t/${q.t}">개념 보기 →</a>` : ''}`;  // reviewCard 는 칩·링크를 이미 포함
        return `<div class="mock-rq"><p class="en">${i + 1}번${extra}</p>${body}</div>`; };
      const bySj = list => SJS.map(s => { const l = list.filter(i => subjOf(get(L.ids[i])) === s); return l.length ? `<h3 class="rv-g">${s}과목 ${esc(ctx.SUBJ[s])} <small>${l.length}</small></h3>${l.map(card).join('')}` : ''; }).join('');
      root.innerHTML = `<div class="qwrap mock-res"><div class="verdict${h.pass ? '' : ' fail'}" role="status">${h.pass ? '✔ 합격' : '✘ 불합격'}${L.mode === 'full' ? '' : ' <small>(빠른 모드 · 참고용)</small>'}</div><p class="en">${MODES[L.mode].label} 모드 · 평균 ${avg(h.sj)}점 (합격 기준 60점) · 걸린 시간 ${mmss(h.sec)}</p>
        <div class="card">${SJS.map(s => `<div class="sj-row${h.sj[s] < 40 ? ' sj-fail' : ''}"><p style="margin:8px 0 4px"><b>${s}과목 ${esc(ctx.SUBJ[s])}</b> ${h.sj[s]}점${h.sj[s] < 40 ? ' <b>✘ 과락</b>' : ' ✔'}${hasPast[s] ? '' : ' <span class="chip mute">예상문제로 출제됨</span>'}</p><div class="mock-bar-s"><i style="width:${h.sj[s]}%"></i></div></div>`).join('')}
          <p class="en">과목 40점 미만(과락)이 하나라도 있으면 평균이 높아도 불합격입니다. '예상문제로 출제됨'은 공개 기출이 없어 예상문제로 채운 과목입니다.</p></div>
        <div class="hero-act"><button type="button" class="btn" data-a="retake">같은 문제로 다시 풀기</button><button type="button" class="btn pri" data-a="newm">새 모의고사</button><a class="btn" href="#/review">오답 복습</a></div>
        ${wrong.length ? `<h2>틀린 문제 ${wrong.length}개 <small class="en">오답 노트에 저장됨</small></h2>${bySj(wrong)}` : '<p>푼 문제는 모두 맞았습니다.</p>'}
        ${skipped.length ? `<h2>안 푼 문제 ${skipped.length}개 <small class="en">오답 노트에는 넣지 않음</small></h2>${bySj(skipped)}` : ''}</div>`;
      window.scrollTo(0, 0);
    };

    /* ───── 동작 ───── */
    const begin = (mode, set) => {
      const b = set || build(ctx, mode); if (!b) return;
      const now = Date.now(); M.cur = { mode, ids: b.ids, order: b.order, ans: {}, mark: {}, deadline: now + MODES[mode].min * 60000, started: now };
      store(M); n = 0; filter = 'all'; padOpen = false; lastMin = -1; examView();
    };
    const act = {
      start: b => begin(b.dataset.m), resume: () => { n = 0; filter = 'all'; padOpen = false; lastMin = -1; examView(); },
      drop: () => { if (confirm('풀던 시험지를 버릴까요?')) { M.cur = null; store(M); startView(); } },
      gradeOld: grade, showLast: () => M.last && resultView(), newm: startView,
      retake: () => M.last && begin(M.last.mode, { ids: M.last.ids, order: M.last.order.map(shuffle) }),  // 같은 문제, 보기 순서만 다시 섞음
      opt: b => choose(+b.dataset.i), prev: () => go(n - 1), next: () => go(n + 1), mark: toggleMark,
      go: b => { go(+b.dataset.n); },
      flt: b => { filter = b.dataset.f; paint(); },
      pad: b => { const d = $('#mPad'); d.open = !d.open; },
      submit: submitDlg, dlgX: () => $('#mDlg').close(),
      dlgGo: () => { $('#mDlg').close(); const i = M.cur.ids.findIndex((_, i) => M.cur.ans[i] == null); if (i >= 0) go(i); },
      dlgOk: () => { const d = $('#mDlg'); if (d.open) d.close(); grade(); }
    };
    return {
      html: '<div id="mockRoot"></div>',
      init() {
        root = $('#mockRoot');
        root.onclick = e => { const b = e.target.closest('[data-a]'); if (b && act[b.dataset.a]) act[b.dataset.a](b); };
        // details 를 summary 로 직접 여닫아도 상태 유지 (paint 가 다시 그릴 때 사용)
        root.addEventListener('toggle', e => { if (e.target.id === 'mPad') { if (wide() && !e.target.open) { e.target.open = true; return; } padOpen = e.target.open; const b = $('#mPadBtn'); b && b.setAttribute('aria-expanded', padOpen); } }, true);
        // 다른 페이지로 나가면 고정 바 모드 해제 (같은 #/cbt 재진입이면 새 init 이 다시 켠다)
        const off = () => { if (location.hash.indexOf('#/cbt') === 0) return; document.body.classList.remove('mock-on'); window.removeEventListener('hashchange', off); };
        if (App.mockOff) window.removeEventListener('hashchange', App.mockOff);
        App.mockOff = off; window.addEventListener('hashchange', off);
        App.timers.push(setInterval(tick, 1000));
        startView();
      }
    };
  };
  App.pages.mock.build = (ctx, mode) => build(ctx, mode);  // 셀프체크용
})();
