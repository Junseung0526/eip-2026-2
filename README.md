# 정보처리기사 필기 합격 노트

2027년 개정 **정보처리기사 필기(4과목 · 80문항 · 120분)** 합격을 목표로 만든 학습 사이트입니다. 개념 설명 · SVG 도해 · 기출 · 예상문제 · 실전 모의고사 · 오답 노트를 한곳에 모았습니다.

배포 주소: https://junseung0526.github.io/eip-2026-2/

- 합격 기준: 과목마다 40점(20문항 중 8개) 이상 + 평균 60점(80문항 중 48개) 이상
- 과목: 1 소프트웨어 개발 · 2 데이터베이스 구축 · 3 프로그래밍 언어 활용 · 4 정보시스템 구축관리
- 빌드 도구가 없는 정적 사이트(HTML · CSS · JavaScript), 진도·오답·모의고사 기록은 브라우저 `localStorage`에 저장

## 화면 구성

| 메뉴 | 내용 |
|---|---|
| 홈 | 응시 회차 선택 D-day(2027년 1·2·3회), 오늘 할 일, 과목별 진도·과락 위험, 최근 모의고사, 추천 강의 |
| 학습 | 4과목 → 장 → 주제 목차, 주제 122개, 빈출 표시 |
| 기출 | 과목 → 장으로 골라 풀기 168문항, 문제마다 출처(기출 연도·회차)와 빈출 횟수, 자주 나오는 함정 모음 |
| 예상문제 | 주제·과목별 684문항 |
| 모의고사 | 실전(80문항 · 120분) / 빠른(20문항 · 30분), 번호판 · 표시 · 이어 풀기 · 자동 제출, 과목별 과락 판정, 틀린 문제는 오답 노트로 |
| 오답 | 예상문제·기출·모의고사 오답을 한곳에, 두 번 맞히면 목록에서 빠짐 |
| 암기카드 · 핵심 요약 · 검색 | 주제별 카드, 암기 요령 모음, `/` 키 검색 |

휴대폰(560px 이하)에서는 상단 메뉴가 아래 탭 바로 바뀝니다. 라이트 모드가 기본이며 다크 테마는 상단 버튼으로 전환합니다. 키보드: 1~4 보기 선택, Enter 다음, ←/→ 이동, M 표시(모의고사).

## 학습 콘텐츠

| 구분 | 내용 |
|---|---|
| 학습 페이지 122개 | 2027 출제기준에 맞춰 재배치(`src/js/data/subjects.js`). 데이터 전환 · SQL 응용 · 검색/그래프 탐색 · 디스크 스케줄링 · 구현 품질 · 인터페이스 구현 신규 |
| SVG 도해 180여 종 | UML 13종, 디자인 패턴 23종, 정규화, 트랜잭션, 스케줄링 간트 차트, OSI 7계층, ETL, V모델, 디스크 헤드 이동, DFS·BFS 등 |
| 시뮬레이터 | 트리 순회, 수식 변환, 스택·해시, 정렬 단계 재생, 커버리지 판정, 형상 관리, IPSec 선택기 등 |
| 출처 표시 | 공개 기출은 "기출 N년 M회"(2022년 3회부터 "기출(복원)"), 나머지는 "예상" |
| 추천 강의 | 매일 순서가 바뀌고, 배포 때 채널 RSS에서 새 필기 영상을 받아 "새 영상"으로 맨 앞에 표시 |

> 공개 기출은 옛 데이터베이스·정보시스템 과목 위주라, 1·3과목 모의고사는 예상문제로 채워집니다(화면에 표시). 용어와 정답은 교재와 대조해 확인하세요.

## 프로젝트 구조

```
index.html              진입 페이지 (마커 정의, 스크립트 로드 순서)
src/css/style.css       디자인 토큰(다크/라이트), 레이아웃, SVG 스타일, 모션
src/js/svg.js           SVG 헬퍼, 클래스 다이어그램 렌더러, 이징 함수(S.ease)
src/js/diagrams1.js     1과목 정적 도해
src/js/diagrams2.js     2과목 정적 도해
src/js/diagrams3~6.js   3~5과목 · 신규 주제 정적 도해
src/js/patterns.js      GoF 23패턴 데이터와 카드 렌더러
src/js/interactive.js   시뮬레이터 (트리 순회, 정렬, 스택, 해시, 변환기 등)
src/js/labs.js          실습 도구 (커버리지, 탐침, 버전 관리, IPSec 등)
src/js/data/subject*.js 학습 페이지 본문
src/js/data/subjects.js 4과목 체계 매핑(SUBJ_MAP)
src/js/data/extra.js    신규 주제 6개
src/js/data/yt-new.js   추천 강의 새 영상(자동 생성)
src/js/data/quiz*.js    예상문제 (새 문제는 quiz-extra.js 끝에만 추가 — id가 로드 순서로 정해짐)
src/js/data/past-ch.js  장별 기출
src/js/mock.js          실전 CBT 모의고사
src/js/app.js           라우터, 사이드바, 오른쪽 목차, 퀴즈, 암기카드, 검색
src/scripts/check.mjs   데이터 무결성 검사
src/scripts/yt-feed.mjs 추천 강의 채널 RSS → yt-new.js
src/scripts/extract-past.py  기출 PDF → src/js/data/past.local.js (로컬 전용, git 제외)
src/scripts/serve.py     로컬 서버 + '더 물어보기'(claude -p 호출, 로컬 전용)
.github/workflows/      검사와 GitHub Pages 배포
```

