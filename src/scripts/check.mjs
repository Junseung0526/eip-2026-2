// 데이터 무결성 검사: 브라우저 없이 data/*.js 를 로드해 참조·정답 인덱스를 검증한다.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const win = { DIAGRAMS: {} };
const ctx = vm.createContext({ window: win, console, Math, Object, Array, String, JSON, Number, Set });
ctx.window = ctx; Object.assign(ctx, { DIAGRAMS: {}, S: undefined });
const load = f => vm.runInContext(readFileSync(new URL('../' + f, import.meta.url), 'utf8'), ctx, { filename: f });
// svg.js / diagrams 는 DOM 불필요 (문자열 생성만)
['js/svg.js', 'js/diagrams1.js', 'js/diagrams2.js', 'js/diagrams3.js', 'js/diagrams4.js', 'js/diagrams5.js', 'js/diagrams6.js', 'js/patterns.js'].forEach(load);
ctx.document = { createElement: () => ({}) };
// interactive.js 는 DOM 의존 함수 정의만 하므로 로드 가능
load('js/interactive.js');
load('js/labs.js');
['js/data/subject1.js', 'js/data/subject1b.js', 'js/data/subject2.js', 'js/data/subject2b.js', 'js/data/subject3.js', 'js/data/subject4.js', 'js/data/subject5.js', 'js/data/extra.js', 'js/data/subjects.js', 'js/data/quiz.js', 'js/data/quiz3.js', 'js/data/quiz4.js', 'js/data/quiz5.js', 'js/data/quiz-extra.js', 'js/data/past-ch.js'].forEach(load);

const { TOPICS, QUIZ, SUBJ_MAP, PATTERNS, PAST_CH } = ctx;
const ids = new Set(TOPICS.map(t => t.id));
const errors = [];
if (ids.size !== TOPICS.length) errors.push('중복된 토픽 id');
// 과목 체계: 모든 토픽이 SUBJ_MAP 에 있고 과목 1~4 여야 하며, 표의 id 는 실재해야 한다
const mapIds = new Set(SUBJ_MAP.map(r => r[0]));
SUBJ_MAP.forEach(([id]) => { if (!ids.has(id)) errors.push(`SUBJ_MAP: 없는 토픽 ${id}`); });
TOPICS.forEach(t => { if (!mapIds.has(t.id)) errors.push(`SUBJ_MAP 에 없는 토픽 ${t.id}`); if (![1, 2, 3, 4].includes(t.subj)) errors.push(`${t.id}: 과목 ${t.subj}`); });
['db-migration', 'db-sql-app', 'ds-search', 'pl-disk', 'impl-quality', 'if-impl'].forEach(id => { if (!ids.has(id)) errors.push(`신규 토픽 없음: ${id}`); });
QUIZ.forEach(q => {
  if (!ids.has(q.t)) errors.push(`quiz #${q.id}: 없는 토픽 ${q.t}`);
  if (!(q.a >= 0 && q.a < q.opts.length)) errors.push(`quiz #${q.id}: 정답 인덱스 범위 오류`);
  if (!q.exp) errors.push(`quiz #${q.id}: 해설 없음`);
  if (new Set(q.opts).size !== q.opts.length) errors.push(`quiz #${q.id}: 중복 보기`);
});
TOPICS.forEach(t => {
  for (const m of t.body.matchAll(/data-diagram="([^"]+)"/g)) if (!ctx.DIAGRAMS[m[1]]) errors.push(`${t.id}: 없는 도해 ${m[1]}`);
});
// 장별 기출: 정답 번호·출제 시기·개념 토픽이 빠지면 화면 전체가 멈추므로 여기서 막는다
PAST_CH.forEach(e => e.qs.forEach(q => {
  const w = `기출 ${e.id}-${q.n}`;
  if (q.o.length !== 4 || !(q.a >= 1 && q.a <= 4)) errors.push(`${w}: 보기·정답 번호 오류`);
  if (!Array.isArray(q.y)) errors.push(`${w}: 출제 시기 없음`);
  if (!ids.has(q.t)) errors.push(`${w}: 없는 토픽 ${q.t}`);
  if (!q.exp) errors.push(`${w}: 해설 없음`);
}));
// 과목별 모의고사 풀 (예상문제 + 기출, 과목은 문제의 토픽 기준)
const byId = Object.fromEntries(TOPICS.map(t => [t.id, t]));
const pool = { 1: 0, 2: 0, 3: 0, 4: 0 };
QUIZ.forEach(q => { if (byId[q.t] && q.opts.length >= 4) pool[byId[q.t].subj]++; });
PAST_CH.forEach(e => e.qs.forEach(q => { if (byId[q.t]) pool[byId[q.t].subj]++; }));
Object.entries(pool).forEach(([s, n]) => { if (n < 20) errors.push(`과목 ${s}: 모의고사 풀 ${n} (20 이상이어야 함)`); });
// 데이터에 옛 시험 범위 표현이 남지 않았는지
['subject1', 'subject1b', 'subject2', 'subject2b', 'subject3', 'subject4', 'subject5', 'extra', 'quiz', 'quiz3', 'quiz4', 'quiz5', 'quiz-extra', 'past-ch', 'glossary'].forEach(f => {
  const m = readFileSync(new URL('../js/data/' + f + '.js', import.meta.url), 'utf8').match(/교수님|기말|중간고사/);
  if (m) errors.push(`${f}.js: 금지 문구 '${m[0]}'`);
});
if (PATTERNS.length !== 23) errors.push(`GoF 패턴 수 ${PATTERNS.length} (23이어야 함)`);

if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
console.log(`OK — 토픽 ${TOPICS.length}, 문제 ${QUIZ.length}, 기출 ${PAST_CH.reduce((n, e) => n + e.qs.length, 0)}, 과목별 풀 ${Object.values(pool).join('/')}, 패턴 ${PATTERNS.length}`);
