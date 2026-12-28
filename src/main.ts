import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css';
import './style.css';
import books from 'virtual:books';
import {
  DISLIKE_QUESTION, FIELD_QUESTION, TOTAL_QUESTIONS, decodeResult, encodeResult, isComplete, newAiSession, profileOf,
  requestKey, walk, type AiRequest, type AiSession, type Answers, type Field,
} from './core';
import { fetchQuestion, isAiEnabled } from './ai-client';
import { UNSURE, analyzingScreen, choiceScreen, fieldScreen, startScreen, waitingScreen } from './ui/screens';
import { resultScreen } from './ui/result';

const app = document.querySelector<HTMLElement>('#app')!;
const ANALYZING_MS = 900;

/** 답은 이 변수에만 있고 새로 고치면 사라진다. AI를 켰을 때만 맞춤 질문을 만들려고 서버로 보낸다. */
let answers: Answers = { choices: {} };
let aiEnabled = false;
/** AI를 쓰지 않으면 undefined. 시작 화면에 안내를 보여 줄 때만 만든다. */
let ai: AiSession | undefined;
/** 답을 기다리는 요청. 같은 것을 두 번 보내지 않는다. */
let waiting: string | undefined;
let analyzing: number | undefined;

/** 0은 시작, 1~7은 질문. 결과는 주소의 #으로 구분한다. */
const stepOf = (state: unknown): number =>
  typeof state === 'object' && state !== null && 'step' in state && typeof state.step === 'number' ? state.step : 0;

function show(html: string, focus = true): void {
  app.innerHTML = html;
  scrollTo(0, 0);
  // 화면이 바뀐 것을 화면 낭독기와 키보드 사용자가 알 수 있게 제목으로 옮긴다
  if (focus) app.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true });
}

/** 지금 답으로 갈 수 있는 가장 먼 질문 */
function reachableStep(): number {
  if (answers.fields === undefined) return 1;
  const { path, request } = walk(answers, ai);
  return Math.min(path.length + (request ? 2 : 1), TOTAL_QUESTIONS);
}

function showStart(focus: boolean): void {
  // 안내를 보지 못한 사람의 답은 AI에 보내지 않는다
  if (!aiEnabled) ai = undefined;
  else ai ??= newAiSession();
  show(startScreen(ai !== undefined), focus);
}

async function askNext(request: AiRequest): Promise<void> {
  const session = ai!;
  const key = requestKey(request);
  if (waiting === key) return;
  waiting = key;
  session.calls += 1;
  const reply = await fetchQuestion(request);
  if (reply) session.replies[key] = reply;
  else session.failed = true;
  // 기다리는 동안 '다시 하기'를 눌렀으면 버린다
  if (session !== ai) return;
  if (waiting === key) waiting = undefined;
  if (app.querySelector('.waiting')) render();
}

function render(focus = true): void {
  clearTimeout(analyzing);
  const shared = decodeResult(location.hash);
  if (shared) return show(resultScreen(shared, books), focus);

  // 새로 고침 뒤 앞으로 가기처럼 답이 없는 단계로 오면 답할 수 있는 곳까지만 보낸다
  const step = Math.min(stepOf(history.state), reachableStep());
  if (step <= 0) return showStart(focus);
  if (step === 1) return show(fieldScreen(answers.fields), focus);
  const { path, request } = walk(answers, ai);
  const question = path[step - 2];
  if (question) {
    const note = ai && question.id === DISLIKE_QUESTION.id ? answers.note ?? '' : undefined;
    return show(choiceScreen(question, step, answers.choices[question.id], note), focus);
  }
  show(waitingScreen(step), focus);
  if (request) void askNext(request);
}

function go(step: number): void {
  history.pushState({ step }, '', location.pathname);
  render();
}

function restart(): void {
  answers = { choices: {} };
  ai = undefined;
  waiting = undefined;
  go(0);
}

function finish(): void {
  show(analyzingScreen());
  const result = { scores: profileOf(answers, ai).scores, fields: answers.fields! };
  analyzing = window.setTimeout(() => {
    history.pushState(null, '', `#${encodeResult(result)}`);
    render();
  }, ANALYZING_MS);
}

function say(message: string): void {
  const el = document.querySelector('#message');
  if (el) el.textContent = message;
}

const checked = (): string[] =>
  [...app.querySelectorAll<HTMLInputElement>('input[name=answer]:checked')].map((el) => el.value);

async function copyLink(): Promise<void> {
  try {
    await navigator.clipboard.writeText(location.href);
    say('링크를 복사했어요.');
  } catch {
    // 복사가 막힌 브라우저에서는 직접 복사할 수 있게 보여 준다
    const input = document.querySelector<HTMLInputElement>('#link')!;
    input.hidden = false;
    input.value = location.href;
    input.focus();
    input.select();
    say('자동으로 복사하지 못했어요. 아래 링크를 직접 복사해 주세요.');
  }
}

app.addEventListener('click', (event) => {
  const action = (event.target as Element).closest<HTMLElement>('[data-action]')?.dataset.action;
  if (action === 'start') go(1);
  else if (action === 'back') history.back();
  else if (action === 'restart') restart();
  else if (action === 'copy') void copyLink();
});

app.addEventListener('change', (event) => {
  const input = event.target as HTMLInputElement;
  if (input.name !== 'answer') return;
  say('');
  if (input.type !== 'checkbox' || !input.checked) return;
  // '잘 모르겠어요'는 단독 선택이다
  for (const other of app.querySelectorAll<HTMLInputElement>('input[name=answer]:checked')) {
    if (other !== input && (input.value === UNSURE || other.value === UNSURE)) other.checked = false;
  }
  if (checked().length > FIELD_QUESTION.max) {
    input.checked = false;
    say(`${FIELD_QUESTION.max}개까지 고를 수 있어요. 바꾸려면 고른 것을 먼저 빼 주세요.`);
  }
});

app.addEventListener('input', (event) => {
  const input = event.target as HTMLTextAreaElement;
  if (input.name === 'note') answers.note = input.value;
});

app.addEventListener('submit', (event) => {
  event.preventDefault();
  const picked = checked();
  if (picked.length === 0) return say('하나를 골라 주세요.');
  const step = Math.min(stepOf(history.state), reachableStep());
  if (step === 1) {
    answers.fields = picked[0] === UNSURE ? [] : (picked as Field[]);
  } else {
    const question = walk(answers, ai).path[step - 2];
    if (question) answers.choices[question.id] = Number(picked[0]);
  }
  if (step < TOTAL_QUESTIONS) go(step + 1);
  else if (isComplete(answers, ai)) finish();
});

addEventListener('popstate', () => render());

const status = isAiEnabled().then((on) => { aiEnabled = on; });
// 결과 링크로 온 사람은 기다리게 하지 않는다. 시작 화면은 AI 안내가 뒤늦게 끼어들지 않게 잠깐 기다린다.
if (!decodeResult(location.hash)) await status;
if (aiEnabled) ai = newAiSession();
render(false);
