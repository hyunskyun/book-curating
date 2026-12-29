import './style.css';
import books from 'virtual:books';
import { decodeResult, encodeResult, profileOf } from './core';
import { app, say } from './dom';
import { render, runQuiz, show } from './quiz';
import { analyzingScreen, startScreen } from './ui/screens';
import { resultScreen } from './ui/result';

const ANALYZING_MS = 900;
let analyzing: number | undefined;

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
  if ((event.target as Element).closest('[data-action=copy]')) void copyLink();
});

void runQuiz({
  start: startScreen,
  allowed: () => true,
  // 결과는 주소의 #으로 구분한다
  takeover() {
    clearTimeout(analyzing);
    const shared = decodeResult(location.hash);
    return shared && resultScreen(shared, books);
  },
  finish(answers, ai) {
    show(analyzingScreen());
    const result = { scores: profileOf(answers, ai).scores, fields: answers.fields! };
    analyzing = window.setTimeout(() => {
      history.pushState(null, '', `#${encodeResult(result)}`);
      render();
    }, ANALYZING_MS);
  },
});
