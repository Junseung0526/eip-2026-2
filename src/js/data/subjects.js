/* 2027 필기 출제기준(4과목) 체계: 각 토픽의 과목·장을 이 표가 정한다. 순서 = 화면 목차 순서 */
window.SUBJ = { 1: '소프트웨어 개발', 2: '데이터베이스 구축', 3: '프로그래밍 언어 활용', 4: '정보시스템 구축관리' };
window.SUBJ_MAP = [];
(function () {
  const M = (sj, group, ids) => ids.split(/\s+/).forEach(id => window.SUBJ_MAP.push([id, sj, group]));
  M(1, '요구사항 확인', 'req-types req-process req-elicit req-analysis dfd dd hipo req-verify uml-intro uml-rel uml-struct uml-behav uml-state uml-activity uml-usecase uml-seq');
  M(1, '화면 설계', 'ui-principles ui-guidelines ui-mockup iso25000');
  M(1, '애플리케이션 설계', 'arch-pf arch-mvc arch-ms arch-others oo-basic solid coupling cohesion ns-chart gof-intro gof-creational gof-structural gof-behavioral');
  M(1, '인터페이스 설계', 'middleware eai');
  M(1, '통합 구현', 'ide');
  M(1, '제품소프트웨어 패키징', 'packaging drm-comp drm-tech scm vc-func');
  M(1, '애플리케이션 테스트 관리', 'test-principles whitebox blackbox unit-test driver-stub test-oracle impl-quality');
  M(1, '인터페이스 구현', 'json ipsec if-impl');
  M(1, '소프트웨어개발 방법론 활용', 'waterfall prototype spiral agile scrum xp models-compare is-methodology is-reuse is-cost-estimate is-cocomo is-schedule is-pm-standard is-tailoring');
  M(2, 'SQL 응용', 'db-procedure db-sql-app');
  M(2, 'SQL 활용', 'db-sql-class db-select');
  M(2, '논리 데이터베이스 설계', 'db-design db-model db-relation db-key db-algebra db-normal db-denormal');
  M(2, '물리 데이터베이스 설계', 'db-physical db-view-catalog db-distributed db-transaction db-concurrency db-recovery');
  M(2, '데이터 전환', 'db-migration');
  M(3, '서버 프로그램 구현', 'pl-server');
  M(3, '프로그래밍 언어 활용(기본문법)', 'pl-lang pl-operator pl-control pl-pointer pl-java pl-python pl-library');
  M(3, '자료구조·알고리즘(기본문법)', 'ds-class stack graph-edges tree-degree tree-traversal postfix sort-insertion sort-selection sort-bubble sort-merge hash complexity ds-search');
  M(3, '응용 SW 기초기술 활용', 'pl-os pl-process pl-sched pl-memory pl-deadlock pl-disk pl-osi pl-tcpip pl-ip');
  M(4, 'IT 프로젝트 정보시스템 구축 관리', 'is-network-tech is-storage-cloud is-new-tech');
  M(4, '소프트웨어 개발 보안 구축', 'is-secure-sw is-crypto');
  M(4, '시스템 보안 구축', 'is-dos-attack is-attacks is-access-control is-security-solution');

  const pos = new Map(window.SUBJ_MAP.map((r, i) => [r[0], i]));
  window.TOPICS.forEach(t => {
    const r = window.SUBJ_MAP[pos.get(t.id)];
    if (!r) { console.error('SUBJ_MAP 에 없는 토픽: ' + t.id); return; }
    t.subj = r[1]; t.group = r[2];
  });
  window.TOPICS.sort((a, b) => (pos.has(a.id) ? pos.get(a.id) : 1e9) - (pos.has(b.id) ? pos.get(b.id) : 1e9));
})();
