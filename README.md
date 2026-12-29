# TSUTAa 한모 도서 제안 시스템

7개 질문으로 독서 취향을 5개 축 점수로 바꾸고, 가까운 독서 유형과 맞는 책 4권을 제안하는 웹사이트.

## 실행

Node.js 22 이상이 필요하다.

- `npm ci`: 설치
- `npm run dev`: 개발용 서버
- `npm test`: 테스트
- `npm run build`: 타입 검사, 테스트, 책 목록 검사, 빌드. 하나라도 실패하면 멈춘다. 결과는 `dist/`

## 자주 고치는 곳

| 무엇 | 어디 |
|---|---|
| 책 목록 | `data/books.csv`. 모르는 값은 `미확인`으로 적는다 |
| 인생책 카드의 글 | `src/content/life-note.ts` |
| 고정 질문과 준비된 질문 | `src/core/questions.ts` |
| 유형 이름과 짧은 문구 | `src/core/types.ts` |
| 자세한 유형 설명 | `src/content/type-details.ts` |
| 색과 크기 | `src/style.css` |

## 구조

- `src/core/`: 점수 계산, 유형 판정, 책 추천, 질문 순서. 화면과 떨어진 순수 함수다.
- `src/ui/`, `src/main.ts`: 화면. 다섯 화면뿐이라 프레임워크를 쓰지 않는다.
- `public/_headers`: Cloudflare Pages가 붙이는 보안 헤더

- `src/server/ai.ts`: AI(Gemini)를 부르는 유일한 파일. 다른 AI로 바꾸려면 여기만 고친다.
- `src/server/question.ts`, `functions/api/question.ts`: 요청과 AI 답을 검사하는 서버 함수

AI를 끄면 답변은 브라우저 밖으로 나가지 않는다. 켜면 맞춤 질문을 만들 때 답변이 서버를 거쳐 Google로 전송되며, 서버는 저장하거나 기록하지 않는다. 결과 링크에는 점수와 고른 분야만 담긴다.

## AI 맞춤 질문

값 세 개가 모두 있어야 켜진다. 하나라도 없으면 준비된 질문으로 끝까지 간다.

| 이름 | 값 |
|---|---|
| `AI_ENABLED` | `true`일 때만 켜진다 |
| `GEMINI_MODEL` | 모델 이름 |
| `GEMINI_API_KEY` | API 키. 반드시 Secret으로 저장한다 |

값을 바꾸면 다시 배포해야 반영된다. AI가 실패하면 준비된 질문으로 바뀌고, 까닭은 브라우저 개발자 도구의 `/api/question` 응답에만 나온다. 서버가 한 사람의 호출 횟수를 확실히 막지는 못하므로 Google 쪽 한도를 낮게 잡아 둔다.

## 추천 검증 실험

추천한 3권이 같은 분야에서 무작위로 고른 3권보다 더 읽고 싶은지 비교한다.

- `/experiment`: 참가자 화면. 정답은 평가를 저장한 뒤에만 서버가 준다.
- `/data`: 결과 화면. 비밀번호를 넣어야 열리고 CSV를 내려받을 수 있다.
- `src/core/experiment.ts`(책 고르기), `src/core/stats.ts`(결과 계산), `src/server/experiment.ts`(저장), `src/server/data.ts`(비밀번호 확인)

Pages 프로젝트에 두 가지를 설정해야 한다. 없으면 실험은 닫혀 있고 나머지 사이트는 그대로 작동한다.

| 이름 | 값 |
|---|---|
| `DB` | D1 연결. 표는 `db/schema.sql`로 만든다 |
| `DATA_PASSWORD` | `/data` 비밀번호. 12자 이상, Secret으로 저장한다 |

이름, IP, 직접 쓴 글은 저장하지 않는다. 한 번만 참여하는 제한은 브라우저에 남긴 표시로 하므로 시크릿 창이나 다른 기기까지 막지는 못한다.

## 배포 (Cloudflare Pages)

저장소를 연결하고 아래처럼 설정한다. `main`에 올릴 때마다 자동으로 배포된다.

- Production branch: `main`
- Build command: `npm run build`
- Build output directory: `dist`

비밀값은 Pages 프로젝트의 Settings > Variables and Secrets와 로컬 `.dev.vars`에만 둔다. 항목 이름은 `.dev.vars.example`에 있다.

글꼴은 [SUIT](https://github.com/sun-typeface/SUIT)(SIL OFL 1.1)이고 라이선스는 `public/suit-license.txt`에 있다.

`src/images/`의 도서관 사진 세 장은 Flickr의 CC BY 2.0 사진을 잘라 쓴 것이다. 출처는 사이트 맨 아래에 있으니 지우지 않는다: Cofrin Library(aisle), Paul Sableman(shelf), Yellow(stack).
