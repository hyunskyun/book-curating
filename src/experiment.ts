import './style.css';
import './experiment.css';
import { profileOf, walk, type Field, type Scores } from './core';
import { app, say } from './dom';
import { render, restart, runQuiz } from './quiz';
import {
  consentScreen, loadingScreen, messageScreen, progressText, ratingScreen, revealScreen,
  type BlindBook, type Rating, type Reveal,
} from './ui/experiment';

const DONE = 'experiment-done';
const TRIAL = 'experiment-trial';
const TIMEOUT_MS = 10_000;

interface Trial { token: string; books: BlindBook[]; ratings: Rating[]; locked: boolean }
interface StartRequest { scores: Scores; fields: Field[]; aiQuestions: number }

let agreed = false;
let open = false;
let request: StartRequest | undefined;
let startFailed = false;
let trial = readTrial();
let reveal: Reveal | undefined;

/** 저장소가 막힌 브라우저에서도 참여는 할 수 있게 한다 */
function store(area: 'localStorage' | 'sessionStorage', key: string, value?: string): string | null {
  try {
    if (value !== undefined) window[area].setItem(key, value);
    return window[area].getItem(key);
  } catch {
    return null;
  }
}

/** 새로 고쳐도 같은 6권을 이어서 평가한다 */
function readTrial(): Trial | undefined {
  try {
    return JSON.parse(store('sessionStorage', TRIAL) || 'null') ?? undefined;
  } catch {
    return undefined;
  }
}
const keepTrial = (): void => { store('sessionStorage', TRIAL, trial ? JSON.stringify(trial) : ''); };

async function post(path: string, body: unknown): Promise<{ status: number; body?: unknown }> {
  try {
    const response = await fetch(`/api/experiment/${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    return { status: response.status, body: await response.json() };
  } catch {
    return { status: 0 };
  }
}

async function begin(): Promise<void> {
  startFailed = false;
  render();
  const { status, body } = await post('start', request);
  if (status === 200) {
    trial = { ...(body as Pick<Trial, 'token' | 'books'>), ratings: Array.from({ length: 6 }, () => ({ read: false })), locked: false };
    keepTrial();
  } else {
    startFailed = true;
  }
  render();
}

async function submit(): Promise<void> {
  const button = app.querySelector<HTMLButtonElement>('[data-action=reveal]')!;
  if (!trial || button.disabled) return;
  // 누른 뒤에는 고칠 수 없다. 저장에 실패해도 같은 점수로 다시 보낸다.
  trial.locked = true;
  keepTrial();
  app.querySelectorAll('fieldset').forEach((el) => { el.disabled = true; });
  button.disabled = true;
  say('저장하고 있어요.');
  const { status, body } = await post('submit', { token: trial.token, ratings: trial.ratings });
  if (status === 200) {
    reveal = body as Reveal;
    store('localStorage', DONE, '1');
    store('sessionStorage', TRIAL, '');
    return render();
  }
  if (status === 410) {
    trial = undefined;
    keepTrial();
    request = undefined;
    restart();
    return say('시간이 많이 지나 저장할 수 없어요. 처음부터 다시 해 주세요.');
  }
  button.disabled = false;
  button.textContent = '다시 저장하기';
  say('저장하지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.');
}

function takeover(): string | undefined {
  if (reveal && trial) return revealScreen(trial.books, trial.ratings, reveal);
  if (store('localStorage', DONE)) return messageScreen('이미 참여하셨어요', '한 브라우저에서 한 번만 참여할 수 있어요. 고맙습니다.');
  if (!open) return messageScreen('지금은 실험을 할 수 없어요', '잠시 뒤에 다시 들어와 주세요.');
  if (trial) return ratingScreen(trial.books, trial.ratings, trial.locked);
  if (startFailed) return messageScreen('책을 불러오지 못했어요', '인터넷 연결을 확인하고 다시 눌러 주세요.', { name: 'retry', label: '다시 시도하기' });
  return request ? loadingScreen() : undefined;
}

app.addEventListener('change', (event) => {
  const input = event.target as HTMLInputElement;
  if (input.name === 'agree') {
    agreed = input.checked;
    return say('');
  }
  const [, kind, index] = /^(score|read)-(\d)$/.exec(input.name) ?? [];
  const rating = trial?.ratings[Number(index)];
  if (!trial || !rating || trial.locked) return;
  if (kind === 'score') rating.score = Number(input.value);
  else rating.read = input.checked;
  keepTrial();
  say(progressText(trial.ratings));
  app.querySelector<HTMLButtonElement>('[data-action=reveal]')!.disabled = trial.ratings.some((r) => r.score === undefined);
});

app.addEventListener('click', (event) => {
  const action = (event.target as Element).closest<HTMLElement>('[data-action]')?.dataset.action;
  if (action === 'reveal') void submit();
  else if (action === 'retry') void begin();
});

try {
  const response = await fetch('/api/experiment', { signal: AbortSignal.timeout(TIMEOUT_MS) });
  open = response.ok && (await response.json()).open === true;
} catch { /* 닫힌 것으로 본다 */ }

void runQuiz({
  // 시작 화면을 새로 그리면 동의도 다시 받는다
  start(ai) {
    agreed = false;
    return consentScreen(ai);
  },
  allowed: () => agreed,
  takeover,
  finish(answers, ai) {
    request = {
      scores: profileOf(answers, ai).scores,
      fields: answers.fields!,
      aiQuestions: walk(answers, ai).path.filter((q) => q.id.startsWith('ai:')).length,
    };
    void begin();
  },
});