## 로컬 실행

```bash
python3 -m http.server 8000     # http://localhost:8000
python3 src/scripts/serve.py    # 위와 같고, 문제마다 '더 물어보기'(Claude Code CLI 필요)
node src/scripts/check.mjs          # 데이터 무결성 검사
```

`file://`로 `index.html`을 직접 열어도 동작합니다. 글꼴(Pretendard, JetBrains Mono)은 CDN에서 불러오며, 오프라인이면 시스템 글꼴로 대체됩니다.

## 콘텐츠 추가

- 업데이트 알림: `src/js/app.js`의 `UPDATES` 맨 앞에 `{ v, date, title, items }`를 추가하고 `v`를 1 올리면 다음 방문 때 한 번 뜹니다.
- 시험 회차: `src/js/app.js`의 `ROUNDS` 배열 `{ id, name, start, end }`
- 추천 강의: `src/js/app.js`의 `YT` 배열 `[과목, 영상 id, 재생목록 id, 제목, 채널]`. 새 영상 채널은 `src/scripts/yt-feed.mjs`의 `CH`

- 학습 페이지: `src/js/data/subject*.js`에서 `addTopic({ id, subj, group, title, en, exam, body, cards })`
- 과목·장 배치: `src/js/data/subjects.js`의 `SUBJ_MAP`에 `[토픽 id, 과목, 장]` 추가
- 문제: `src/js/data/quiz-extra.js` 끝에 `q(토픽 id, 문제, [보기], 정답 번호, 해설)` (기존 문제는 지우거나 순서를 바꾸지 않기)
- 도해: `src/js/diagrams*.js`에서 `DIAGRAMS.이름 = () => svg문자열`을 만들고 본문에서 `fig('이름', '캡션')` 호출
- 인터랙티브 도해: `DIAGRAMS.이름 = (el, arg) => { el.innerHTML = ...; }` 형태로 요소를 직접 채움

### 도해 작성 기준

- 흰 글자(`c: 'w'`)는 `hot` 계열 진한 배경 위에서만 사용합니다. `B()` 헬퍼는 `hot` 박스에 자동으로 적용합니다.
- 글자는 박스·도면 밖으로 나가거나 다른 글자와 겹치지 않아야 합니다.
- 색은 CSS 변수(`--a` ~ `--f`, `--accent`)만 사용해 두 테마에서 모두 읽히게 합니다.
- 글자 세로 정렬은 `T()`가 `dy="0.35em"`으로 맞춥니다. Safari가 `tspan`에 `dominant-baseline`을 적용하지 않으므로 CSS로 맞추지 않습니다.
- 값이 연속적으로 바뀌는 도해는 DOM을 재생성하지 말고 `S.ease`로 보간하거나 클래스·transform만 갱신합니다.

## 배포 (GitHub Pages)

`.github/workflows/deploy.yml`이 다음을 수행합니다.

1. 모든 PR과 `main` 푸시: JS 문법 검사와 `node src/scripts/check.mjs`
2. `main` 푸시: 검사를 통과하면 추천 강의 새 영상을 받아 `index.html`, `css`, `js`만 모아 GitHub Pages에 배포
3. 매일 06:00(한국 시간): 같은 과정으로 재배포해 새 영상 갱신 (저장소가 60일간 활동이 없으면 GitHub가 예약 실행을 멈춤)

저장소 **Settings → Pages → Build and deployment → Source**를 **GitHub Actions**로 설정해야 합니다.

## 보안

- `index.html`의 CSP(Content-Security-Policy)가 외부 스크립트와 인라인 이벤트 핸들러를 막습니다. 외부 허용은 글꼴, 유튜브 썸네일(`i.ytimg.com`), 유튜브 쿠키 없는 플레이어(`youtube-nocookie.com`)뿐입니다. 인라인 `<script>`를 고치면 CSP의 `sha256` 값을 다시 계산해야 합니다.
- 주소(해시)·검색어 등 사용자 입력은 모두 `S.esc`(따옴표 포함)로 이스케이프한 뒤 화면에 넣습니다.
- 페이지에서 오류가 나면 빈 화면 대신 안내를 보여 주고, 손상된 `localStorage` 값은 기본값으로 바로잡습니다.
- `serve.py`는 `127.0.0.1`에만 열리고, 같은 출처 요청만 `/ask`를 쓸 수 있습니다. 기출 PDF 데이터(`*.local.js`)는 배포하지 않습니다.

## 브랜치 규칙

`main`에는 직접 커밋하지 않고 기능 브랜치에서 작업한 뒤 PR로 병합합니다.
