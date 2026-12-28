import {
  AXES, AXIS_ENDS, classify, leanText, recommend, similarityText, type Book, type Scores, type SharedResult,
} from '../core';
import { LIFE_NOTE } from '../content/life-note';
import { esc } from './html';

/** 표지 모양 카드. 제목과 색만 쓰고 실제 표지는 흉내 내지 않는다. */
const cover = (book: Book, style: number): string => `
  <div class="cover cover-${style}" aria-hidden="true"><span class="cover-small">${esc(book.field)}</span>
    <span class="cover-title${book.title.length > 14 ? ' long' : ''}">${esc(book.title)}</span><span class="cover-small cover-author">${esc(book.author)}</span></div>`;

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
  <section class="sec tint" aria-labelledby="life"><h2 id="life">제작자의 인생을 바꾼 책</h2>
    <article class="book life">${cover(book, 0)}
      <div class="book-text"><h3>${esc(book.title)}</h3><p class="small">${byline(book)}</p>${note}
        <p class="warn">의학계에서 논란이 있는 주장도 담겨 있습니다. 약이나 식단을 바꾸기 전에는 의사와 상의하세요.</p></div>
    </article>
  </section>`;
}

export function resultScreen({ scores, fields }: SharedResult, books: readonly Book[]): string {
  const [first, second] = classify(scores);
  const { matched, newField } = recommend(scores, fields, books);
  const life = books.find((b) => b.isLifeBook);
  const cut = first.type.name.lastIndexOf(' ');
  const name = cut < 0 ? esc(first.type.name) : `${esc(first.type.name.slice(0, cut))} <br>${esc(first.type.name.slice(cut + 1))}`;
  return `
  <div class="result">
    <section class="hero">
      <div><p>나와 가장 가까운 독서 유형</p>
        <h1 class="type-name" tabindex="-1">${name}</h1><p class="intro">${esc(first.type.intro)}</p></div>
      <div class="mix" style="--p:${first.percent};--q:${second.percent}">
        <p class="mix-a"><span>${esc(first.type.name)}</span><b>${first.percent}%</b></p>
        <p class="mix-b"><span>${esc(second.type.name)}</span><b>${second.percent}%</b></p></div>
      <div class="hero-more"><p>${esc(first.type.style)}</p><p><b>책 고르는 요령</b>${esc(first.type.tip)}</p></div>
    </section>
    <section class="sec sec-axes" aria-labelledby="axes"><h2 id="axes">나의 독서 취향</h2>
      <ul class="axes">${AXES.map((a) => axisRow(a, scores[a])).join('')}</ul></section>
    ${matched.length ? `<section class="sec tint" aria-labelledby="matched"><h2 id="matched">나에게 맞는 책 ${matched.length}권</h2>
      <div class="books">${matched.map((b, i) => bookCard(b, scores, i)).join('')}</div></section>` : ''}
    ${newField ? `<section class="sec sec-new" aria-labelledby="new"><h2 id="new">고르지 않았지만 잘 맞을 책</h2>
      ${bookCard(newField, scores, 3)}</section>` : ''}
    ${life ? lifeCard(life) : ''}
    <div class="actions">
      <button class="primary" type="button" data-action="copy">결과 링크 복사</button>
      <button class="secondary" type="button" data-action="restart">다시 하기</button>
      <p class="message" id="message" role="status"></p>
      <input class="link" id="link" type="text" readonly aria-label="결과 링크" hidden>
    </div>
  </div>`;
}
