# 나에게 맞는 책 찾기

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
| 유형 이름과 문구 | `src/core/types.ts` |
| 색과 크기 | `src/style.css` |

## 구조

- `src/core/`: 점수 계산, 유형 판정, 책 추천, 질문 순서. 화면과 떨어진 순수 함수다.
- `src/ui/`, `src/main.ts`: 화면. 다섯 화면뿐이라 프레임워크를 쓰지 않는다.
- `public/_headers`: Cloudflare Pages가 붙이는 보안 헤더

답변은 브라우저 메모리에만 있고 서버로 보내지 않는다. 결과 링크에는 점수와 고른 분야만 담긴다.

## 배포 (Cloudflare Pages)

저장소를 연결하고 아래처럼 설정한다. `main`에 올릴 때마다 자동으로 배포된다.

- Production branch: `main`
- Build command: `npm run build`
- Build output directory: `dist`

비밀값은 Pages 프로젝트의 Settings > Variables and Secrets와 로컬 `.dev.vars`에만 둔다. 항목 이름은 `.dev.vars.example`에 있다.

글꼴은 [Pretendard](https://github.com/orioncactus/pretendard)(SIL OFL 1.1)이고 라이선스는 `public/pretendard-license.txt`에 있다.
