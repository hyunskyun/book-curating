import { FIELDS, FIELD_QUESTION, LIMITS, READER_TYPES, TOTAL_QUESTIONS, type Book, type Field, type Question } from '../core';
import { ICON_BACK, ICON_CHECK, cover, esc } from './html';

const SITE_NAME = 'TSUTAa 한모 도서 제안 시스템';
const AI_NOTICE = '맞춤 질문은 AI가 만듭니다. 답변이 Google에 전송되니 이름 같은 개인정보는 적지 마세요. 만 18세 이상만 이용해 주세요.';

export const FOOTER = `
  <footer class="footer"><div class="wrap"><b>${SITE_NAME}</b><p>개인이 만든 사이트입니다.</p></div></footer>`;

/** 첫 화면에 보여 줄 책. 제작자가 고른 책 가운데 분야가 겹치지 않게 다섯 권 */
function showcase(books: readonly Book[]): Book[] {
  const picks: Book[] = [];
  for (const b of books) {
    if (!(b.topPick || b.handPicked) || b.isLifeBook || b.caution.includes('비하') || b.title.length > 12) continue;
    if (picks.length < 5 && !picks.some((p) => p.field === b.field)) picks.push(b);
  }
  return picks;
}

export function startScreen(ai: boolean, books: readonly Book[]): string {
  const types = READER_TYPES.map((t) => `<li><b>${esc(t.name)}</b><span>${esc(t.intro)}</span></li>`).join('');
  return `
  <div class="start">
    <section class="intro-hero wrap">
      <h1 tabindex="-1">TSUTAa 한모 <br>도서 제안 시스템</h1>
      <p>7개 질문에 답하면 나에게 맞는 책 4권을 찾아 드려요.</p>
      <button class="primary" type="button" data-action="start">질문 시작하기</button>
      <p class="notice">2분 안팎이면 끝나요. ${ai ? '이 사이트는 답변을' : '답변은'} 저장하지 않아요.${ai ? `<br>${AI_NOTICE.replace('만 18세', '<br class="wide">만 18세')}` : ''}</p>
      <div class="showcase" aria-hidden="true">${showcase(books).map(cover).join('')}</div>
    </section>
    <section class="types"><div class="wrap">
      <h2>나는 어떤 독자일까요?</h2>
      <p>답에 따라 15가지 독서 유형 가운데 가장 가까운 두 가지를 알려 드려요.</p>
      <ul>${types}</ul>
    </div></section>
    ${FOOTER}
  </div>`;
}

function bar(step: number): string {
  return `
  <header class="bar">
    <div class="bar-row">
      <button class="plain" type="button" data-action="back">${ICON_BACK}이전</button>
      <span class="count" aria-hidden="true"><b>${step}</b> / ${TOTAL_QUESTIONS}</span>
      <button class="plain" type="button" data-action="restart">다시 하기</button>
    </div>
    <div class="progress" role="progressbar" aria-label="질문 진행" aria-valuemin="1" aria-valuemax="${TOTAL_QUESTIONS}" aria-valuenow="${step}" aria-valuetext="${TOTAL_QUESTIONS}개 중 ${step}번째"><i style="width:${(step / TOTAL_QUESTIONS) * 100}%"></i></div>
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
  extra?: string;
  className?: string;
  role: 'group' | 'radiogroup';
}
const questionScreen = ({ step, text, hint, options, extra = '', className = '', role }: QuestionView): string => `
  <section class="question">
    ${bar(step)}
    <form class="q-body" novalidate>
      <div class="q-head"><h1 id="q" tabindex="-1">${esc(text)}</h1>${hint ? `<p>${esc(hint)}</p>` : ''}</div>
      <div class="opts ${className}" role="${role}" aria-labelledby="q" aria-describedby="message">${options}</div>
      <div class="q-foot">${extra}<p class="message" id="message" role="status"></p>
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
    className: 'fields',
    role: 'group',
  });
}

export function choiceScreen(q: Question, step: number, choice: number | undefined, note?: string): string {
  return questionScreen({
    step,
    text: q.text,
    options: q.options.map((o, i) => option('radio', String(i), o.label, i === choice)).join(''),
    extra: note === undefined ? '' : noteField(note),
    role: 'radiogroup',
  });
}

const noteField = (note: string): string => `
  <label class="note">재미있게 읽은 책과 이유가 있다면 적어 주세요. <span class="small">(선택, ${LIMITS.note}자까지)</span>
    <textarea name="note" rows="2" maxlength="${LIMITS.note}">${esc(note)}</textarea></label>`;

const SPINNER = '<div class="spinner" aria-hidden="true"></div>';

/** AI가 질문을 만드는 동안. 이전과 다시 하기는 그대로 쓸 수 있다. */
export const waitingScreen = (step: number): string => `
  <section class="question waiting">
    ${bar(step)}
    <div class="analyzing">${SPINNER}<h1 tabindex="-1">답에 맞는 질문을 만들고 있어요</h1></div>
  </section>`;

export function analyzingScreen(): string {
  return `
  <section class="analyzing">
    ${SPINNER}
    <h1 tabindex="-1">답과 가까운 책을 고르고 있어요</h1>
  </section>`;
}
