import { EXPERIMENT_SIZE, type Kind } from '../core';
import { cover, esc } from './html';
import { AI_NOTICE, SPINNER } from './screens';

/** 평가 전에 서버가 주는 책 정보. 추천인지 알 수 있는 항목은 없다. */
export interface BlindBook { title: string; author: string; field: string; intro: string; caution: string }
export interface Rating { score?: number; read: boolean }
export interface Reveal { kinds: Kind[]; scores: number[]; recommended: number; random: number }

export const consentScreen = (ai: boolean): string => `
  <section class="exp-start"><div class="wrap narrow">
    <h1 tabindex="-1">추천 검증 실험</h1>
    <p class="exp-lead">질문 7개에 답한 뒤 책 6권을 보고, 얼마나 읽고 싶은지 평가해 주세요.</p>
    <div class="exp-box">
      <p>6권 중 일부는 무작위로 고른 책이며, 평가가 끝나면 알려 드립니다. 응답은 이름 없이 저장되며, 모은 결과는 누구나 볼 수 있게 공개됩니다.</p>
      <p class="small">취향 점수, 책 평가, 읽은 책 표시, AI가 만든 질문 수를 저장하고 공개해요. 참여한 시각은 저장만 하고 공개하지 않아요. 직접 쓴 글은 저장하지 않아요.</p>
      ${ai ? `<p class="small">${AI_NOTICE}</p>` : ''}
    </div>
    <label class="agree"><input type="checkbox" name="agree"> 내용을 읽었고, 참여에 동의해요.</label>
    <button class="primary" type="button" data-action="start">실험 시작하기</button>
    <p class="message" id="message" role="status"></p>
  </div></section>`;

export const messageScreen = (title: string, text: string, action?: { name: string; label: string }): string => `
  <section class="analyzing">
    <h1 tabindex="-1">${esc(title)}</h1><p>${esc(text)}</p>
    ${action ? `<button class="primary" type="button" data-action="${action.name}">${esc(action.label)}</button>` : ''}
  </section>`;

export const loadingScreen = (): string => `
  <section class="analyzing">${SPINNER}<h1 tabindex="-1">평가할 책 6권을 고르고 있어요</h1></section>`;

/** 카드는 모두 같은 색과 같은 모양이다 */
const card = (book: BlindBook, extra: string, tag = ''): string => `
  <article class="book rate">${cover(book, 0)}
    <div class="book-text">${tag}<h2>${esc(book.title)}</h2>
      <p class="small">${esc(book.author)} · ${esc(book.field)}</p>
      <p>${esc(book.intro)}</p>
      ${book.caution ? `<p class="small caution">주의소재: ${esc(book.caution)}</p>` : ''}
    </div>${extra}
  </article>`;

const scale = (i: number, { score, read }: Rating, locked: boolean): string => `
  <fieldset class="scale"${locked ? ' disabled' : ''}><legend>얼마나 읽고 싶나요?</legend>
    <div class="scale-row">${[1, 2, 3, 4, 5].map((n) => `
      <label><input type="radio" name="score-${i}" value="${n}"${score === n ? ' checked' : ''}><span>${n}</span></label>`).join('')}</div>
    <p class="scale-ends small" aria-hidden="true"><span>1 전혀 읽고 싶지 않다</span><span>5 매우 읽고 싶다</span></p>
    <label class="agree"><input type="checkbox" name="read-${i}"${read ? ' checked' : ''}> 이미 읽은 책이에요</label>
  </fieldset>`;

export const progressText = (ratings: readonly Rating[]): string => {
  const done = ratings.filter((r) => r.score !== undefined).length;
  return done === EXPERIMENT_SIZE ? '모두 평가했어요. 결과를 공개하면 점수를 고칠 수 없어요.' : `${EXPERIMENT_SIZE}권 가운데 ${done}권을 평가했어요.`;
};

export const ratingScreen = (books: readonly BlindBook[], ratings: readonly Rating[], locked: boolean): string => `
  <section class="exp"><div class="wrap narrow">
    <h1 tabindex="-1">책 6권을 평가해 주세요</h1>
    <p class="exp-lead">소개를 읽고 얼마나 읽고 싶은지 골라 주세요.</p>
    <div class="rates">${books.map((b, i) => card(b, scale(i, ratings[i]!, locked))).join('')}</div>
    <div class="exp-foot"><p class="message" id="message" role="status">${progressText(ratings)}</p>
      <button class="primary" type="button" data-action="reveal"${ratings.every((r) => r.score !== undefined) ? '' : ' disabled'}>결과 공개</button></div>
  </div></section>`;

export function revealScreen(books: readonly BlindBook[], ratings: readonly Rating[], reveal: Reveal): string {
  const row = (label: string, value: number, kind: Kind) => `
    <div class="versus-row"><p><b>${label}</b><span>${value.toFixed(2)}점</span></p>
      <div class="track" aria-hidden="true"><i class="${kind}" style="width:${value * 20}%"></i></div></div>`;
  return `
  <section class="exp"><div class="wrap narrow">
    <h1 tabindex="-1">결과를 공개할게요</h1>
    <p class="exp-lead">참여해 주셔서 고맙습니다. 응답을 저장했어요.</p>
    <div class="versus">${row('추천한 책 3권의 평균', reveal.recommended, 'recommended')}${row('무작위 책 3권의 평균', reveal.random, 'random')}</div>
    <div class="rates">${books.map((b, i) => {
      const random = reveal.kinds[i] === 'random';
      return card(b, `<p class="given">내 점수 <b>${reveal.scores[i]}점</b>${ratings[i]!.read ? ' · 이미 읽은 책' : ''}</p>`,
        `<p class="kind ${reveal.kinds[i]}">${random ? '무작위로 고른 책' : '추천한 책'}</p>`);
    }).join('')}</div>
    <p class="exp-foot"><a href="/">처음 화면으로 가기</a></p>
  </div></section>`;
}
