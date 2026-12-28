import {
  AXES, AXIS_ENDS, classify, leanText, recommend, similarityText, type Book, type Scores, type SharedResult,
} from '../core';
import { LIFE_NOTE } from '../content/life-note';
import aisle from '../images/aisle.webp';
import { TYPE_DETAILS } from '../content/type-details';
import { cover, esc } from './html';
import { FOOTER } from './screens';

/** 받침이 있으면 '은', 없으면 '는' */
const withTopic = (word: string): string => word + ((word.charCodeAt(word.length - 1) - 0xac00) % 28 ? '은' : '는');

const byline = (book: Book): string => [book.author, book.publisher, book.field].filter(Boolean).map(esc).join(' · ');

function bookCard(book: Book, user: Scores, style: number): string {
  const marks = [book.topPick && '강추', book.handPicked && '제작자가 직접 고른 책'].filter(Boolean);
  return `
  <article class="book">${cover(book, style)}
    <div class="book-text">
      <h3>${esc(book.title)}</h3>
      <p class="small">${byline(book)}</p>
      ${marks.length ? `<p class="marks">${marks.join(' · ')}</p>` : ''}
      <p>${esc(book.intro)}</p>
      <p>${esc(book.reason)}</p>
      <p class="near"><b>나와 가장 비슷한 점</b>${similarityText(user, book.scores)}</p>
      ${book.caution ? `<p class="small caution">주의소재: ${esc(book.caution)}</p>` : ''}
    </div>
  </article>`;
}

function axisRow(axis: (typeof AXES)[number], score: number): string {
  const [low, high] = AXIS_ENDS[axis];
  return `
  <li class="axis" style="--v:${score}">
    <p class="axis-head"><b>${axis}</b><span>${leanText(axis, score)}</span></p>
    <div class="axis-bar" aria-hidden="true"><i class="fill"></i><i class="knob"></i></div>
    <p class="axis-ends" aria-hidden="true"><span>${low}</span><span>${high}</span></p>
  </li>`;
}

function lifeCard(book: Book): string {
  const note = LIFE_NOTE.trim()
    ? LIFE_NOTE.trim().split(/\n\s*\n/).map((p) => `<p>${esc(p)}</p>`).join('')
    : '<p class="empty-note">제작자의 글이 들어갈 자리예요.</p>';
  return `
  <section class="sec" aria-labelledby="life"><div class="wrap narrow"><h2 id="life">제작자의 인생을 바꾼 책</h2>
    <article class="book life">${cover(book, 4)}
      <div class="book-text"><h3>${esc(book.title)}</h3><p class="small">${byline(book)}</p>${note}
        <p class="warn">의학계에서 논란이 있는 주장도 담겨 있습니다. 약이나 식단을 바꾸기 전에는 의사와 상의하세요.</p></div>
    </article></div>
  </section>`;
}

export function resultScreen({ scores, fields }: SharedResult, books: readonly Book[]): string {
  const [first, second] = classify(scores);
  const { matched, newField } = recommend(scores, fields, books);
  const life = books.find((b) => b.isLifeBook);
  const detail = TYPE_DETAILS[first.type.name]!;
  const notes: [string, string][] = [
    ['강점', detail.strength], ['놓치기 쉬운 점', detail.blind],
    ['책 고르는 요령', first.type.tip], ['이렇게 읽어 보세요', detail.habit],
  ];
  return `
  <div class="result">
    <section class="hero photo"><img src="${aisle}" width="1024" height="681" alt=""><div class="wrap">
      <p class="lead">나와 가장 가까운 독서 유형</p>
      <h1 class="type-name" tabindex="-1">${esc(first.type.name)}</h1>
      <p class="intro">${esc(first.type.intro)}</p>
      <div class="mix">
        <div class="mix-bar" aria-hidden="true"><i style="width:${first.percent}%"></i></div>
        <p class="mix-names"><span><b>${first.percent}%</b> ${esc(first.type.name)}</span><span><b>${second.percent}%</b> ${esc(second.type.name)}</span></p>
      </div>
    </div></section>
    <section class="sec" aria-labelledby="about"><div class="wrap narrow">
      <h2 id="about">${esc(withTopic(first.type.name))} 이런 독자예요</h2>
      <p class="portrait">${esc(first.type.style)}</p>
      <p class="portrait">${esc(detail.portrait)}</p>
      <dl class="notes">${notes.map(([t, d]) => `<div><dt>${t}</dt><dd>${esc(d)}</dd></div>`).join('')}</dl>
      ${second.percent ? `<div class="second"><h3>${esc(second.type.name)}의 모습도 ${second.percent}% 있어요</h3>
        <p>${esc(second.type.intro)}입니다. ${esc(second.type.style)}</p></div>` : ''}
    </div></section>
    <section class="sec tint" aria-labelledby="axes"><div class="wrap narrow"><h2 id="axes">나의 독서 취향</h2>
      <ul class="axes">${AXES.map((a) => axisRow(a, scores[a])).join('')}</ul></div></section>
    ${matched.length ? `<section class="sec" aria-labelledby="matched"><div class="wrap"><h2 id="matched">나에게 맞는 책 ${matched.length}권</h2>
      <div class="books">${matched.map((b, i) => bookCard(b, scores, i)).join('')}</div></div></section>` : ''}
    ${newField ? `<section class="sec tint" aria-labelledby="new"><div class="wrap narrow"><h2 id="new">고르지 않았지만 잘 맞을 책</h2>
      ${bookCard(newField, scores, 3)}</div></section>` : ''}
    ${life ? lifeCard(life) : ''}
    <div class="actions wrap">
      <button class="primary" type="button" data-action="copy">결과 링크 복사</button>
      <button class="secondary" type="button" data-action="restart">다시 하기</button>
      <p class="message" id="message" role="status"></p>
      <input class="link" id="link" type="text" readonly aria-label="결과 링크" hidden>
    </div>
    ${FOOTER}
  </div>`;
}
