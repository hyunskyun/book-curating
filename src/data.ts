import './style.css';
import './experiment.css';
import { toCsv, withoutRead, type ExperimentResponse } from './core';
import { app, say } from './dom';
import { dataScreen, loginScreen } from './ui/data';

let responses: ExperimentResponse[] = [];
let skipRead = false;

const ERRORS: Record<number, string> = {
  401: '비밀번호가 맞지 않아요.',
  503: '아직 저장소나 비밀번호를 설정하지 않았어요.',
};

async function login(password: string): Promise<void> {
  say('불러오고 있어요.');
  let status = 0;
  try {
    const response = await fetch('/api/data', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password }),
      signal: AbortSignal.timeout(15_000),
    });
    status = response.status;
    if (response.ok) {
      responses = (await response.json()).responses;
      return draw();
    }
  } catch { /* 아래에서 알린다 */ }
  say(ERRORS[status] ?? '불러오지 못했어요. 잠시 뒤에 다시 해 주세요.');
}

function draw(): void {
  app.innerHTML = dataScreen(responses, skipRead ? withoutRead(responses) : responses, skipRead);
}

function download(): void {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([toCsv(responses)], { type: 'text/csv;charset=utf-8' }));
  link.download = `추천검증실험_${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

app.addEventListener('submit', (event) => {
  event.preventDefault();
  void login(app.querySelector<HTMLInputElement>('#password')!.value);
});
app.addEventListener('change', (event) => {
  const input = event.target as HTMLInputElement;
  if (input.name !== 'scope') return;
  skipRead = input.value === 'unread';
  draw();
  app.querySelector<HTMLInputElement>('input[name=scope]:checked')?.focus();
});
app.addEventListener('click', (event) => {
  if ((event.target as Element).closest('[data-action=csv]')) download();
});

app.innerHTML = loginScreen();
