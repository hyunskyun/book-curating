import { FIELDS, FIELD_QUESTION, READER_TYPES, TOTAL_QUESTIONS, type Field, type Question } from '../core';
import { ICON_BACK, ICON_CHECK, esc } from './html';

export function startScreen(): string {
  const spines = READER_TYPES.map((t, i) => `<li class="spine spine-${i % 5}"><span>${esc(t.name)}</span></li>`).join('');
  return `
  <section class="start">
    <div class="start-text">
      <h1 tabindex="-1">7개 질문에 답하면 나에게 맞는 책 4권을 찾아 드려요</h1>
      <p>2분 안팎이면 끝나요. 답변은 저장하지 않아요.</p>
      <button class="primary" type="button" data-action="start">질문 시작하기</button>
    </div>
    <ul class="shelf" aria-hidden="true">${spines}</ul>
  </section>`;
}

function bar(step: number): string {
  const ticks = Array.from({ length: TOTAL_QUESTIONS }, (_, i) => `<i${i < step ? ' class="on"' : ''}></i>`).join('');
  return `
  <header class="bar">
    <button class="plain" type="button" data-action="back">${ICON_BACK}이전</button>
    <div class="progress" role="progressbar" aria-label="질문 진행" aria-valuemin="1" aria-valuemax="${TOTAL_QUESTIONS}" aria-valuenow="${step}" aria-valuetext="${TOTAL_QUESTIONS}개 중 ${step}번째">
      <span>${TOTAL_QUESTIONS}개 중 ${step}번째</span><span class="ticks">${ticks}</span>
    </div>
    <button class="plain" type="button" data-action="restart">다시 하기</button>
  </header>`;
}

const option = (type: 'radio' | 'checkbox', value: string, label: string, checked: boolean): string => `
  <label class="opt"><input type="${type}" name="answer" value="${esc(value)}"${checked ? ' checked' : ''}>
    <span class="opt-face"><span>${esc(label)}</span><span class="opt-mark">${ICON_CHECK}</span></span></label>`;

interface QuestionView {
  step: number;
  text: string;
  hint?: string;
  options: string;
  className?: string;
  role: 'group' | 'radiogroup';
}
const questionScreen = ({ step, text, hint, options, className = '', role }: QuestionView): string => `
  <section class="question">
    ${bar(step)}
    <form class="q-body" novalidate>
      <div class="q-head"><h1 id="q" tabindex="-1">${esc(text)}</h1>${hint ? `<p>${esc(hint)}</p>` : ''}</div>
      <div class="opts ${className}" role="${role}" aria-labelledby="q" aria-describedby="message">${options}</div>
      <div class="q-foot"><p class="message" id="message" role="status"></p>
        <button class="primary" type="submit">${step === TOTAL_QUESTIONS ? '결과 보기' : '다음 질문'}</button></div>
    </form>
  </section>`;

export const UNSURE = 'unsure';

export function fieldScreen(selected: Field[] | undefined): string {
  const fields = FIELDS.map((f) => option('checkbox', f, f, selected?.includes(f) ?? false)).join('');
  return questionScreen({
    step: 1,
    text: FIELD_QUESTION.text,
    hint: `${FIELD_QUESTION.max}개까지 고를 수 있어요.`,
    options: fields + option('checkbox', UNSURE, FIELD_QUESTION.unsureLabel, selected?.length === 0),
    className: 'two-piles',
    role: 'group',
  });
}

export function choiceScreen(q: Question, step: number, choice: number | undefined): string {
  return questionScreen({
    step,
    text: q.text,
    options: q.options.map((o, i) => option('radio', String(i), o.label, i === choice)).join(''),
    role: 'radiogroup',
  });
}

export function analyzingScreen(): string {
  return `
  <section class="analyzing">
    <div class="pile" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
    <h1 tabindex="-1">답과 가까운 책을 고르고 있어요</h1>
  </section>`;
}
