import './style.css';
import './experiment.css';
import { toCsv, withoutRead, type ExperimentResponse } from './core';
import { app } from './dom';
import { dataScreen } from './ui/data';
import { SPINNER } from './ui/screens';
import { messageScreen } from './ui/experiment';

let responses: ExperimentResponse[] = [];
let skipRead = false;

async function load(): Promise<void> {
  app.innerHTML = `<section class="analyzing">${SPINNER}<h1>실험 데이터를 불러오고 있어요</h1></section>`;
  try {
    const response = await fetch('/api/data', { signal: AbortSignal.timeout(15_000) });
    if (!response.ok) throw new Error(String(response.status));
    responses = (await response.json()).responses;
    draw();
  } catch {
    app.innerHTML = messageScreen('데이터를 불러오지 못했어요', '잠시 뒤에 다시 눌러 주세요.', { name: 'reload', label: '다시 불러오기' });
  }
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

app.addEventListener('change', (event) => {
  const input = event.target as HTMLInputElement;
  if (input.name !== 'scope') return;
  skipRead = input.value === 'unread';
  draw();
  app.querySelector<HTMLInputElement>('input[name=scope]:checked')?.focus();
});
app.addEventListener('click', (event) => {
  const action = (event.target as Element).closest<HTMLElement>('[data-action]')?.dataset.action;
  if (action === 'csv') download();
  else if (action === 'reload') void load();
});

void load();
