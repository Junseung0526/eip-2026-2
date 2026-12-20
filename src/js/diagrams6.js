/* 추가 도해 (정적 SVG): 데이터 전환·SQL 응용·탐색·디스크·V모델·연계·UML·요구사항·형상·DRM */
(function () {
  const { T, R, L, P, B, A, svg } = S;
  const D = DIAGRAMS;
  /** 가로 흐름: items=[[라벨, 클래스]], 박스 폭 w, 간격 g, 시작 (x,y), 높이 h */
  const flow = (items, x, y, w, g, h, o = {}) => items.map(([t, c], i) => B(x + i * (w + g), y, w, h, t, { c, b: true, s: o.s || 13, lh: 18 }) + (i < items.length - 1 ? A(x + i * (w + g) + w, y + h / 2, x + (i + 1) * (w + g), y + h / 2) : '')).join('');

  D.dbEtl = () => {
    let s = B(14, 20, 130, 56, '원천 시스템', { c: 'g', b: true });
    s += flow([['추출\nExtraction', 'a'], ['변환(정제)\nTransformation', 'b'], ['적재\nLoading', 'c']], 190, 20, 150, 34, 56);
    s += A(144, 48, 190, 48) + A(190 + 3 * 150 + 2 * 34, 48, 736, 48) + B(736, 20, 130, 56, '목적 DB', { c: 'g', b: true });
    s += T(440, 104, '전환 데이터 검증 4종', { b: true, s: 14, c: 'e' });
    [['로그 검증', '전환 프로그램 로그\n성공·실패 건수, 오류 메시지'], ['기본 항목 검증', '건수, 테이블·컬럼 수,\n코드 값 비교'], ['응용 데이터 검증', '응용 프로그램이\n정상 동작하는지 확인'], ['값 검증', '원천·목적의 실제 값이\n같은지 비교']].forEach(([t, d], i) => {
      const x = 14 + i * 217;
      s += R(x, 122, 205, 84, { c: 'd', r: 8 }) + T(x + 102, 144, t, { b: true, s: 13.5, c: 'd' }) + T(x + 102, 178, d, { s: 12, lh: 18 });
    });
    return svg(880, 220, s, { label: '데이터 전환 ETL 흐름: 원천 시스템에서 추출·변환·적재해 목적 DB로, 검증 4종' });
  };

  D.sqlCursor = () => {
    let s = T(140, 22, '명시적 커서 처리 순서', { b: true, s: 14 });
    s += flow([['DECLARE\n선언', 'a'], ['OPEN\n질의 실행', 'b'], ['FETCH\n한 행씩 가져오기', 'c'], ['CLOSE\n닫기', 'd']], 14, 70, 124, 24, 60);
    s += P('M 340,70 Q 340,40 372,40 Q 404,40 404,70', { c: 'e', end: 'arr' });
    s += T(372, 24, 'FETCH 반복 (행이 없을 때까지)', { s: 12, c: 'e', b: true });
    s += T(290, 168, '여러 행을 돌려주는 SELECT 를 한 행씩 처리 (묵시적 커서는 DBMS 가 자동 생성)', { s: 12, c: 'm' });
    [['규칙 기반 RBO', 'a', '정해진 규칙(우선순위)으로 결정\n통계 정보를 쓰지 않음', 26], ['비용 기반 CBO', 'e', '통계 정보로 비용을 추정해\n가장 비용이 낮은 계획 선택 (주로 사용)', 108]].forEach(([t, c, d, y]) => {
      s += R(600, y, 266, 74, { c, r: 8 }) + T(733, y + 20, t, { b: true, s: 13.5, c }) + T(733, y + 50, d, { s: 12, lh: 17 });
    });
    return svg(880, 190, s, { label: '커서 처리 순서 DECLARE-OPEN-FETCH-CLOSE 와 규칙 기반·비용 기반 옵티마이저 비교' });
  };

  D.binSearch = () => {
    const cw = 48, X = 80;
    const rows = [[1, 15, 8], [1, 7, 4], [1, 3, 2], [1, 1, 1]];
    let s = '';
    for (let i = 1; i <= 15; i++) s += T(X + (i - 1) * cw + cw / 2, 10, i, { s: 11, c: 'm' });
    rows.forEach(([lo, hi, mid], r) => {
      const y = 24 + r * 46;
      s += T(14, y + 17, r + 1 + '회', { a: 'start', b: true, s: 13 });
      for (let i = 1; i <= 15; i++) {
        const c = i === mid ? 'hot' : (i >= lo && i <= hi ? 'a' : 'g');
        s += R(X + (i - 1) * cw + 1, y, cw - 2, 34, { c, r: 4 }) + T(X + (i - 1) * cw + cw / 2, y + 17, i, { s: 12, c: i === mid ? 'w' : undefined, b: i === mid });
      }
      s += T(X + 15 * cw + 8, y + 17, `남은 ${hi - lo + 1}칸`, { a: 'start', s: 12, c: 'm' });
    });
    s += T(440, 224, '중간 값과 비교할 때마다 범위가 절반으로 줄어 최대 4번 (2⁴ − 1 = 15)  ·  O(log n)', { s: 12.5, b: true, c: 'e' });
    return svg(880, 240, s, { label: '정렬된 15칸 배열의 이진 검색: 비교마다 범위가 절반으로 줄어 최대 4번' });
  };

  D.dfsBfs = () => {
    const pts = { A: [110, 50], B: [50, 130], C: [170, 130], D: [20, 210], E: [100, 210], F: [170, 210] };
    const ed = [['A', 'B'], ['A', 'C'], ['B', 'D'], ['B', 'E'], ['C', 'F'], ['E', 'F']];
    const dfs = ['A', 'B', 'D', 'E', 'F', 'C'], bfs = ['A', 'B', 'C', 'D', 'E', 'F'];
    const panel = (ox, title, ord, c, note, tbl) => {
      let g = T(ox + 150, 18, title, { b: true, s: 14, c });
      ed.forEach(([a, b]) => { g += L(ox + 40 + pts[a][0], pts[a][1] + 20, ox + 40 + pts[b][0], pts[b][1] + 20); });
      for (const k in pts) { const n = ord.indexOf(k) + 1, x = ox + 40 + pts[k][0], y = pts[k][1] + 20; g += S.C(x, y, 19, { c }) + T(x, y, k, { b: true, s: 13 }) + T(x + 24, y - 16, n, { b: true, s: 13, c: 'e' }); }
      g += T(ox + 150, 270, '방문 순서: ' + ord.join(' → '), { b: true, s: 13 }) + T(ox + 150, 294, note, { s: 12, c: 'm' });
      return g + tbl;
    };
    let s = panel(10, 'DFS (깊이 우선)', dfs, 'a', '스택 (또는 재귀) · 갈 수 있는 끝까지', '') + panel(450, 'BFS (너비 우선)', bfs, 'c', '큐 · 가까운 정점부터', '');
    s += L(440, 10, 440, 300, { c: 'dot' });
    return svg(880, 310, s, { label: '같은 그래프의 DFS 방문 순서 A-B-D-E-F-C 와 BFS 방문 순서 A-B-C-D-E-F' });
  };

  D.diskHead = () => {
    const X0 = 40, W = 800, x = t => X0 + t / 199 * W;
    const one = (oy, title, path, total, c) => {
      let g = T(14, oy, title, { a: 'start', b: true, s: 13.5, c });
      const ys = path.map((_, i) => oy + 22 + i * 24);
      g += P(path.map((t, i) => (i ? 'L' : 'M') + S.n1(x(t)) + ',' + ys[i]).join(' '), { c: c + ' thick' });
      path.forEach((t, i) => { g += S.C(x(t), ys[i], 4, { c }) + T(x(t), ys[i] - 11, t, { s: 11.5, b: true }); });
      return g + T(866, oy, total, { a: 'end', b: true, s: 13, c: 'e' });
    };
    let s = one(14, 'FCFS', [53, 98, 37, 14, 65], '총 이동 거리 45 + 61 + 23 + 51 = 180', 'a');
    s += one(172, 'SSTF', [53, 65, 37, 14, 98], '총 이동 거리 12 + 28 + 23 + 84 = 147', 'c');
    s += L(X0, 316, X0 + W, 316);
    for (let t = 0; t <= 199; t += 50) s += L(x(t), 316, x(t), 322) + T(x(t), 334, t, { s: 11.5, c: 'm' });
    s += L(x(199), 316, x(199), 322) + T(x(199), 334, 199, { s: 11.5, c: 'm' });
    return svg(880, 346, s, { label: '디스크 스케줄링 헤드 이동: FCFS 총 180, SSTF 총 147 (시작 53, 요청 98·37·14·65)' });
  };

  D.vModel = () => {
    const l = ['요구사항 분석', '시스템 설계', '아키텍처(기본) 설계', '모듈(상세) 설계'], r = ['인수 테스트', '시스템 테스트', '통합 테스트', '단위 테스트'], cl = ['a', 'b', 'c', 'd'];
    const lx = i => 14 + 85 * i, rx = i => 716 - 85 * i, y = i => 10 + 56 * i;
    let s = '';
    for (let i = 0; i < 4; i++) {
      s += L(lx(i) + 150, y(i) + 20, rx(i), y(i) + 20, { c: 'dash' });
      s += B(lx(i), y(i), 150, 40, l[i], { c: cl[i], b: true, s: 12.5 }) + B(rx(i), y(i), 150, 40, r[i], { c: cl[i], b: true, s: 12.5 });
      if (i < 3) s += A(lx(i) + 75, y(i) + 40, lx(i + 1) + 75, y(i + 1)) + A(rx(i + 1) + 75, y(i + 1), rx(i) + 75, y(i) + 40);
    }
    s += B(365, 234, 150, 40, '코딩', { c: 'hot', b: true }) + A(lx(3) + 75, y(3) + 40, 405, 234) + A(475, 234, rx(3) + 75, y(3) + 40);
    s += T(14, 262, '점선 = 같은 수준의 개발 단계와 테스트 단계', { a: 'start', s: 12, c: 'm' });
    return svg(880, 288, s, { label: 'V모델: 개발 단계(요구사항 분석·시스템·아키텍처·모듈 설계)와 대응하는 테스트(인수·시스템·통합·단위)' });
  };

  D.ifLink = () => {
    const m = [['DB Link', 'DB 링크 객체로 다른 DB 직접 조회'], ['API / Open API', '공개 함수(API) 호출'], ['소켓', '포트 열고 대기·접속해 통신'], ['웹 서비스', 'SOAP·WSDL·UDDI, HTTP 위에서']];
    let s = R(14, 10, 130, 186, { c: 'g', r: 8 }) + T(79, 103, '송신\n시스템', { b: true, s: 14, lh: 20 }) + R(736, 10, 130, 186, { c: 'g', r: 8 }) + T(801, 103, '수신\n시스템', { b: true, s: 14, lh: 20 });
    m.forEach(([t, d], i) => {
      const y = 18 + i * 46;
      s += R(230, y, 420, 38, { c: 'abcd'[i], r: 8 }) + T(300, y + 19, t, { b: true, s: 13 }) + T(480, y + 19, d, { s: 12 });
      s += A(144, y + 19, 230, y + 19, { start: 'arr' }) + A(650, y + 19, 736, y + 19);
    });
    s += T(440, 218, 'ESB (Enterprise Service Bus) — 여러 시스템을 버스에 붙여 메시지 변환·라우팅', { b: true, s: 13, c: 'e' });
    s += R(100, 236, 680, 24, { c: 'hot', r: 6 }) + T(440, 248, 'ESB 버스 (미들웨어)', { c: 'w', b: true, s: 12.5 });
    ['시스템 A', '시스템 B', '시스템 C', '시스템 D'].forEach((t, i) => {
      const x = 150 + i * 170;
      s += L(x + 60, 260, x + 60, 282, { end: 'arr', start: 'arr' }) + B(x, 282, 120, 34, t, { c: 'g', b: true, s: 12.5 });
    });
    return svg(880, 330, s, { label: '시스템 연계 방식: DB Link·API·소켓·웹 서비스는 송수신 시스템을 잇고, ESB 는 여러 시스템을 버스로 연결' });
  };

  D.umlTree = () => {
    const g = [['사물 (Things)', 'a', ['구조 사물', '행동 사물', '그룹 사물', '주해 사물']], ['관계 (Relationships)', 'b', ['연관 · 집합 · 합성', '일반화 · 의존', '실체화']], ['다이어그램', 'c', ['구조(정적) 6종', '행위(동적) 7종']]];
    let s = B(340, 6, 200, 36, 'UML 구성 요소', { c: 'hot', b: true, s: 15 }) + L(440, 42, 440, 56) + L(150, 56, 730, 56);
    g.forEach(([t, c, it], i) => {
      const cx = 150 + i * 290;
      s += L(cx, 56, cx, 70) + B(cx - 120, 70, 240, 38, t, { c, b: true, s: 14 });
      it.forEach((x, j) => { s += B(cx - 100, 122 + j * 36, 200, 28, x, { c: 'g', r: 14, s: 12.5 }); });
    });
    return svg(880, 266, s, { label: 'UML 구성 요소: 사물, 관계, 다이어그램(구조·행위)' });
  };

  D.reqTypes = () => {
    const c = [['기능 요구사항', 'a', '시스템이 무엇을 수행(제공)해야 하는가', ['회원 가입·로그인 기능 제공', '주문 내역 조회', '결제 수행', '보고서 출력']], ['비기능 요구사항', 'e', '기능 외 품질·제약 (성능·보안·신뢰성·사용성·이식성·법규)', ['응답시간 3초 이내', '동시 접속 1만 명', '24시간 365일 가동', '개인정보 암호화', '모바일 호환']]];
    let s = '';
    c.forEach(([t, k, d, ex], i) => {
      const x = 14 + i * 440;
      s += R(x, 8, 426, 218, { c: k, r: 8 }) + T(x + 213, 30, t, { b: true, s: 14.5, c: k }) + T(x + 213, 56, d, { s: 12, c: 'm' });
      ex.forEach((e, j) => { s += B(x + 40, 76 + j * 29, 346, 24, e, { c: 'g', r: 12, s: 12 }); });
    });
    return svg(880, 234, s, { label: '기능 요구사항(무엇을)과 비기능 요구사항(얼마나 잘)의 정의와 대표 예' });
  };

  D.scmFlow = () => {
    const st = [['형상 식별', 'a', '관리 대상 선정\n이름·번호 부여'], ['버전 제어', 'b', '버전 관리\n변경 이력 추적'], ['형상 통제', 'c', '변경 요청 심사·승인\n(CCB)'], ['형상 감사', 'd', '요구·기준선과\n일치하는지 검증'], ['형상 기록', 'e', '변경 이력·상태\n기록·보고']];
    let s = '';
    st.forEach(([t, c, d], i) => {
      const x = 14 + i * 174;
      s += B(x, 14, 140, 44, t, { c, b: true, s: 13.5 }) + T(x + 70, 92, d, { s: 12, lh: 17 });
      if (i < 4) s += A(x + 140, 36, x + 174, 36);
    });
    return svg(880, 124, s, { label: '형상 관리 활동 흐름: 식별, 버전 제어, 통제, 감사, 기록' });
  };
})();
