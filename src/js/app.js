/* 앱 본체: 라우터 · 사이드바 · 학습 페이지 · 퀴즈 · 암기카드 · 검색 · 총정리 */
(function () {
  const App = (window.App = window.App || {});
  App.timers = App.timers || [];
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const main = $('#main'), side = $('#side');
  const TOPICS = window.TOPICS, QUIZ = window.QUIZ, SCOPE = window.SCOPE;
  const byId = Object.fromEntries(TOPICS.map(t => [t.id, t]));
  const SUBJ = { 1: '1과목 · 소프트웨어 설계', 2: '2과목 · 소프트웨어 개발', 3: '3과목 · 데이터베이스 구축', 4: '4과목 · 프로그래밍 언어 활용', 5: '5과목 · 정보시스템 구축 관리' };
  const SJS = [1, 2, 3, 4, 5].filter(sj => TOPICS.some(t => t.subj === sj));
  const esc = S.esc;
  /* 기말 시험에 안 나오는 과목 (교수님 공지): 페이지는 남기고 '시험 제외'로 표시 */
  const OUT = { 4: true };
  const outTag = sj => OUT[sj] ? ' <span class="out-tag">시험 제외</span>' : '';
  const PROF = new Set(SCOPE.filter(x => x[0] > 2).map(x => x[2]));  // 교수님이 기말 대비로 짚어 준 주제
  const profTag = ' <span class="prof-tag">교수님 언급</span>';
  const withTag = h => { const i = h.lastIndexOf(' '); return h.slice(0, i + 1) + '<span class="nw">' + h.slice(i + 1) + profTag + '</span>'; };  // 배지가 혼자 줄바꿈되지 않게 마지막 단어와 묶음
  const outNote = '<div class="callout warn"><b>시험 범위 제외</b>4과목(프로그래밍 언어 활용)은 이번 기말고사에 <b>출제되지 않습니다</b>. 참고용으로만 남겨 두었으니 3·5과목을 먼저 공부하세요.</div>';

  /* 장·절 번호: 과목별로 그룹=장, 그룹 내 순서=절 (예: 2.3) */
  const NUM = {}, GNUM = {};
  SJS.forEach(sj => {
    const l = TOPICS.filter(t => t.subj === sj), gs = [...new Set(l.map(t => t.group))];
    gs.forEach((g, gi) => { GNUM[sj + g] = gi + 1; l.filter(t => t.group === g).forEach((t, ti) => { NUM[t.id] = `${gi + 1}.${ti + 1}`; }); });
  });

  /* ───── 상태 저장 (localStorage 불가 환경 대비) ───── */
  const KEY = 'eip-state-v1';
  let state = { done: {}, wrong: [], pastWrong: [], pastDone: [], pick: {}, hit: {}, answered: 0, correct: 0, known: {}, days: {} };
  try { Object.assign(state, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* 무시 */ }
  // 저장값이 손상돼도 앱이 멈추지 않게 각 항목의 형태를 기본값 기준으로 맞춤
  { const D = { done: {}, wrong: [], pastWrong: [], pastDone: [], pick: {}, hit: {}, answered: 0, correct: 0, known: {}, days: {} };
    Object.keys(D).forEach(k => { const v = state[k], d = D[k];
      if (Array.isArray(d) ? !Array.isArray(v) : typeof d === 'number' ? !Number.isFinite(v) : (!v || typeof v !== 'object' || Array.isArray(v))) state[k] = d; }); }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* 무시 */ } };

  /* 패턴 카드 → 암기카드/검색 데이터에 편입 */
  TOPICS.forEach(t => { t.cards = t.cards || []; });
  (window.PATTERNS || []).forEach(p => {
    const t = byId[{ c: 'gof-creational', s: 'gof-structural', b: 'gof-behavioral' }[p.cat]];
    if (!t) return;
    t.cards.push([`"${p.keys[0]}" — 어떤 디자인 패턴?`, `${p.kr} (${p.en})`]);
    t.cards.push([`${p.kr} 패턴의 의도는?`, p.intent]);
  });

  /* 그림 로드 실패 → 안내 문구 (CSP가 인라인 onerror를 막으므로 캡처 단계에서 처리) */
  document.addEventListener('error', e => { const t = e.target; if (t.classList && t.classList.contains('q-img')) t.replaceWith(Object.assign(document.createElement('p'), { className: 'en', textContent: '(그림 파일 없음 — PDF로 추출 스크립트를 다시 실행하세요)' })); }, true);

  /* ───── 기말 D-day · 오늘 푼 문제 · 연속 학습일 ───── */
  const EXAM = new Date('2026-12-21T09:00:00+09:00');
  const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;  // 기기 시간대 기준 날짜
  function ddayText(now = new Date()) {
    const ms = EXAM - now;
    if (ms <= 0) return '시험 시작!';
    const mid = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const days = Math.round((mid(EXAM) - mid(now)) / 864e5);
    return days > 0 ? `D-${days}` : `D-day · ${Math.ceil(ms / 36e5)}시간 전`;
  }
  function streak(now = new Date()) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if (!state.days[dayKey(d)]) d.setDate(d.getDate() - 1);  // 오늘 아직 안 풀었으면 어제부터 셈
    let n = 0;
    while (state.days[dayKey(d)] > 0) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }
  console.assert(ddayText(new Date('2026-12-20T23:00:00+09:00')).startsWith('D-') && ddayText(new Date('2026-12-21T10:00:00+09:00')) === '시험 시작!', 'ddayText');

  /* ───── 도해 마운트 ───── */
  function mountDiagrams(root) {
    $$('[data-diagram]', root).forEach(el => {
      const fn = DIAGRAMS[el.dataset.diagram];
      if (!fn) { el.innerHTML = `<p class="note">도해 "${esc(el.dataset.diagram)}" 없음</p>`; return; }
      try {
        const r = fn(el, el.dataset.arg || undefined);
        if (typeof r === 'string') el.innerHTML = r;
        else if (r && r.raw) el.innerHTML = r.html;
      } catch (e) { el.innerHTML = `<p class="note">도해 오류: ${esc(e.message)}</p>`; console.error(e); }
    });
  }

  /* ───── 사이드바 ───── */
  function renderSide(cur) {
    let h = '';
    SJS.forEach(sj => {
      const list = TOPICS.filter(t => t.subj === sj), done = list.filter(t => state.done[t.id]).length;
      const sjOpen = cur ? byId[cur] && byId[cur].subj === sj : sj > 2 && !OUT[sj];  // 기말 기간: 기본으로 3·5과목 펼침 (시험 제외 과목은 접음)
      h += `<details class="sjd" ${sjOpen ? 'open' : ''}><summary class="subj"><span>${SUBJ[sj]}${outTag(sj)}</span><span>${done}/${list.length}</span></summary>`;
      [...new Set(list.map(t => t.group))].forEach(g => {
        const items = list.filter(t => t.group === g), open = items.some(t => t.id === cur) || (!cur && GNUM[sj + g] === 1);
        h += `<details class="grp" ${open ? 'open' : ''}><summary><span class="gn">${GNUM[sj + g]}</span>${g}<span class="cnt">${items.filter(t => state.done[t.id]).length}/${items.length}</span></summary>` +
          items.map(t => `<a class="nav-i${t.id === cur ? ' on' : ''}${state.done[t.id] ? ' done' : ''}" href="#/t/${t.id}"${t.id === cur ? ' aria-current="page"' : ''}><span class="nn">${NUM[t.id]}</span><span>${esc(t.title)}</span>${PROF.has(t.id) ? '<span class="prof-dot" title="교수님 언급"></span>' : ''}</a>`).join('') + '</details>';
      });
      h += '</details>';
    });
    side.innerHTML = '<nav class="side-links" aria-label="그 밖의 메뉴"><a href="#/quiz">중간 문제</a><a href="#/past">중간 기출</a><a href="#/cheat">핵심 요약</a><a href="#/scope">범위</a></nav>' + h;
  }
  const setNavTop = path => $$('.topnav a').forEach(a => { const on = a.getAttribute('href') === '#/' + path; a.classList.toggle('on', on); on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); });

  /* ───── 홈 ───── */
  function pageHome() {
    const tot = TOPICS.length, done = TOPICS.filter(t => state.done[t.id]).length, pct = Math.round(done / tot * 100);
    const rate = state.answered ? Math.round(state.correct / state.answered * 100) : 0, rv = reviewList().length;
    const hot = [['tree-traversal', '트리 순회'], ['driver-stub', '드라이버와 스텁'], ['blackbox', '영어 기출 (동치 분할)'], ['complexity', 'O(N log₂N)과 합병 정렬'], ['postfix', '중위 → 후위 변환'], ['ipsec', 'IPSec: AH · ESP'], ['gof-intro', 'GoF 23패턴'], ['vc-func', '버전 등록 6기능']];
    const FIN_HOT = [['db-normal', '정규화 도부이결다조'], ['db-transaction', '트랜잭션 ACID'], ['db-sql-class', 'SQL DDL · DML · DCL'], ['is-cost-estimate', '비용 산정 · LOC'], ['is-crypto', '암호 알고리즘'], ['is-dos-attack', '서비스 거부 공격']];
    const next = TOPICS.find(t => t.subj > 2 && !OUT[t.subj] && !state.done[t.id]) || TOPICS.find(t => !state.done[t.id]);  // 기말 범위 우선
    const book = sj => {
      const list = TOPICS.filter(t => t.subj === sj);
      return `<section class="book"><h2>${SUBJ[sj]}${outTag(sj)}</h2>${OUT[sj] ? outNote : ''}` + [...new Set(list.map(t => t.group))].map(g =>
        `<div class="ch"><h3><span class="gn">${GNUM[sj + g]}</span>${g}</h3><ol>` +
        list.filter(t => t.group === g).map(t => `<li class="${state.done[t.id] ? 'done' : ''}"><a href="#/t/${t.id}"><span class="nn">${NUM[t.id]}</span>${esc(t.title)}${PROF.has(t.id) ? profTag : ''}</a></li>`).join('') + '</ol></div>').join('') + '</section>';
    };
    return `<header class="hero"><p class="crumbs">기말 대비 3·5과목 (4과목은 시험 제외) · 1·2과목은 중간고사 지정 범위</p><h1>정보처리기사 학습 노트</h1>
      <p class="lead" style="max-width:none">3~5과목 개념·도해·예상문제 정리 — <span class="prof-tag">교수님 언급</span> 표시는 기말 대비 지정 <a href="#/scope"><b>${SCOPE.filter(x => x[0] > 2).length}개 항목</b></a></p>
      <div class="hero-act">${rv ? `<a class="btn pri" href="#/review">오답 ${rv}개 다시 풀기 →</a>` : next ? `<a class="btn pri" href="#/t/${next.id}" title="${esc(next.title)}">${done ? '이어서 학습' : '학습 시작'} · ${SUBJ[next.subj].split(' · ')[0]} ${NUM[next.id]} →</a>` : ''}<a class="btn" href="#/pastch">기말 기출</a><a class="btn" href="#/final">기말 문제풀이</a>${rv && next ? `<a class="btn" href="#/t/${next.id}">${done ? '이어서 학습' : '학습 시작'}</a>` : ''}<a class="btn" href="#/cards">암기카드</a></div></header>
      ${glSeen() ? '' : `<aside class="gl-promo" role="region" aria-label="영어 병기 안내"><button type="button" class="gl-x" data-gl-x aria-label="닫기" title="닫기">✕</button><div class="gl-t"><span class="gl-tag">NEW</span><h2>영어 용어도 같이 외우세요</h2><p>정처기 필기에는 <b>Coupling · Encapsulation · Waterfall</b> 같은 영어 용어가 자주 나옵니다. 보이는 방식을 골라 보세요.</p></div><div class="seg" role="group" aria-label="영어 병기 방식">${GL_MODES.map(m => `<button type="button" data-gl-set="${m[0]}">${m[2] === '호버' ? '마우스 올리면' : m[2] === '항상' ? '항상 보이기' : '끄기'}</button>`).join('')}</div><small>언제든 상단 바의 <b>EN</b> 버튼으로 바꿀 수 있어요</small></aside>`}
      <div class="stat"><div class="card hl"><div class="n">${ddayText()}</div><div class="l">기말 12/21(월) 09:00</div></div><div class="card"><div class="n">${state.days[dayKey()] || 0}</div><div class="l">오늘 푼 문제 · 연속 ${streak()}일</div></div><div class="card"><div class="n">${pct}%</div><div class="l">학습 진도 (${done}/${tot})${state.answered ? ` · 정답률 ${rate}%` : ''}</div></div><a class="card" href="#/review"><div class="n">${rv}</div><div class="l">기말 오답 (두 번 맞히면 빠짐)</div></a></div>
      <h2 class="plain">기말 자주 나오는 주제 (3·5과목)</h2><ul class="quick">${FIN_HOT.filter(([id]) => byId[id]).map(([id, l]) => `<li><a href="#/t/${id}">${l}</a></li>`).join('')}</ul>
      <div class="books">${SJS.filter(sj => sj > 2).map(book).join('')}</div>
      ${ytCards()}
      <details class="mid"><summary>중간고사 범위 (1·2과목) — 교수님 강조 항목과 목차</summary>
        <h2 class="plain">교수님 강조 항목</h2><ul class="quick">${hot.map(([id, l]) => `<li><a href="#/t/${id}">${l}</a></li>`).join('')}</ul>
        <div class="books">${SJS.filter(sj => sj <= 2).map(book).join('')}</div></details>
      <p class="note-s">문제 은행은 기출 유형을 바탕으로 만든 예상문제입니다. 용어는 수업 자료와 대조해 확인하세요.</p>`;
  }

  /* ───── 추천 유튜브 강의 (링크만, 임베드 없음) — 제목·채널은 oEmbed로 확인한 값 ───── */
  const YT = [
    ['3과목', 'JxuLMGJONfE', '', '3과목 데이터베이스 구축 30분 벼락치기', '해커스자격증'],
    ['3과목', 'KLj1U03HCNI', '', '절대족보 핵심이론 3과목 (데이터베이스 구축)', '이기적 영진닷컴'],
    ['3과목', '3UhMXtz8Xbg', '', 'DB 특강 — 정규화 정리', '흥달쌤'],
    ['3과목', '2aqz4x2dkjA', '', '정규화 과정', '시나공'],
    ['3과목', '10LzVUUqiDY', '', 'DB 특강 — SQL 기본 문법', '흥달쌤'],
    ['3과목', 'cnH4jLr-8G0', '', 'SQL', '시나공'],
    ['4과목', 'W5UyQK1UoiE', '', '4과목 프로그래밍 언어 활용 30분 벼락치기', '해커스자격증'],
    ['4과목', 'Oxjmb9rAsn8', '', '절대족보 핵심이론 4과목 (프로그래밍 언어 활용)', '이기적 영진닷컴'],
    ['4과목', 'Lj0EszeZo2A', 'PLniy99c_7ZfrVN_3-mhDUfTLxggLW23l7', 'C언어 특강 (재생목록)', '흥달쌤'],
    ['4과목', 'vPDQ4BpfymI', '', '서브넷 · 서브넷 마스크 특강', '흥달쌤'],
    ['4과목', 'VqztaboZUI0', '', '프로세스 스케줄링 — HRN', '흥달쌤'],
    ['4과목', '3gyCZpqi6OM', '', '프로세스 스케줄링 — FCFS', '흥달쌤'],
    ['4과목', 'qEgXhnujBA8', '', '페이지 교체 알고리즘 — FIFO', '흥달쌤'],
    ['4과목', '9CCAK-N8Nwg', '', '페이지 교체 알고리즘 — LRU', '흥달쌤'],
    ['4과목', '66lp--WeGpc', '', '5분 특강 — OSI 7계층', '흥달쌤'],
    ['4과목', 'w903b3QLkrQ', '', 'Q&A — OSI 7계층', '흥달쌤'],
    ['5과목', 'CZaHIHj1uTs', '', '5과목 정보시스템 구축 관리 30분 벼락치기', '해커스자격증'],
    ['5과목', 'LC3TWc_j6n4', '', '절대족보 핵심이론 5과목 (정보 시스템 구축 관리)', '이기적 영진닷컴'],
    ['5과목', 'nS1FF_3cF0E', '', 'COCOMO 모형 개요', '시나공'],
    ['5과목', 'bMpL2xOpOog', '', '암호화 알고리즘', '이기적 영진닷컴'],
    ['5과목', 'wFLTPPDHSYU', '', '올인원 5-3-3 암호 기술', '이기적 영진닷컴'],
    ['5과목', 'uXDwVZlAFaE', '', '올인원 5-3-1 보안 공격 및 예방', '이기적 영진닷컴'],
    ['5과목', '3fPg1qC_6bE', '', '보안 관련 용어', '시나공'],
    ['5과목', 'nu8iUJUqkcM', '', '네트워크 침해 공격 관련 용어', '시나공'],
    ['전 과목', 'b4pD7-pcbbo', 'PLniy99c_7ZfpURYCmquts3lQYWzFAIxod', '정보처리 필기 특강 (재생목록)', '흥달쌤'],
    ['전 과목', 'zpwuKWQnFAs', 'PLniy99c_7ZfoK3yxInpzddmVM-ncK6Tdl', '정보처리기사 필기 기출해설 (재생목록)', '흥달쌤'],
    ['전 과목', 'm9mVagWziO4', 'PLpYNFXUfkvDp1K-K7itQo2oKmq1KBVWJp', '2025 시나공 필기 기출문제집 해설 (재생목록)', '시나공'],
    ['전 과목', 'mAngwbea1Sw', '', '필기 전범위 빠른 요약', '해커스자격증'],
    ['전 과목', '1c2uwIj3diA', 'PLpYNFXUfkvDoCJvHfOAG9WPdrM3bpra-m', '2026 시나공 필기 총정리 (재생목록)', '시나공'],
    ['전 과목', 'bKaHDEkfPdw', 'PLpYNFXUfkvDqcRj4B7p43HPIXpCjcm8kk', '2026 시나공 필기 기본서 (재생목록)', '시나공'],
    ['전 과목', 'qYw6zn4H_F4', 'PL6i7rGeEmTvoea5d4Xr_Awhi_ES5GvkBA', '필기+실기 올인원 2026 (재생목록)', '이기적 영진닷컴'],
    ['전 과목', 'pj2pE5P81Ac', 'PL7Nlq9zvCybz-81BOPWI2Cp_N4vTNNsIH', '핵심요약 특강 (재생목록)', '해커스자격증'],
    ['전 과목', 'Zdh-hV2hPAQ', '', '자면서도 외우는 정처기 필수 용어 연속듣기', '해커스자격증'],
  ];
  const ytCards = () => `<div class="yt-head"><h2 class="plain">기말 추천 강의 (유튜브)</h2><button type="button" class="btn sm yt-more" aria-expanded="false">전체 보기 (${YT.length})</button></div><p class="en">계속 흘러갑니다 · 마우스를 올리면 멈추고 소리 없이 미리보기 · 누르면 바로 재생</p><div class="yt-wrap"><button type="button" class="yt-nav prev" aria-label="이전 강의">‹</button><div class="yt" tabindex="0" aria-label="추천 강의 목록 (옆으로 넘기기)">${YT.map(([tag, id, list, title, ch]) =>
    `<a class="yt-c" data-v="${id}" data-l="${list}" href="https://www.youtube.com/${list ? `playlist?list=${list}` : `watch?v=${id}`}" target="_blank" rel="noopener noreferrer"><span class="yt-th"><img src="https://i.ytimg.com/vi/${id}/mqdefault.jpg" alt="" loading="lazy" referrerpolicy="no-referrer" width="320" height="180"></span><span class="yt-t"><span class="chip">${tag}</span>${list ? '<span class="chip e">재생목록</span>' : ''}<b>${esc(title)}</b><small>${esc(ch)}</small></span></a>`).join('')}</div><button type="button" class="yt-nav next" aria-label="다음 강의">›</button></div>`;
  // 한 줄 자동 넘김(마우스·포커스가 있으면 멈춤) + 마우스를 올리면 0.6초 뒤 소리 없이 미리보기
  function initYt() {
    const box = $('.yt'); if (!box) return;
    const wrap = box.parentElement, more = $('.yt-more');
    // 끊김 없이 돌도록 카드를 한 벌 더 붙임(복제본은 보조기기·탭 이동에서 제외)
    $$('.yt-c', box).forEach(c => { const k = c.cloneNode(true); k.classList.add('dup'); k.setAttribute('aria-hidden', 'true'); k.tabIndex = -1; box.appendChild(k); });
    const half = () => box.scrollWidth / 2;
    const step = dir => { const w = box.querySelector('.yt-c').offsetWidth + 14; let x = box.scrollLeft + dir * w;
      if (x < 0) x += half(); box.scrollTo({ left: x % half(), behavior: 'smooth' }); };
    $('.yt-nav.prev').onclick = () => step(-1); $('.yt-nav.next').onclick = () => step(1);
    let hold = false, pos = 0, last = 0, pop = null, timer = null;  // pop: 떠 있는 미리보기 창
    ['mouseenter', 'focusin', 'touchstart'].forEach(e => wrap.addEventListener(e, () => { hold = true; }, { passive: true }));
    ['mouseleave', 'focusout', 'touchend'].forEach(e => wrap.addEventListener(e, () => { hold = false; pos = box.scrollLeft; }, { passive: true }));
    more.onclick = () => { const open = wrap.classList.toggle('open'); more.setAttribute('aria-expanded', open); more.textContent = open ? '접기' : `전체 보기 (${YT.length})`; if (!open) { box.scrollLeft = pos = 0; } };
    const tick = now => {
      if (!box.isConnected) return;  // 다른 페이지로 이동하면 멈춤
      const dt = last ? Math.min(now - last, 50) : 0; last = now;
      if (!hold && !pop && !document.hidden && !wrap.classList.contains('open')) { pos = (pos + dt * 0.04) % half(); box.scrollLeft = pos; }  // 초당 40px
      requestAnimationFrame(tick);
    };
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) requestAnimationFrame(tick);
    // 카드 누르면 모달 플레이어 (Ctrl/⌘ 클릭·가운데 클릭은 원래대로 새 탭)
    const embed = (c, auto) => `https://www.youtube-nocookie.com/embed/${c.dataset.l ? 'videoseries?list=' + c.dataset.l + '&' : c.dataset.v + '?'}${auto}playsinline=1&rel=0&modestbranding=1`;
    box.addEventListener('click', e => {
      const c = e.target.closest('.yt-c'); if (!c || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
      e.preventDefault(); openModal(c);
    });
    function openModal(c) {
      const d = document.createElement('dialog'); d.className = 'yt-modal'; d.setAttribute('aria-label', c.querySelector('b').textContent);
      d.innerHTML = `<div class="yt-mh"><b>${esc(c.querySelector('b').textContent)}</b><a class="btn sm" href="${c.href}" target="_blank" rel="noopener noreferrer">유튜브에서 보기</a><button type="button" class="gl-x" aria-label="닫기">✕</button></div><div class="yt-mv"><iframe src="${embed(c, 'autoplay=1&')}" title="${esc(c.querySelector('b').textContent)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe></div>`;
      d.querySelector('.gl-x').onclick = () => d.close();
      d.addEventListener('click', ev => { if (ev.target === d) d.close(); });  // 바깥 클릭으로 닫기
      d.addEventListener('close', () => d.remove());  // 닫으면 재생도 멈춤
      document.body.appendChild(d); hold = true;
      try { d.showModal(); } catch (err) { d.remove(); window.open(c.href, '_blank', 'noopener'); }
      d.addEventListener('close', () => { hold = false; });
    }
    if (!matchMedia('(hover: hover)').matches) return;  // 터치 기기는 미리보기 없음
    // 마우스를 올리면 카드 위로 큰 미리보기 창이 '뿅' 튀어나옴 (목록 밖에 띄워서 잘리지 않음)
    timer = null;
    const closePop = () => { clearTimeout(timer); if (!pop) return; const p = pop; pop = null; p.classList.remove('on'); setTimeout(() => p.remove(), 220); hold = wrap.matches(':hover'); };
    const showPop = c => {
      closePop();
      const r = c.getBoundingClientRect(), W = Math.min(560, innerWidth - 32), H = W * 9 / 16 + 64;
      const left = Math.max(16, Math.min(r.left + r.width / 2 - W / 2, innerWidth - W - 16)), top = Math.max(60, Math.min(r.top + r.height / 2 - H / 2, innerHeight - H - 16));
      const p = pop = document.createElement('div');
      p.y0 = scrollY;
      p.className = 'yt-pop'; p.setAttribute('aria-hidden', 'true');
      p.style.cssText = `left:${left}px;top:${top}px;width:${W}px;transform-origin:${r.left + r.width / 2 - left}px ${r.top + r.height / 2 - top}px`;
      p.innerHTML = `<div class="yt-pv"><img src="https://i.ytimg.com/vi/${c.dataset.v}/hqdefault.jpg" alt=""><iframe src="${embed(c, 'autoplay=1&mute=1&controls=0&')}" title="미리보기" tabindex="-1" allow="autoplay; encrypted-media"></iframe></div><div class="yt-pt">${c.querySelector('.yt-t').innerHTML}<span class="yt-hint">눌러서 재생 ▶</span></div>`;
      const f = p.querySelector('iframe'); f.onload = () => setTimeout(() => f.classList.add('on'), 450);
      p.addEventListener('mouseleave', closePop);
      p.addEventListener('click', () => { closePop(); openModal(c); });
      document.body.appendChild(p);
      requestAnimationFrame(() => p.classList.add('on'));
    };
    $$('.yt-c', box).forEach(c => {
      c.addEventListener('mouseenter', () => { clearTimeout(timer); timer = setTimeout(() => showPop(c), 380); });
      c.addEventListener('mouseleave', e => { clearTimeout(timer); if (pop && !pop.contains(e.relatedTarget)) closePop(); });
    });
    const onScroll = () => { if (pop && Math.abs(scrollY - pop.y0) > 40) closePop(); };  // 페이지를 실제로 스크롤할 때만 닫음
    window.addEventListener('scroll', onScroll, { passive: true });
    const stop = new MutationObserver(() => { if (!box.isConnected) { closePop(); stop.disconnect(); window.removeEventListener('scroll', onScroll); } });
    stop.observe(main, { childList: true });
  }

  /* ───── 학습 페이지 ───── */
  function pageTopic(id) {
    const t = byId[id];
    if (!t) return '<article class="article"><h1>페이지를 찾을 수 없습니다</h1><a href="#/">홈으로</a></article>';
    const i = TOPICS.indexOf(t), prev = TOPICS[i - 1], next = TOPICS[i + 1];
    const qn = QUIZ.filter(q => q.t === id).length;
    const doneBtn = `<button class="btn ${state.done[id] ? 'on' : 'pri'}" data-done>${state.done[id] ? '학습 완료 (취소)' : '학습 완료로 표시'}</button>`;
    return `<article class="article"><header class="th"><p class="crumbs">${SUBJ[t.subj].split(' · ')[0]} / ${GNUM[t.subj + t.group]} ${esc(t.group)} / <span style="color:var(--accent)">${NUM[id]}</span></p><h1${t.en ? ` class="gl" data-en="${esc(t.en)}"` : ''}>${PROF.has(id) ? withTag(esc(t.title)) : esc(t.title)}</h1>${t.en ? `<span class="en">${esc(t.en)}</span>` : ''}</header>
      ${OUT[t.subj] ? outNote : ''}
      ${PROF.has(id) ? '<p class="note-s"><span class="prof-tag">교수님 언급</span> 표시가 붙은 섹션이 교수님이 기말 대비로 짚어 주신 부분입니다.</p>' : ''}
      ${t.exam ? `<div class="callout exam"><b>출제 포인트</b>${t.exam}</div>` : ''}
      ${t.body}
      <div class="donebar">${doneBtn}${qn ? `<a class="btn" href="#/${t.subj > 2 ? 'final' : 'quiz'}?topic=${id}">이 주제 문제 (${qn})</a>` : ''}${t.cards.length ? `<a class="btn" href="#/cards?topic=${id}">암기카드 (${t.cards.length})</a>` : ''}</div>
      <nav class="pager">${prev ? `<a href="#/t/${prev.id}"><small>이전 · ${NUM[prev.id]}</small>${esc(prev.title)}</a>` : '<span></span>'}${next ? `<a class="next" href="#/t/${next.id}"><small>다음 · ${NUM[next.id]}</small>${esc(next.title)}</a>` : ''}</nav></article>
      <aside class="rail"><nav class="toc" aria-label="이 페이지"><h4>이 페이지</h4><div id="tocList"></div></nav>
      <div class="rail-act">${doneBtn}${qn ? `<a href="#/${t.subj > 2 ? 'final' : 'quiz'}?topic=${id}">문제 풀기 (${qn})</a>` : ''}${t.cards.length ? `<a href="#/cards?topic=${id}">암기카드 (${t.cards.length})</a>` : ''}</div></aside>`;
  }

  /* ───── 시험 범위 ───── */
  function pageScope() {
    const row = ([s, label, id]) => `<div class="scope-row ${state.done[id] ? 'done' : ''}"><span class="st">${state.done[id] ? '✔' : '○'}</span><a href="#/t/${id}">${esc(label)}</a></div>`;
    const sjs = [...new Set(SCOPE.map(x => x[0]))].sort((a, b) => (b > 2) - (a > 2) || a - b);  // 기말(3·5과목) 먼저
    return `<h1>시험 범위 체크리스트</h1><p class="en">교수님이 지정해 준 항목 전체 — 클릭하면 해당 학습 페이지로 이동합니다.</p><p class="note-s"><span class="prof-tag">교수님 언급</span> 학습 페이지에서는 이 표시로 찾을 수 있습니다.</p>
      ${sjs.map(s => `<h2>${SUBJ[s]} <small>${s > 2 ? '기말 · 교수님 언급' : '중간'} · ${SCOPE.filter(x => x[0] === s).length}개</small></h2><div class="card">${SCOPE.filter(x => x[0] === s).map(row).join('')}</div>`).join('')}`;
  }

  /* ───── 암기카드 ───── */
  function pageCards(params) {
    const topic = byId[params.get('topic')] ? params.get('topic') : null;  // 잘못된 topic 값은 무시
    let deck = [];
    TOPICS.forEach(t => { if (!topic || t.id === topic) t.cards.forEach((c, k) => deck.push({ id: t.id + ':' + k, t: t.id, q: c[0], a: c[1], s: t.subj })); });
    return { deck, html: `<h1>암기카드</h1><p class="en">${topic ? esc(byId[topic].title) + ' 주제' : '전체 주제'} — ${deck.length}장 · 카드를 클릭하면 뒤집힙니다 (Space: 뒤집기, ←/→ 이동)</p>
      <div class="ctl" style="display:flex;gap:8px;flex-wrap:wrap"><span class="seg" id="cSubj"><button data-s="0" class="on">전체</button>${SJS.map(sj => `<button data-s="${sj}">${sj}과목</button>`).join('')}</span><span class="seg" id="cMode"><button data-m="all" class="on">모든 카드</button><button data-m="unk">모르는 카드만</button></span><button class="btn sm" id="cShuf">섞기</button>${topic ? '<a class="btn sm" href="#/cards">전체 보기</a>' : ''}</div>
      <div id="cArea"></div>` };
  }
  function initCards(deck) {
    let s = 0, mode = 'all', idx = 0, cur = deck.slice();
    const area = $('#cArea');
    const apply = () => { cur = deck.filter(c => (!s || c.s === s) && (mode === 'all' || !state.known[c.id])); idx = Math.min(idx, Math.max(cur.length - 1, 0)); draw(); };
    const draw = () => {
      if (!cur.length) { area.innerHTML = '<div class="card" style="text-align:center">표시할 카드가 없습니다</div>'; return; }
      const c = cur[idx];
      area.innerHTML = `<div class="fc" id="fc"><div class="fc-in"><div class="fc-f"><small>${SUBJ[c.s]} · ${esc(byId[c.t].title)}</small>${esc(c.q)}</div><div class="fc-b"><small>정답</small>${esc(c.a)}</div></div></div>
        <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;align-items:center"><button class="btn" id="cP">◀</button><span>${idx + 1} / ${cur.length}</span><button class="btn" id="cN">▶</button></div>
        <div style="display:flex;gap:8px;justify-content:center;margin-top:10px"><button class="btn" id="cNo">모름</button><button class="btn pri" id="cYes">암기 완료</button></div>`;
      $('#fc').onclick = () => $('#fc').classList.toggle('flip');
      $('#cP').onclick = () => { idx = (idx - 1 + cur.length) % cur.length; draw(); };
      $('#cN').onclick = () => { idx = (idx + 1) % cur.length; draw(); };
      $('#cYes').onclick = () => { state.known[c.id] = 1; save(); mode === 'unk' ? apply() : (idx = (idx + 1) % cur.length, draw()); };
      $('#cNo').onclick = () => { delete state.known[c.id]; save(); idx = (idx + 1) % cur.length; draw(); };
    };
    $$('#cSubj button').forEach(b => b.onclick = () => { s = +b.dataset.s; $$('#cSubj button').forEach(x => x.classList.toggle('on', x === b)); idx = 0; apply(); });
    $$('#cMode button').forEach(b => b.onclick = () => { mode = b.dataset.m; $$('#cMode button').forEach(x => x.classList.toggle('on', x === b)); idx = 0; apply(); });
    $('#cShuf').onclick = () => { deck.sort(() => Math.random() - .5); idx = 0; apply(); };
    App.key = e => { const t = e.target.tagName; if (t === 'INPUT' || t === 'TEXTAREA') return; if (e.key === ' ') { e.preventDefault(); $('#fc') && $('#fc').classList.toggle('flip'); } else if (e.key === 'ArrowRight') $('#cN') && $('#cN').click(); else if (e.key === 'ArrowLeft') $('#cP') && $('#cP').click(); };
    apply();
  }

  /* ───── 퀴즈 ───── */
  /* 중간(1·2과목)과 기말(3~5과목) 문제풀이를 나눔: 현재 페이지의 과목 목록 */
  let QS = [1, 2];
  const inQS = q => QS.includes(byId[q.t].subj);
  function pageQuiz(params, fin) {
    QS = SJS.filter(sj => fin ? sj > 2 : sj <= 2);
    const topic = byId[params.get('topic')] ? params.get('topic') : null;  // 잘못된 topic 값은 무시
    const topicOpts = TOPICS.filter(t => QS.includes(t.subj)).map(t => `<option value="${t.id}" ${t.id === topic ? 'selected' : ''}>${t.subj}과목 · ${esc(t.title)}</option>`).join('');
    return `<div class="qwrap"><h1>${fin ? '기말 문제풀이 (3~5과목)' : '중간 문제풀이 (1·2과목)'}</h1><p class="en">보기 순서는 매번 섞입니다. 틀린 문제는 오답 노트에 자동 저장됩니다.</p>
      ${fin ? '<div class="callout warn"><b>시험 범위 제외</b>4과목(프로그래밍 언어 활용)은 기말고사에 <b>출제되지 않습니다</b>. 그래서 <b>전체</b>와 <b>모의고사</b>는 3·5과목 문제만 냅니다. 4과목 문제는 범위에서 직접 고르면 풀 수 있습니다.</div>' : `<div class="callout warn"><b>교재 문제집 추천</b>이곳의 문제는 개념 확인용 예상문제입니다. 문제 풀이는 <b>교재 기출문제집 1과목·2과목</b>을 푸는 것을 더 추천합니다(교수님 권장). 풀다가 막힌 주제를 여기서 찾아 복습하세요.</div>`}
      <div class="card"><div style="display:grid;gap:10px">
        <label>범위 <select id="qScope"><option value="all">전체</option>${QS.map(sj => `<option value="${sj}">${SUBJ[sj]} (${QUIZ.filter(q => byId[q.t].subj === sj).length})${OUT[sj] ? ' · 시험 제외' : ''}</option>`).join('')}<option value="topic" ${topic ? 'selected' : ''}>특정 주제</option>${fin ? '' : '<option value="prof">교수님 언급 문제(영어·복잡도·패턴)</option>'}<option value="wrong">오답 노트 (${wrongN()})</option></select></label>
        <label id="qTopicW" style="${topic ? '' : 'display:none'}">주제 <select id="qTopic">${topicOpts}</select></label>
        <label>문항 수 <select id="qN"><option>10</option><option>20</option><option>30</option><option value="999">전부</option></select></label>
        <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn pri" id="qGo">시작</button><button class="btn" id="qMock">모의고사 (각 과목 10문항 · 총 ${QS.filter(sj => !OUT[sj]).length * 10})</button><button class="btn" id="qNote">오답 노트 보기 (${wrongN()})</button></div></div></div>
      <div id="qArea"></div></div>`;
  }
  const wrongN = () => QUIZ.filter(q => inQS(q) && state.wrong.includes(q.id)).length;
  function initQuiz() {
    const sc = $('#qScope');
    sc.onchange = () => { $('#qTopicW').style.display = sc.value === 'topic' ? '' : 'none'; };
    const pick = (list, n) => list.slice().sort(() => Math.random() - .5).slice(0, n);
    const start = qs => { if (!qs.length) { $('#qArea').innerHTML = '<div class="callout warn"><b>알림</b>해당 조건의 문제가 없습니다.</div>'; return; } run(qs); };
    $('#qGo').onclick = () => {
      const v = sc.value, n = +$('#qN').value;
      let l = QUIZ.filter(inQS);
      if (v === 'all') l = l.filter(q => !OUT[byId[q.t].subj]);  // 전체 = 시험에 나오는 과목만
      if (+v) l = QUIZ.filter(q => byId[q.t].subj === +v);
      else if (v === 'topic') l = QUIZ.filter(q => q.t === $('#qTopic').value);
      else if (v === 'prof') l = QUIZ.filter(q => q.src === 'prof');
      else if (v === 'wrong') l = l.filter(q => state.wrong.includes(q.id));
      start(pick(l, n));
    };
    $('#qMock').onclick = () => start(QS.filter(sj => !OUT[sj]).flatMap(sj => pick(QUIZ.filter(q => byId[q.t].subj === sj), 10)));
    const wr = () => QUIZ.filter(q => inQS(q) && state.wrong.includes(q.id));
    $('#qNote').onclick = () => showNote('wrong', wr(), q => byId[q.t].title, () => start(pick(wr(), 999)));
    if (sc.value === 'topic') $('#qGo').click();
  }
  function run(qs) {
    let i = 0, ok = 0; const wrongs = [], area = $('#qArea');
    const show = () => {
      if (i >= qs.length) {
        const pct = Math.round(ok / qs.length * 100);
        area.innerHTML = `<div class="card"><h2 style="margin-top:0">결과: ${ok} / ${qs.length} (${pct}%)</h2><div class="bar b"><i style="width:${pct}%"></i></div>${wrongs.length ? '' : '<p>전 문항 정답입니다.</p>'}<div class="hero-act"><button class="btn pri" id="qAgain">다시 풀기</button>${wrongs.length ? `<a class="btn" href="#/review">오답 복습으로 →</a>` : ''}</div></div>${wrongs.length ? `<h2>틀린 문제 ${wrongs.length}개</h2>${wrongs.map(q => reviewCard(q)).join('')}` : ''}`;
        $('#qAgain').onclick = () => run(qs[0].src === 'past' ? qs : qs.slice().sort(() => Math.random() - .5));
        return;
      }
      // 키보드: 1~4로 보기 선택, Enter로 다음 문제 (이 화면에서만 — 페이지를 떠나면 App.key가 지워짐)
      App.key = e => { if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return; const bs = $$('.q-opt', area), n = +e.key;
        if (n >= 1 && n <= bs.length && bs[0] && !bs[0].disabled) bs[n - 1].click();
        else if (e.key === 'Enter' && $('#qNext') && document.activeElement !== $('#qNext')) { e.preventDefault(); $('#qNext').click(); } };
      const q = qs[i], past = q.src === 'past', order = q.opts.map((_, k) => k);
      if (!past) order.sort(() => Math.random() - .5);
      area.innerHTML = `<div class="card"><div class="q-head"><span class="chip">${i + 1} / ${qs.length}</span><span class="chip a">${past ? esc(q.tag) : esc(byId[q.t].title)}</span>${dupChip(q)}${q.src === 'prof' ? '<span class="chip e">교수님 언급</span>' : ''}</div><div class="bar" style="margin-bottom:10px"><i style="width:${i / qs.length * 100}%"></i></div>
        <div class="q-text">${esc(q.q)}</div>${(q.img || []).map(src => `<img class="q-img" src="${src}" alt="문제 그림">`).join('')}${(q.svg || []).map(x => `<div class="q-fig">${x}</div>`).join('')}${order.map((k, n) => `<button class="q-opt" data-k="${k}">${past ? '①②③④'[k] : n + 1 + '.'} ${esc(q.opts[k])}</button>`).join('')}<div class="q-exp" id="qExp" role="status"></div></div>`;
      $$('.q-opt', area).forEach(b => b.onclick = () => {
        const k = +b.dataset.k, right = k === q.a;
        $$('.q-opt', area).forEach(x => { x.disabled = true; if (+x.dataset.k === q.a) x.classList.add('ok'); });
        if (!right) b.classList.add('no');
        $$('.q-opt', area).forEach(x => { if (+x.dataset.k === q.a) x.insertAdjacentHTML('beforeend', '<em class="q-mark">✓ 정답</em>'); });
        if (!right) b.insertAdjacentHTML('beforeend', '<em class="q-mark">✗ 내 답</em>');
        if (right) ok++; else wrongs.push(q);
        const note = past ? 'pastWrong' : 'wrong';  // 기출과 예상문제 오답 노트는 따로 저장
        if (!past) { state.answered++; if (right) state.correct++; }
        state.days[dayKey()] = (state.days[dayKey()] || 0) + 1;  // 오늘 푼 문제 수(기출 포함)
        const wid = q.wid || q.id, wasWrong = state[note].includes(wid);
        if (past && !state.pastDone.includes(wid)) state.pastDone.push(wid);
        // 오답 노트의 문제는 두 번 맞혀야 빠진다 (찍어서 맞힌 경우 대비)
        if (right) { if (state[note].includes(wid) && (state.hit[wid] = (state.hit[wid] || 0) + 1) >= 2) { state[note] = state[note].filter(w => w !== wid); delete state.hit[wid]; } }
        else { state.pick[wid] = k; delete state.hit[wid]; if (!state[note].includes(wid)) state[note].push(wid); }
        save();
        const hitMsg = !right ? '' : state.hit[wid] === 1 ? '<p class="hit">오답 노트 1/2 맞힘 — 한 번 더 맞히면 빠집니다</p>' : wasWrong ? '<p class="hit">2/2 맞힘 — 오답 노트에서 뺐어요</p>' : '';
        $('#qExp').innerHTML = `<div class="callout ${right ? 'tip' : 'exam'}"><b>${right ? '정답' : '오답'}</b>${past ? `정답은 ${'①②③④'[q.a]} ${esc(q.opts[q.a])}${q.exp ? `<br>${esc(q.exp)}` : ''}${q.t ? ` <a href="#/t/${q.t}">개념 보기 →</a>` : ''}` : `${esc(q.exp)} <a href="#/t/${q.t}">개념 보기 →</a>`}</div>${hitMsg}${askBox(q, k)}<button class="btn pri" id="qNext">${i + 1 < qs.length ? '다음 문제' : '결과 보기'} <kbd>Enter</kbd></button>`;
        $('#qNext').onclick = () => { i++; show(); };
        $('#qNext').focus({ preventScroll: true });
      });
    };
    show();
    area.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /* ───── 오답 노트 보기: 문제 · 내 답 · 정답 · 해설을 한눈에 ───── */
  function reviewCard(q, del) {
    const past = q.src === 'past', mine = state.pick[q.wid || q.id];
    return `<div class="card rv"><div class="q-head"><span><span class="chip a">${past ? esc(q.tag) : esc(byId[q.t].title)}</span>${dupChip(q)}</span>${del ? `<button class="rv-del" data-del="${q.wid || q.id}" title="오답 노트에서 빼기">✓ 외웠음</button>` : ''}</div>
      <div class="rv-q">${esc(q.q)}</div>${(q.img || []).map(src => `<img class="q-img" src="${src}" alt="문제 그림">`).join('')}${(q.svg || []).map(x => `<div class="q-fig">${x}</div>`).join('')}
      <ol class="rv-opts">${q.opts.map((o, k) => `<li class="${k === q.a ? 'ok' : k === mine ? 'no' : ''}"><span>${'①②③④⑤'[k]}</span>${esc(o)}${k === q.a ? '<em>정답</em>' : k === mine ? '<em>내 답</em>' : ''}</li>`).join('')}</ol>
      ${q.exp ? `<div class="rv-exp">${esc(q.exp)}${q.t ? ` <a href="#/t/${q.t}">개념 보기 →</a>` : ''}</div>` : ''}${askBox(q, mine)}</div>`;
  }

  /* ───── 더 물어보기: 로컬 serve.py 의 /ask 가 claude -p 로 답한다 (Pages 에선 숨김) ───── */
  const ASKQ = {};
  fetch('ask').then(r => r.ok && r.json()).then(j => j && j.ok && document.body.classList.add('ask-on')).catch(() => {});
  function askBox(q, mine) {
    ASKQ[q.id] = q;
    return `<details class="ask"><summary>💬 더 물어보기</summary><div class="ask-log"></div>
      <form class="ask-f" data-id="${q.id}" data-mine="${mine == null ? '' : mine}"><input placeholder="예: 왜 ③은 아니야? / 비슷한 개념 정리해줘" required><button class="btn">질문</button></form></details>`;
  }
  document.addEventListener('submit', async e => {
    const f = e.target.closest('.ask-f'); if (!f) return;
    e.preventDefault();
    const q = ASKQ[f.dataset.id], inp = f.querySelector('input'), log = f.previousElementSibling, text = inp.value.trim();
    if (!q || !text) return;
    const N = '①②③④⑤', mine = f.dataset.mine === '' ? null : +f.dataset.mine;
    const prev = $$('.ask-m', log).map(m => `${m.classList.contains('me') ? '학생' : '선생님'}: ${m.textContent}`).join('\n');
    const prompt = `[문제] ${q.q}\n${q.opts.map((o, k) => `${N[k]} ${o}`).join('\n')}\n[정답] ${N[q.a]}${mine != null ? `\n[학생이 고른 답] ${N[mine]}` : ''}${q.exp ? `\n[해설] ${q.exp}` : ''}${q.img && q.img.length ? '\n(이 문제에는 그림이 있지만 전달되지 않았다)' : ''}${prev ? `\n\n[지금까지 대화]\n${prev}` : ''}\n\n[질문] ${text}`;
    log.insertAdjacentHTML('beforeend', `<div class="ask-m me">${esc(text)}</div><div class="ask-m ai wait">생각 중…</div>`);
    const out = log.lastElementChild; inp.value = ''; f.querySelector('button').disabled = true;
    try {
      const r = await fetch('ask', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prompt }) });
      const j = await r.json();
      out.innerHTML = j.answer ? esc(j.answer).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>') : esc(`오류: ${j.error || r.status}`);
    } catch (err) { out.textContent = '오류: serve.py 서버에 연결할 수 없습니다'; }
    out.classList.remove('wait'); f.querySelector('button').disabled = false;
  });
  function showNote(key, list, groupOf, retry) {
    const area = $('#qArea'), groups = {};
    list.forEach(q => (groups[groupOf(q)] = groups[groupOf(q)] || []).push(q));
    area.innerHTML = list.length ? `<div class="rv-top"><h2>오답 노트 · ${list.length}문제</h2><button class="btn pri" id="nRetry">오답만 다시 풀기</button></div>
      ${Object.entries(groups).map(([g, qs]) => `<h3 class="rv-g">${esc(g)} <small>${qs.length}</small></h3>${qs.map(q => reviewCard(q, true)).join('')}`).join('')}`
      : '<div class="callout tip"><b>오답 노트가 비었습니다</b>틀린 문제가 생기면 여기에 모입니다.</div>';
    if (!list.length) return;
    $('#nRetry').onclick = retry;
    $$('[data-del]', area).forEach(b => b.onclick = () => {
      if (!confirm('오답 노트에서 뺄까요?')) return;
      const q = list.find(x => String(x.wid || x.id) === b.dataset.del), k = typeof key === 'function' ? key(q) : key;
      state[k] = state[k].filter(w => String(w) !== b.dataset.del); delete state.hit[b.dataset.del]; save();
      showNote(key, list.filter(x => x !== q), groupOf, retry);
    });
    area.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /* ───── 기출문제  ───── */
  const PAST = (window.PAST || []).map(e => ({ ...e, qs: e.qs.map(q => ({ id: `p${e.id}-${q.n}`, src: 'past', tag: `${e.title} ${q.n}번`, exp: ((window.PAST_EXP || {})[e.id] || [])[q.n - 1] || '', subj: q.subj, q: q.q, opts: q.o, a: q.a - 1, img: q.img, svg: q.svg })) }));
  /* 3·5과목 장별 기출 (교재 기출문제은행): 기출 오답·푼 기록 저장소를 같이 쓴다 */
  const PCH = (window.PAST_CH || []).map(e => ({ ...e, qs: e.qs.map(q => ({ id: `c${e.id}-${q.n}`, wid: `c${e.id}-${q.n}`, src: 'past', tag: `${e.title} ${q.n}번`, exp: q.exp, t: q.t, subj: e.subj, q: q.q, opts: q.o, a: q.a - 1, svg: q.svg, seen: q.y.map(y => ({ tag: `20${y.replace('.', '년 ')}월` })) })) }));
  const PCH_ALL = PCH.flatMap(e => e.qs);
  /* 기출에서 반복되는 오답 함정 (시험 직전 훑어보기용) */
  const TRAPS = `<details class="card"><summary><b>자주 나오는 함정 모음</b> — 시험 직전에 훑어보기</summary><div class="tw"><table><tr><th>틀린 말 (함정)</th><th>바른 말</th></tr>${[
    ['뷰는 물리적으로 존재한다', '뷰는 가상 테이블 — 논리적으로만 존재, 삽입·갱신·삭제에 제약 있음'],
    ['기본 테이블을 지워도 뷰는 남는다', '기본 테이블을 지우면 뷰도 같이 삭제'],
    ['속성의 수 = Cardinality', '속성(열) 수 = 차수(Degree), 튜플(행) 수 = 카디널리티'],
    ['튜플에는 순서가 있다', '튜플은 순서 없음, 중복 없음, 속성 값은 원자값'],
    ['외래키는 NULL을 가질 수 없다', 'NULL 불가는 기본키(개체 무결성). 외래키는 NULL 가능'],
    ['유일성만 만족 = 후보키', '유일성만 = 슈퍼키, 유일성 + 최소성 = 후보키'],
    ['결정자가 모두 후보키 = 4NF', '그건 BCNF. 4NF = 다치 종속 제거, 5NF = 조인 종속 제거'],
    ['카티션 프로덕트: 차수·카디널리티 모두 곱한다', '차수는 더하고, 카디널리티는 곱한다'],
    ['관계대수는 프레디킷 해석 기반', '프레디킷 해석 기반은 관계해석(비절차적). 관계대수는 절차적'],
    ['이상 = 삽입·삭제·갱신·검색', '이상은 삽입·삭제·갱신 3가지뿐'],
    ['Commit·Rollback = 일관성 보장', 'Commit·Rollback = 원자성 보장'],
    ['DISTINCT는 WHERE 절에 쓴다', 'DISTINCT는 SELECT 절에 쓴다'],
    ['BETWEEN 170 OR 180', 'BETWEEN 170 AND 180 (양 끝 포함: >= AND <=)'],
    ['GRANT·REVOKE는 DDL', 'GRANT·REVOKE는 DCL. CREATE·ALTER·DROP이 DDL'],
    ['DROP ... RESTRICT면 참조하는 것까지 삭제', 'RESTRICT = 참조 중이면 삭제 거부, CASCADE = 연쇄 삭제'],
    ['인덱스는 사용자가 변경할 수 없다 / 추가는 ADD', '사용자가 CREATE INDEX · DROP INDEX로 관리'],
    ['데이터 사전은 사용자가 수정·검색 불가', '검색(SELECT)은 가능, 갱신은 DBMS가 자동으로'],
    ['로킹 단위가 작으면 병행성이 낮다', '단위가 작을수록 병행성↑ 오버헤드↑ / 클수록 병행성↓ 오버헤드↓'],
    ['공개키 방식은 사용자가 늘면 키가 많아진다', '그건 대칭키(n(n-1)/2개). 공개키는 1인당 2개(2n)'],
    ['SHA · MD5는 복호화할 수 있는 암호', '일방향 해시(복호화 불가). DES·AES는 블록 대칭키, RSA는 공개키'],
    ['Smurf는 멀티캐스트를 이용', 'Smurf = 브로드캐스트로 ICMP 응답을 몰아줌. Land = 출발지 IP = 목적지 IP'],
    ['지문은 소유 기반 / 패턴·QR은 존재 기반', '지식(PW·PIN) · 소유(카드·OTP·토큰) · 존재(지문·홍채) · 행위(서명·음성)'],
    ['DAS는 네트워크로 파일 접근·저장장치 공유', 'DAS = 서버에 직접 연결, NAS = 네트워크로 파일 접근, SAN = 저장장치 공유·단일화'],
    ['은행원 알고리즘 = 예방(Prevention)', '은행원 알고리즘 = 회피(Avoidance)'],
    ['σ는 열, π는 행 추출', 'σ(Select) = 행(수평), π(Project) = 열(수직)'],
    ['트랜잭션 인터페이스 설계는 물리 설계', '트랜잭션 인터페이스·스키마 평가 = 논리 설계, 레코드 양식·접근 경로 = 물리 설계'],
    ['상위 CASE가 전체 소스 코드 생성', '코드 생성은 하위 CASE. 상위 CASE = 모델 모순 검사·오류 검증·DFD 작성'],
    ['CMMI 단계에 반복이 있다', 'CMMI = 초기 · 관리 · 정의 · 정량적 관리 · 최적화'],
    ['RIP는 EGP', 'RIP·OSPF는 IGP. RIP = 홉 수 최대 15, OSPF = Dijkstra'],
    ['프레임워크는 사용자 코드가 흐름을 제어', '제어의 역전 — 프레임워크가 흐름을 제어'],
    ['COCOMO는 UFP를 계산한다', 'UFP는 FP 기법. COCOMO = LOC 기반, 조직형·반분리형·내장형'],
    ['HIDS는 외부 침입 감시', 'HIDS = 호스트(내부) 감시, NIDS = 네트워크(외부) 감시'],
  ].map(([a, b]) => `<tr><td>✗ ${a}</td><td>${b}</td></tr>`).join('')}</table></div></details>`;
  /* 기말 오답 복습: 기말 예상문제(wrong)와 기말 기출(pastWrong)을 화면에서만 합친다 — 저장은 따로 */
  const reviewList = () => QUIZ.filter(q => byId[q.t].subj > 2 && !OUT[byId[q.t].subj] && state.wrong.includes(q.id)).concat(PCH_ALL.filter(q => state.pastWrong.includes(q.id)));
  function pageReview() {
    return `<div class="qwrap"><h1>기말 오답 복습</h1><p class="en">기말 문제와 기말 기출에서 틀린 문제를 한곳에 모았습니다. 오답은 <b>두 번 맞혀야</b> 목록에서 빠집니다.</p><div id="qArea"></div></div>`;
  }
  function initReview() {
    showNote(q => q.src === 'past' ? 'pastWrong' : 'wrong', reviewList(), q => q.src === 'past' ? q.tag.replace(/ \d+번$/, '') : SUBJ[byId[q.t].subj] + ' 예상문제', () => run(reviewList().sort(() => Math.random() - .5)));
  }
  function pagePastCh() {
    return `<div class="qwrap"><h1>기말 기출</h1><p class="en">3·5과목 장별 기출문제은행 (교재 장별 문제 ${PCH_ALL.length}문항)</p>
      <div class="quick-go" role="group" aria-label="바로 시작"><button class="btn pri" data-go="3">3회 이상 빈출 ${PCH_ALL.filter(q => q.seen.length >= 3).length}문제</button><button class="btn" data-go="2">2회 이상 빈출 ${PCH_ALL.filter(q => q.seen.length >= 2).length}문제</button><button class="btn" data-go="new">안 푼 문제 ${PCH_ALL.filter(q => !state.pastDone.includes(q.id)).length}개</button></div>
      <details class="card pick"><summary>직접 고르기 (장 · 빈출 · 순서)</summary><div style="display:grid;gap:10px;margin-top:12px">
        <label>범위 <select id="cRound">${PCH.map(e => `<option value="${e.id}">${e.title} (${e.qs.length})</option>`).join('')}<option value="s3">3과목 전체</option><option value="s5">5과목 전체</option><option value="all">전체</option></select></label>
        <label>빈출 <select id="cHot"><option value="0">전부</option><option value="2">2회 이상 출제 (${PCH_ALL.filter(q => q.seen.length >= 2).length})</option><option value="3">3회 이상 출제 (${PCH_ALL.filter(q => q.seen.length >= 3).length})</option></select></label>
        <label>문제 <select id="cOnly"><option value="0">전부</option><option value="1">안 푼 문제만</option></select></label>
        <label>순서 <select id="cOrder"><option value="orig">교재 순서</option><option value="shuf">섞기</option></select></label>
        <p class="en" style="margin:0">푼 문제 ${PCH_ALL.filter(q => state.pastDone.includes(q.id)).length} / ${PCH_ALL.length}</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn pri" id="cGo">시작</button><button class="btn" id="cNote">오답 노트 보기 (${PCH_ALL.filter(q => state.pastWrong.includes(q.id)).length})</button></div></div></details>${TRAPS}<div id="qArea"></div></div>`;
  }
  function initPastCh() {
    $('#cGo').onclick = () => {
      const r = $('#cRound').value, only = $('#cOnly').value === '1', hot = +$('#cHot').value;
      const qs = (r === 'all' ? PCH_ALL : r[0] === 's' && r.length === 2 ? PCH_ALL.filter(q => q.subj === +r[1]) : PCH.find(e => e.id === r).qs).filter(q => q.seen.length >= hot && !(only && state.pastDone.includes(q.id)));
      if (!qs.length) { $('#qArea').innerHTML = '<div class="callout tip"><b>다 풀었습니다</b>이 범위에 안 푼 문제가 없습니다.</div>'; return; }
      run($('#cOrder').value === 'shuf' ? qs.slice().sort(() => Math.random() - .5) : qs);
    };
    // 바로 시작: 버튼 이름 그대로의 조건으로 섞어서 푼다 (아래 '직접 고르기' 값은 건드리지 않음)
    $$('[data-go]').forEach(b => b.onclick = () => { const g = b.dataset.go;
      const qs = PCH_ALL.filter(q => g === 'new' ? !state.pastDone.includes(q.id) : q.seen.length >= +g);
      if (!qs.length) { $('#qArea').innerHTML = '<div class="callout tip"><b>다 풀었습니다</b>안 푼 문제가 없습니다.</div>'; return; }
      run(qs.slice().sort(() => Math.random() - .5)); });
    const wrong = () => PCH_ALL.filter(q => state.pastWrong.includes(q.id));
    $('#cNote').onclick = () => showNote('pastWrong', wrong(), q => q.tag.replace(/ \d+번$/, ''), () => run(wrong().sort(() => Math.random() - .5)));
  }
  /* 회차 간 같은 문제(문장+보기 동일) 묶기: q.seen = 같은 문제 목록, q.wid = 오답 노트에 쓰는 대표 id */
  const norm = t => t.replace(/[\s.,·ㆍ()?"'“”‘’-]/g, ''), seen = {};
  PAST.forEach(e => e.qs.forEach(q => { q.key = norm(q.q) + '|' + q.opts.map(norm).sort().join('/'); (seen[q.key] = seen[q.key] || []).push(q); q.seen = seen[q.key]; q.wid = q.seen[0].id; }));
  const PAST_UNIQ = PAST.flatMap(e => e.qs).filter(q => q.wid === q.id);
  const WID = Object.fromEntries(PAST.flatMap(e => e.qs).map(q => [q.id, q.wid]));
  state.pastWrong = [...new Set(state.pastWrong.map(id => WID[id] || id))];  // 이전에 회차별 id로 저장된 오답을 대표 id로 합침
  state.pastDone = [...new Set(state.pastDone.concat(state.pastWrong))];  // 푼 문제 기록 이전에 틀린 문제는 푼 것으로 셈
  Object.keys(state.pick).forEach(id => { if (WID[id] && WID[id] !== id && state.pick[WID[id]] == null) state.pick[WID[id]] = state.pick[id]; });
  const dupChip = q => q.seen && q.seen.length > 1 ? `<span class="chip e" title="${esc(q.seen.map(x => x.tag).join(', '))}">${q.seen.length}회 출제</span>` : '';
  function pagePast() {
    const src = '<a href="https://www.sinagong.co.kr/pds/001001001/books" target="_blank" rel="noopener">시나공 자료실</a>';
    return `<div class="qwrap"><h1>중간 기출</h1><p class="en">2024~2025년 정보처리기사 필기 1·2과목 (회차당 40문항). 출처: ${src}</p>
      <div class="callout warn"><b>출처 · 이용 범위</b>문제와 정답은 ${src}에서 내려받은 「정보처리기사 필기 기출문제」 PDF(길벗 시나공)에서 옮겼습니다.</div>
      ${PAST.length ? `<div class="card"><div style="display:grid;gap:10px">
        <label>회차 <select id="pRound">${PAST.map(e => `<option value="${e.id}">${e.title}</option>`).join('')}<option value="all">전체 회차 (중복 제외 ${PAST_UNIQ.length}문항)</option></select></label>
        <label>과목 <select id="pSubj"><option value="0">1·2과목</option><option value="1">1과목 · 소프트웨어 설계</option><option value="2">2과목 · 소프트웨어 개발</option></select></label>
        <label>문제 <select id="pOnly"><option value="0">전부</option><option value="1">안 푼 문제만</option></select></label>
        <label>순서 <select id="pOrder"><option value="shuf">섞기</option><option value="orig">시험지 순서</option></select></label>
        <p class="en" style="margin:0">푼 문제 ${PAST_UNIQ.filter(q => state.pastDone.includes(q.id)).length} / ${PAST_UNIQ.length} (중복 제외)</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn pri" id="pGo">시작</button><button class="btn" id="pNote">기출 오답 노트 보기 (${PAST_UNIQ.filter(q => state.pastWrong.includes(q.id)).length})</button></div></div></div><div id="qArea"></div>`
      : '<div class="callout exam"><b>데이터 없음</b><code>python3 src/scripts/extract-past.py &lt;PDF…&gt;</code>로 <code>src/js/data/past.local.js</code>를 만든 뒤 로컬에서 여세요.</div>'}</div>`;
  }
  function initPast() {
    if (!PAST.length) return;
    $('#pGo').onclick = () => {
      const r = $('#pRound').value, sj = +$('#pSubj').value, only = $('#pOnly').value === '1';
      const qs = (r === 'all' ? PAST_UNIQ : PAST.find(e => e.id === r).qs).filter(q => (!sj || q.subj === sj) && !(only && state.pastDone.includes(q.wid)));
      if (!qs.length) { $('#qArea').innerHTML = '<div class="callout tip"><b>다 풀었습니다</b>이 범위에 안 푼 문제가 없습니다.</div>'; return; }
      run($('#pOrder').value === 'shuf' ? qs.slice().sort(() => Math.random() - .5) : qs);
    };
    const wrong = () => PAST_UNIQ.filter(q => state.pastWrong.includes(q.id));
    $('#pNote').onclick = () => showNote('pastWrong', wrong(), q => q.tag.replace(/ \d+번$/, ''), () => run(wrong().sort(() => Math.random() - .5)));
  }

  /* ───── 핵심 요약(암기 요령 모음) ───── */
  function pageCheat() {
    const M = [
      ['개발 모형', '나선형 4단계 = 계위개고 (계획→위험분석→개발→고객평가)', 'spiral'],
      ['XP 가치', '의·단·피·용·존 (의사소통·단순성·피드백·용기·존중)', 'xp'],
      ['요구사항 개발', '도·분·명·확 (도출→분석→명세→확인)', 'req-process'],
      ['도출 기법', '청설브워프유 (청취·설문·브레인스토밍·워크샵·프로토타이핑·유스케이스)', 'req-elicit'],
      ['DFD', '프로세스(원) · 자료 흐름(화살표) · 자료 저장소(평행선) · 단말(사각형)', 'dfd'],
      ['자료 사전', '= 정의, + 연결, ( ) 생략, [ | ] 선택, { } 반복, * * 설명', 'dd'],
      ['UML 구조 6', '클·객·컴·배·복·패', 'uml-struct'],
      ['UML 행위 7', '유·순·커·상·활·상·타', 'uml-behav'],
      ['UML 관계', '의존=점선 열린화살표 / 일반화=실선 빈삼각형 / 실체화=점선 빈삼각형 / 집합=빈마름모 / 합성=찬마름모', 'uml-rel'],
      ['UI 원칙', '직·유·학·유 (직관성·유효성·학습성·유연성)', 'ui-principles'],
      ['25010 품질', '기능적합·성능효율·호환·사용·신뢰·보안·유지보수·이식', 'iso25000'],
      ['결합도(약→강)', '자스제외공내', 'coupling'],
      ['응집도(약→강)', '우논시절교순기', 'cohesion'],
      ['SOLID', 'SRP 단일책임 · OCP 개방폐쇄 · LSP 리스코프치환 · ISP 인터페이스분리 · DIP 의존역전', 'solid'],
      ['GoF 생성 5', '추빌팩프싱', 'gof-creational'],
      ['GoF 구조 7', '어브컴데퍼플프', 'gof-structural'],
      ['GoF 행위 11', '책커인반중메옵상전템방', 'gof-behavioral'],
      ['트리 순회', '전위 VLR / 중위 LVR / 후위 LRV (점: 왼쪽·아래·오른쪽)', 'tree-traversal'],
      ['최대 간선 수', '무방향 n(n−1)/2 · 방향 n(n−1)', 'graph-edges'],
      ['정렬 복잡도', '선택·삽입·버블 O(n²) / 합병·힙 O(n log n) / 퀵 평균 O(n log n)', 'complexity'],
      ['DRM 구성', '제·패·보·분·컨·클·소', 'drm-comp'],
      ['DRM 기술', '암·키·파·식·표·정·크·인', 'drm-tech'],
      ['버전 관리', '가져오기=최초등록 / 체크아웃=받아옴 / 체크인=올림 / 커밋=충돌 해결 후 확정 / 동기화=최신 반영', 'vc-func'],
      ['테스트 원리', '결함 집중=파레토 80:20 / 살충제 패러독스=같은 테스트 반복의 한계', 'test-principles'],
      ['화이트박스', '구문 < 결정 < 조건 < 조건/결정 < MC/DC < 다중조건 · V(G)=E−N+2', 'whitebox'],
      ['블랙박스', 'Equivalence Partitioning(동치 분할) · Boundary Value(경계값) · Cause-Effect(원인-결과) · Comparison(비교)', 'blackbox'],
      ['드라이버/스텁', '드라이버=상위(호출자) 대역=상향식 / 스텁=하위(피호출) 대역=하향식', 'driver-stub'],
      ['오라클', '참 > 샘플링 > 휴리스틱 · 일관성 검사', 'test-oracle'],
      ['EAI', '점·허·메·하 (Point-to-Point · Hub&Spoke · Message Bus · Hybrid)', 'eai'],
      ['IPSec', 'AH=무결성·인증(암호화 X, 51) / ESP=암호화+무결성·인증(50) / 전송=페이로드만 / 터널=전체 캡슐화', 'ipsec'],
      ['정규화', '도부이결다조 — 원자값 · 부분 종속 · 이행 종속 · 결정자 후보키 · 다치 종속 · 조인 종속', 'db-normal'],
      ['트랜잭션', 'ACID = 원자성 · 일관성 · 독립성 · 영속성', 'db-transaction'],
      ['회복', '연기 갱신 = REDO만 / 즉시 갱신 = REDO + UNDO / 그림자 페이징 = 로그 없음', 'db-recovery'],
      ['키', '후보키 = 유일성 + 최소성 / 슈퍼키 = 유일성만', 'db-key'],
      ['분산 DB', '투명성 = 위치 · 중복 · 병행 · 장애', 'db-distributed'],
      ['SQL', 'DDL = CREATE · ALTER · DROP / DCL = GRANT · REVOKE · COMMIT · ROLLBACK', 'db-sql-class'],
      ['HRN 우선순위', '(대기 시간 + 서비스 시간) / 서비스 시간 — 값이 클수록 먼저', 'pl-sched'],
      ['교착상태', '조건 상·점·비·환 / 해결 예·회·발·회, 은행원 알고리즘 = 회피', 'pl-deadlock'],
      ['페이지 교체', 'LRU = 가장 오래 안 쓴 것, OPT = 앞으로 가장 오래 안 쓸 것', 'pl-memory'],
      ['OSI 장비', '허브·리피터 = 물리, 스위치·브리지 = 데이터 링크, 라우터 = 네트워크', 'pl-osi'],
      ['서브넷', '호스트 수 = 2^(호스트 비트) − 2, /26 = .192(62개), /27 = .224(30개)', 'pl-ip'],
      ['오버로딩 vs 오버라이딩', '오버로딩 = 같은 이름·다른 매개변수, 오버라이딩 = 상속받아 재정의', 'pl-java'],
      ['비용 산정', 'LOC 기간 = 라인 수 ÷ (인원 × 1인당 월 생산량), PERT = (낙관 + 4×중간 + 비관)/6', 'is-cost-estimate'],
      ['COCOMO', '조직형(5만 라인 이하) · 반분리형(30만 이하) · 내장형(30만 초과)', 'is-cocomo'],
      ['CMMI', '초기 → 관리 → 정의 → 정량적 관리 → 최적화', 'is-pm-standard'],
      ['암호 알고리즘', '대칭 DES·AES·SEED·ARIA·IDEA / 비대칭 RSA·ECC·ElGamal / 해시 SHA·MD5', 'is-crypto'],
      ['DoS 공격', 'Land = 출발지·목적지 IP 같음, Smurf = 브로드캐스트, Teardrop = Offset 조작, SYN Flooding = ACK 안 보냄', 'is-dos-attack'],
      ['보안 모델', '벨-라파듈라 = 기밀성(No Read Up / No Write Down), 비바 = 무결성', 'is-access-control'],
    ];
    return `<h1>핵심 요약</h1><p class="en">암기 요령과 핵심 한 줄 — 항목을 누르면 상세 페이지로 이동합니다.</p><div class="tw"><table><tr><th>주제</th><th>핵심 요약</th></tr>${M.map(([a, b, id]) => `<tr><td class="k"><a href="#/t/${id}">${a}</a></td><td>${esc(b)}</td></tr>`).join('')}</table></div>
      <h2>후위·전위 변환 예</h2><div class="card"><code>A+B*C-D/E</code> → 후위 <b>ABC*+DE/-</b> · 전위 <b>-+A*BC/DE</b><br><code>(A+B)*C</code> → 후위 <b>AB+C*</b> · 전위 <b>*+ABC</b></div>
      <h2>회전별 결과 (8 3 4 9 7)</h2>${H.tbl(['정렬', '1회전', '2회전'], [['삽입', '3 8 4 9 7', '3 4 8 9 7'], ['선택', '3 8 4 9 7', '3 4 8 9 7'], ['버블', '3 4 8 7 9', '3 4 7 8 9']])}`;
  }

  /* ───── 검색 ───── */
  let index = null;
  function buildIndex() {
    const tmp = document.createElement('div');
    index = TOPICS.map(t => { tmp.innerHTML = t.body; return { t, text: (t.title + ' ' + (t.en || '') + ' ' + tmp.textContent + ' ' + t.cards.map(c => c.join(' ')).join(' ')).replace(/\u00a0/g, ' ').toLowerCase() }; });
  }
  function pageSearch(q) {
    if (!index) buildIndex();
    const k = q.trim().toLowerCase();
    if (!k) return '<h1>검색</h1><p>검색어를 입력하세요.</p>';
    const res = index.map(x => { const pos = x.text.indexOf(k); if (pos < 0) return null; const title = x.t.title.replace(/\u00a0/g, ' ').toLowerCase().includes(k) || (x.t.en || '').toLowerCase().includes(k); return { x, score: title ? 0 : 1, pos }; }).filter(Boolean).sort((a, b) => a.score - b.score);
    return `<h1>검색: "${esc(q)}"</h1><p>${res.length}건</p>${res.map(({ x, pos }) => `<a class="sr" href="#/t/${x.t.id}"><b>${esc(x.t.title)}</b> <small>${SUBJ[x.t.subj]}</small><br><small>…${esc(x.text.slice(Math.max(0, pos - 30), pos + 70))}…</small></a>`).join('') || '<p>결과가 없습니다.</p>'}`;
  }

  /* 콜아웃: 라벨 뒤 내용을 하나의 블록으로 묶어 2열 배치가 가능하게 한다 */
  function wrapCallouts() {
    $$('.callout', main).forEach(c => {
      const b = c.firstElementChild;
      if (!b || b.tagName !== 'B' || c.querySelector(':scope>.cb')) return;
      c.classList.add('cbx'); const w = document.createElement('div'); w.className = 'cb';
      while (b.nextSibling) w.appendChild(b.nextSibling);
      c.appendChild(w);
    });
  }

  /* 오른쪽 '이 페이지' 목차 + 스크롤 위치 표시 */
  function buildToc() {
    let hs = $$('.article h2, .article .pat>h3', main);
    if (hs.length < 2) hs = $$('.article h3', main).filter(h => !h.closest('.fig, .callout'));  // h2가 없는 페이지는 h3로 목차
    const box = $('#tocList');
    if (!box) return;
    if (hs.length < 2) { $('.toc', main).style.display = 'none'; return; }
    box.innerHTML = hs.map((h, i) => { h.id = 'sec-' + i; const pk = h.querySelector('.prof-tag'), c = h.cloneNode(true); c.querySelectorAll('.prof-tag').forEach(x => x.remove()); const txt = c.textContent; return `<a href="#/t/${esc(main.dataset.cur)}" data-s="sec-${i}" class="${h.tagName === 'H3' ? 'sub' : ''}${pk ? ' pk' : ''}">${esc(txt.replace(/\s+/g, ' ').trim())}</a>`; }).join('');
    $$('a', box).forEach(a => a.onclick = e => { e.preventDefault(); $('#' + a.dataset.s).scrollIntoView({ behavior: 'smooth', block: 'start' }); });
    if (!('IntersectionObserver' in window)) return;
    const links = Object.fromEntries($$('a', box).map(a => [a.dataset.s, a]));
    App.io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { $$('a', box).forEach(x => x.classList.remove('on')); links[e.target.id].classList.add('on'); } }), { rootMargin: '-72px 0px -70% 0px' });
    hs.forEach(h => App.io.observe(h));
  }

  /* ───── 라우터 ───── */
  /* 영어 병기: 모드(hover 마우스 올리면 / always 항상 / off 끔)는 html[data-gl]로 CSS가 처리 */
  const GL_MODES = [['hover', '마우스를 올리면 영어 표시', '호버'], ['always', '영어 항상 표시', '항상'], ['off', '영어 표시 끔', '끔']];
  let glMode = 'hover';
  try { glMode = localStorage.getItem('eip-gl') || 'hover'; } catch (e) { /* 무시 */ }
  if (!GL_MODES.some(m => m[0] === glMode)) glMode = 'hover';
  function applyGl() {
    document.documentElement.dataset.gl = glMode;
    $$('[data-gl-set]').forEach(b => b.classList.toggle('on', b.dataset.glSet === glMode));
    const btn = $('#glBtn'), m = GL_MODES.find(x => x[0] === glMode);
    btn.title = btn.ariaLabel = '영어 병기: ' + m[1] + ' (클릭하면 전환)';
    btn.dataset.mode = glMode; btn.innerHTML = `<b>EN</b> ${m[2]}`;
  }
  const termRe = (() => {
    const keys = Object.keys(window.TERMS || {}).sort((x, y) => y.length - x.length);
    return keys.length ? new RegExp('(?<![가-힣A-Za-z])(' + keys.map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')', 'g') : null;
  })();
  // 본문에 '한글 (English)'로 이미 적힌 영어는 괄호를 지우고 한글에 붙여 모드(호버·항상·끔)를 따르게 함 — 소문자가 없는 약어 (DFD 등)는 그대로 둠
  function foldEn(root) {
    const re = /\s?\(([A-Za-z][^()가-힣]*?[a-z]{3}[^()가-힣]*)\)/g, nodes = [];
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: n => n.parentElement.closest('svg,pre,code,button,script,style,.th,.crumbs,.gl,[data-en],[data-diagram],.rail,.pager,.donebar') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT
    });
    while (w.nextNode()) { re.lastIndex = 0; if (re.test(w.currentNode.nodeValue)) nodes.push(w.currentNode); }
    nodes.forEach(n => {
      const txt = n.nodeValue, frag = document.createDocumentFragment(); let last = 0, hit = false; re.lastIndex = 0;
      for (let m; (m = re.exec(txt));) {
        const before = txt.slice(last, m.index), k = before.match(/[가-힣A-Z][가-힣A-Za-z0-9·-]*$/), en = m[1].trim();
        let p = n.previousSibling;
        if (!p && n.parentElement.classList.contains('nw')) p = n.parentElement.previousSibling;   // 소제목은 마지막 단어 '(Index)'만 .nw로 묶여 있음
        if (k) {
          frag.append(before.slice(0, -k[0].length));
          frag.append(Object.assign(document.createElement('span'), { className: 'gl first', textContent: k[0] }));
          frag.lastChild.dataset.en = en;
        } else if (last === 0 && !before.trim() && p && p.nodeType === 1 && /[가-힣]$/.test(p.textContent)) {   // '<b>후보키</b> (Candidate Key)'
          if (!p.dataset.en) { p.dataset.en = en; p.classList.add('gl', 'first'); }
        } else if (last === 0 && !before.trim() && p && p.nodeType === 3 && /[가-힣A-Z]\s*$/.test(p.nodeValue)) {
          const k2 = p.nodeValue.match(/([가-힣A-Z][가-힣A-Za-z0-9·-]*)(\s*)$/), sp = Object.assign(document.createElement('span'), { className: 'gl first', textContent: k2[1] });
          sp.dataset.en = en; p.nodeValue = p.nodeValue.slice(0, -k2[0].length); p.after(sp, k2[2]);
        } else continue;
        last = m.index + m[0].length; hit = true;
      }
      if (hit) { frag.append(txt.slice(last)); n.replaceWith(frag); }
    });
  }
  function markGloss(id) {
    const g = (window.GLOSSARY || {})[id];
    if (g) $$('td,th,b', main).forEach(el => { const en = g[el.textContent.trim()]; if (en) { el.dataset.en = en; el.classList.add('gl', 'first'); } });
    foldEn($('.article', main) || main);
    if (!termRe) return;
    const seen = new Set(), used = {}, walker = document.createTreeWalker($('.article', main) || main, NodeFilter.SHOW_TEXT, {
      acceptNode: n => n.parentElement.closest('svg,pre,code,button,script,style,.th,.crumbs,.gl,[data-en],[data-diagram],.rail,.pager,.donebar') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT
    }), nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(n => {
      const txt = n.nodeValue; termRe.lastIndex = 0;
      if (!termRe.test(txt)) return;
      const frag = document.createDocumentFragment(); let last = 0; termRe.lastIndex = 0;
      for (let m; (m = termRe.exec(txt));) {
        const after = txt.slice(m.index + m[1].length);
        if (/[A-Za-z)]\s*\($/.test(txt.slice(0, m.index))) continue;   // 'Pair Programming (짝 프로그래밍)'처럼 영어가 앞에 이미 있는 괄호 속 한글은 건너뜀
        if (/^\s*\([A-Za-z][^)]*[a-z]{3}/.test(after) || (m[1] === '트리' && after[0] === '거')) continue;   // 이미 뒤에 괄호로 영어 단어가 붙었거나(약어 (PO) 등은 제외) '트리거'인 경우는 건너뜀
        if ((used[m[1]] = (used[m[1]] || 0) + 1) > 3) continue;   // 같은 용어는 한 페이지에서 앞의 3번까지만 표시(밑줄 과다 방지)
        frag.append(txt.slice(last, m.index));
        const sp = document.createElement('span'), en = window.TERMS[m[1]].replace(/ \((.+)\)$/, ' · $1'), sk = en + (n.parentElement.closest('td,th,h2,h3') ? '#' : '');   // 표·소제목의 용어는 본문과 따로 한 번씩 표시
        sp.className = 'gl' + (seen.has(sk) ? '' : ' first'); seen.add(sk); sp.dataset.en = en; sp.textContent = m[1];
        frag.append(sp); last = m.index + m[1].length;
      }
      frag.append(txt.slice(last)); n.replaceWith(frag);
    });
  }
  const tip = document.body.appendChild(Object.assign(document.createElement('div'), { className: 'en-tip' }));
  document.addEventListener('mouseover', e => {
    const el = e.target.closest && e.target.closest('[data-en]');
    if (!el || glMode === 'off' || (glMode === 'always' && el.classList.contains('first'))) return;
    tip.textContent = el.dataset.en; tip.classList.add('on');
    const r = el.getBoundingClientRect(), w = tip.offsetWidth;
    tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left)) + 'px';
    tip.style.top = (r.top >= tip.offsetHeight + 12 ? r.top - tip.offsetHeight - 6 : r.bottom + 6) + 'px';
  });
  /* 터치 기기: 탭하면 말풍선을 잠깐 보여 줌(호버가 없으므로) */
  let tipTimer = 0;
  document.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'touch') return;
    const el = e.target.closest && e.target.closest('[data-en]');
    clearTimeout(tipTimer);
    if (!el || glMode === 'off' || (glMode === 'always' && el.classList.contains('first'))) { tip.classList.remove('on'); return; }
    el.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
    tipTimer = setTimeout(() => tip.classList.remove('on'), 2600);
  });
  document.addEventListener('mouseout', e => { if (e.target.closest && e.target.closest('[data-en]')) tip.classList.remove('on'); });
  function glSeen() { try { return localStorage.getItem('eip-gl-x') === '1'; } catch (e) { return false; } }
  const setGl = m => {
    glMode = m;
    try { localStorage.setItem('eip-gl', glMode); } catch (e) { /* 무시 */ }
    applyGl(); tip.classList.remove('on');
  };
  $('#glBtn').onclick = () => setGl(GL_MODES[(GL_MODES.findIndex(m => m[0] === glMode) + 1) % GL_MODES.length][0]);
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-gl-set]'); if (b) setGl(b.dataset.glSet);
    const x = e.target.closest && e.target.closest('[data-gl-x]');
    if (x) { try { localStorage.setItem('eip-gl-x', '1'); } catch (err) { /* 무시 */ } x.closest('.gl-promo').remove(); } });
  applyGl();

  // 한 페이지에서 오류가 나도 빈 화면 대신 안내를 보여 줌
  function route() {
    try { routeInner(); } catch (e) {
      console.error(e);
      main.innerHTML = `<div class="page solo"><article class="article"><h1>페이지를 표시하지 못했습니다</h1><p>${esc(e.message)}</p><p><a class="btn" href="#/">홈으로</a></p></article></div>`;
    }
  }
  function routeInner() {
    App.timers.forEach(clearInterval); App.timers.length = 0; App.key = null;
    if (App.io) { App.io.disconnect(); App.io = null; }
    document.body.classList.remove('menu');
    const [path, qs] = (location.hash.slice(2) || '').split('?'), params = new URLSearchParams(qs || '');
    const [a, b] = path.split('/');
    let html = '', after = null, cur = null;
    main.dataset.cur = b || '';
    if (a === 't') { cur = b; html = pageTopic(b); after = () => { mountDiagrams(main); buildToc(); markGloss(b); $$('[data-done]', main).forEach(btn => btn.onclick = () => { state.done[b] ? delete state.done[b] : (state.done[b] = 1); save(); route(); }); }; }
    else if (a === 'scope') html = pageScope();
    else if (a === 'quiz' || a === 'final') { html = pageQuiz(params, a === 'final'); after = initQuiz; }
    else if (a === 'past') { html = pagePast(); after = initPast; }
    else if (a === 'pastch') { html = pagePastCh(); after = initPastCh; }
    else if (a === 'review') { html = pageReview(); after = initReview; }
    else if (a === 'cards') { const r = pageCards(params); html = r.html; after = () => initCards(r.deck); }
    else if (a === 'cheat') html = pageCheat();
    else if (a === 'search') html = pageSearch(params.get('q') || '');
    else { html = pageHome(); after = initYt; }
    const y = window.scrollY;
    main.innerHTML = a === 't' ? `<div class="page">${html}</div>` : `<div class="page solo"><article class="article">${html}</article></div>`;
    wrapCallouts();
    renderSide(cur); setNavTop(a || ''); applyGl();
    if (after) after();
    wrapCallouts();
    document.title = (cur && byId[cur] ? byId[cur].title + ' · ' : '') + '정보처리기사 학습 노트';
    if (a === 't' && main.dataset.last === b) window.scrollTo(0, y); else window.scrollTo(0, 0);
    main.dataset.last = cur || '';
  }
  window.addEventListener('hashchange', route);
  document.addEventListener('keydown', e => App.key && App.key(e));
  document.addEventListener('keydown', e => { if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) { e.preventDefault(); $('#search').focus(); } });
  $('#menuBtn').onclick = () => document.body.classList.toggle('menu');
  const more = $('#moreBtn');
  new MutationObserver(() => more.setAttribute('aria-expanded', document.body.classList.contains('menu'))).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  more.onclick = () => { const open = document.body.classList.toggle('menu'); if (open) { const f = $('#side a'); f && f.focus(); } };
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && document.body.classList.contains('menu')) { document.body.classList.remove('menu'); more.offsetParent && more.focus(); } });
  $('#scrim').onclick = () => document.body.classList.remove('menu');
  $('#themeBtn').onclick = () => {
    const root = document.documentElement, dark = (root.dataset.theme || 'light') === 'dark';
    root.dataset.theme = dark ? 'light' : 'dark';
    try { localStorage.setItem('eip-theme', root.dataset.theme); } catch (e) { /* 무시 */ }
  };
  $('#searchForm').onsubmit = e => { e.preventDefault(); location.hash = '#/search?q=' + encodeURIComponent($('#search').value); };
  $('.brand').insertAdjacentHTML('afterend', `<a class="dday" href="#/final" title="기말 12월 21일(월) 오전 9시">${ddayText()}</a>`);
  if (matchMedia('(max-width:560px)').matches) $('#search').placeholder = '검색';
  route();

  /* ───── 업데이트 알림: 새 버전을 처음 열 때 한 번만 ───── */
  // 새 항목은 맨 앞에 추가하고 v를 올리면 다음 방문 때 한 번 뜬다
  const UPDATES = [
    { v: 14, date: '2026-12-14', title: '영어 병기 정리 · 업데이트 기록', items: ['본문에 <b>한글 (English)</b>로 적혀 있던 영어 200여 곳도 영어 병기 설정(호버·항상·끔)을 따르도록 정리 — 호버 모드에서는 밑줄 친 용어에 마우스를 올리면 보임', '페이지 제목 아래 영어 제목도 호버 모드에서는 제목에 마우스를 올리면 보임', '맨 아래 <b>업데이트 기록</b>에서 지난 소식 전체 보기', '목차의 학습 완료 ✓가 빨간 점과 겹쳐 줄바꿈되던 것 수정'] },
    { v: 13, date: '2026-12-14', title: '교수님 언급 항목 추가', items: ['이번 수업에서 짚어 주신 항목 중 빠져 있던 <b>개념적·논리적·물리적 설계</b>, <b>대체키</b>, <b>인덱스</b>에 <span class="prof-tag">교수님 언급</span> 표시 추가'] },
    { v: 12, date: '2026-12-14', title: '화면 · 조작 개선', items: ['휴대폰 하단 탭을 <b>기말 문제 · 기말 기출 · 오답 복습 · 암기카드 · 더보기</b>로 정리 (중간 범위·핵심 요약은 더보기 안에)', '키보드로 풀기: <b>1~4</b>로 보기 선택, <b>Enter</b>로 다음 문제', '정답·오답을 ✓ / ✗ 글자로도 표시, 오답 노트 <b>1/2 맞힘</b> 안내', '기말 기출 <b>바로 시작</b> 버튼 (3회 이상 빈출 · 2회 이상 · 안 푼 문제)', '오답이 있으면 홈 첫 버튼이 "오답 N개 다시 풀기"로 바뀜, 휴대폰 개념 페이지 아래에 문제 버튼 고정'] },
    { v: 11, date: '2026-12-14', title: '기말 오답 복습 · 메뉴 정리', items: ['홈 <b>오답 복습</b>: 기말 문제와 기말 기출에서 틀린 문제를 한곳에 모아 다시 풀기', '오답은 <b>두 번 맞혀야</b> 목록에서 빠짐 (찍어서 맞힌 경우 대비)', '메뉴 이름 정리: <b>기말 기출</b>(3·5과목 장별) · 중간 기출(1·2과목 회차별)', '함정 모음에 5과목 보안·설계 함정 9개 추가, 해설 3개 보완'] },
    { v: 10, date: '2026-12-14', title: '장별 기출 (3·5과목)', items: ['상단 메뉴 <b>장별 기출</b>: 교재 기출문제은행 3과목 1~3장 · 5과목 1~4장 168문항', '<b>빈출 필터</b> — 2회 이상 · 3회 이상 출제된 문제만 골라 풀기, 문제마다 "N회 출제" 표시', '문제마다 한 줄 해설과 <b>개념 보기</b> 링크, 표·그림은 도해로 다시 그림', '<b>자주 나오는 함정 모음</b> — 시험 직전 훑어보기용', '3과목 4장(SQL 활용)·5장(데이터 전환) 내용에 "시험 제외" 표시'] },
    { v: 9, date: '2026-12-14', title: '교수님 기말 범위 반영 (3·5과목)', items: ['교수님이 짚어 주신 3·5과목 <b>45개 항목</b>을 <span class="prof-tag">교수님 언급</span> 표시로 강조 — 목차의 빨간 점, 섹션 제목, 범위 탭에서 확인', '새 내용: 재사용·재공학·CASE, 징·네트워크 설치 구조, HSM·증발품·데이터 마이닝, 보안 약점·관리/물리/기술적 보안, 인증 5유형 예시, IDS·TCP 래퍼·허니팟·SSH·커널 로그, 집합 연산자·EQUI JOIN 등', '도해 28개 추가·보강, 예상문제 48문항 추가', '교착상태를 5과목으로 옮김 (교수님 지정 범위)', '본문 줄바꿈 정리 — 단어 중간에서 끊기지 않고 끝까지 이어지게'] },
    { v: 8, date: '2026-12-07', title: '4과목 시험 범위 제외', items: ['4과목(프로그래밍 언어 활용)은 기말고사에 <b>출제되지 않습니다</b> — 목차·학습 페이지에 "시험 제외" 표시', '기말 문제의 <b>전체</b>·<b>모의고사</b>는 3·5과목만 출제 (4과목은 범위에서 직접 선택 가능)', '홈의 자주 나오는 주제와 "학습 시작"에서 4과목 제외'] },
    { v: 7, date: '2026-12-04', title: '기말 추천 강의 (유튜브)', items: ['홈에 3~5과목 추천 유튜브 강의 33개 — 한 줄로 계속 흘러가고 "전체 보기"로 펼치기', '마우스를 올리면 큰 미리보기가 튀어나오고, 누르면 페이지 안에서 바로 재생'] },
    { v: 6, date: '2026-12-04', title: 'Safari 도해 글자 정렬', items: ['맥·아이폰 Safari에서 도해 글자가 도형 위쪽으로 치우치던 문제 수정'] },
    { v: 5, date: '2026-12-04', title: '기말 D-day · 오늘의 학습', items: ['상단 바와 홈에 기말(12/21 월 09:00) D-day 표시', '홈에 오늘 푼 문제 수와 연속 학습일 표시'] },
    { v: 4, date: '2026-12-04', title: '휴대폰 · 큰 모니터 화면 개선', items: ['아이폰·갤럭시 등 휴대폰에서 하단 탭 바로 기말 문제·암기카드 등에 바로 이동', '입력칸을 눌러도 화면이 확대되지 않게 조정, 버튼 터치 영역 확대', '27~32인치 큰 모니터에서 본문 폭을 넓혀 양옆 빈 공간 줄임', '업데이트 알림에 업데이트별 제목 표시'] },
    { v: 3, date: '2026-12-04', title: '도해 · 보안 · 화면 개선', items: ['3~5과목 학습 페이지에 도해(그림) 추가', '보안 강화: 콘텐츠 보안 정책(CSP) 적용, 주소 입력값 이스케이프', '페이지 하단에 저작권 표시', '왼쪽 목차를 과목별로 접기 (기본: 3~5과목 펼침), 홈에 기말 자주 나오는 주제', '오른쪽 "이 페이지" 목차가 비던 페이지 수정, 문제 범위에 과목별 문항 수 표시', '오류가 나도 빈 화면 대신 안내 표시, 저장된 학습 기록이 손상돼도 정상 동작'] },
    { v: 2, date: '2026-12-04', title: '3~5과목 추가 · 기말 문제 탭', items: ['3과목 데이터베이스 구축 · 4과목 프로그래밍 언어 활용 · 5과목 정보시스템 구축 관리 학습 페이지 47개 추가', '<b>기말 문제</b> 탭 신설: 3~5과목 예상문제 444문항, 과목별 모의고사(총 30문항)', '기존 문제풀이는 <b>중간 문제</b>(1·2과목) 탭으로 분리', '핵심 요약에 3~5과목 암기 요령 18개 추가'] },
  ];
  function showUpdates(all) {
    let seen = 0;
    try { seen = +localStorage.getItem('eip-upd') || 0; } catch (e) { if (!all) return; }
    const news = all ? UPDATES : UPDATES.filter(u => u.v > seen).slice(0, 3);  // 오래 안 온 사람에게도 최근 3개만, 푸터에서 열면 전체
    if (!news.length || typeof HTMLDialogElement !== 'function') return;
    const d = document.createElement('dialog');
    d.className = 'upd';
    d.setAttribute('aria-labelledby', 'updT');
    const sec = u => `<h3><b>${u.title}</b><span>${u.date}</span></h3><ul>${u.items.map(x => `<li>${x}</li>`).join('')}</ul>`;
    d.innerHTML = `<form method="dialog" class="upd-x"><button aria-label="닫기" title="닫기">✕</button></form><h2 id="updT">${all ? '업데이트 기록' : '이런 게 업데이트되었습니다!'}</h2>${sec(news[0])}${news.length > 1 ? `<details><summary>이전 소식 ${news.length - 1}개</summary>${news.slice(1).map(sec).join('')}</details>` : ''}<form method="dialog"><button class="btn pri" autofocus>확인</button></form>`;
    d.addEventListener('close', () => { try { localStorage.setItem('eip-upd', String(UPDATES[0].v)); } catch (e) { /* 무시 */ } d.remove(); });
    d.addEventListener('click', e => { if (e.target === d) d.close(); });  // 바깥 클릭으로 닫기
    document.body.appendChild(d);
    try { d.showModal(); d.scrollTop = 0; } catch (e) { d.remove(); }  // 확인 버튼 autofocus로 맨 아래로 스크롤되는 것 되돌림
  }
  showUpdates();

  /* 이스터 에그: D-day 배지를 2초 안에 5번 누르거나, 입력칸 밖에서 'pass'를 치면 합격 부적이 나옴 */
  function amulet() {
    if ($('dialog.amulet') || typeof HTMLDialogElement !== 'function') return;
    const pick = SCOPE.filter(x => x[0] > 2), sp = pick[Math.floor(Math.random() * pick.length)];
    const d = document.createElement('dialog');
    d.className = 'upd amulet'; d.setAttribute('aria-label', '합격 부적');
    d.innerHTML = `<form method="dialog" class="upd-x"><button aria-label="닫기" title="닫기">✕</button></form>
      <svg viewBox="0 0 160 240" width="150" role="img" aria-label="정보처리기사 합격 부적"><rect x="6" y="6" width="148" height="228" rx="4" fill="#f6d75a" stroke="#c9302c" stroke-width="3"/><rect x="16" y="16" width="128" height="208" fill="none" stroke="#c9302c" stroke-width="1.5"/>
      <text x="80" y="62" text-anchor="middle" font-size="34" font-weight="800" fill="#c9302c">必</text><text x="80" y="112" text-anchor="middle" font-size="34" font-weight="800" fill="#c9302c">合</text><text x="80" y="162" text-anchor="middle" font-size="34" font-weight="800" fill="#c9302c">格</text>
      <rect x="52" y="178" width="56" height="34" rx="3" fill="#c9302c"/><text x="80" y="200" text-anchor="middle" font-size="12" font-weight="700" fill="#f6d75a">정처기</text></svg>
      <h2>합격 부적 획득!</h2><p>D-day까지 이 주문 하나만 더 외우세요:</p><p><a href="#/t/${sp[2]}"><b>${esc(sp[1])}</b></a></p>
      <form method="dialog"><button class="btn pri" autofocus>받았습니다 🙏</button></form>`;
    d.addEventListener('close', () => d.remove());
    d.addEventListener('click', e => { if (e.target === d || e.target.closest('a')) d.close(); });
    document.body.appendChild(d);
    try { d.showModal(); } catch (e) { d.remove(); return; }
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) for (let i = 0; i < 24; i++) {
      const c = d.appendChild(Object.assign(document.createElement('span'), { className: 'confetti', textContent: ['🎉', '✨', '💯', '🍀'][i % 4] }));
      c.style.left = Math.random() * 100 + 'vw'; c.style.animationDelay = Math.random() * .6 + 's';
      setTimeout(() => c.remove(), 2600);
    }
  }
  { let hits = [], typed = '';
    $('.dday')?.addEventListener('click', () => { const t = Date.now(); hits = hits.filter(x => t - x < 2000).concat(t); if (hits.length >= 5) { hits = []; amulet(); } });
    document.addEventListener('keydown', e => {
      if (e.target.closest('input,textarea,select') || e.key.length !== 1) return;
      typed = (typed + e.key.toLowerCase()).slice(-4); if (typed === 'pass') amulet();
    });
  }
  $('#updLog')?.addEventListener('click', () => showUpdates(true));
})();
