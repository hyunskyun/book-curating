// 디자인 시안 3개(질문·결과 화면)를 파일 하나로 만든다.
// 실행: npx tsx design/mockups/build.ts <PretendardVariable.woff2 경로> <출력 폴더>
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { AXES, PURPOSE_QUESTION, classify, type Axis, type Scores } from '../../src/core';

const [fontPath, outDir] = process.argv.slice(2) as [string, string];
const here = dirname(fileURLToPath(import.meta.url));

// 결과 화면 예시: 생각이 깊어지기 / 어려워도 파고들 만한 책 / 뻔하고 익숙한 내용 / 글쓴이의 생각 / 흐름을 따라 천천히 / 궁금한 책
const scores: Scores = { 목적: 65, 몰입: 60, 난도: 65, 전개: 35, 탐색: 70 };
const [first, second] = classify(scores);

const ENDS: Record<Axis, [string, string]> = {
  목적: ['재미·휴식', '배움·성장'], 몰입: ['인물·감정', '논리·구조'], 난도: ['술술', '도전'],
  전개: ['잔잔함', '빠름'], 탐색: ['익숙함', '낯섦'],
};
const lean = (axis: Axis) => {
  const d = scores[axis] - 50;
  const side = ENDS[axis][d < 0 ? 0 : 1];
  return Math.abs(d) < 5 ? '가운데' : `${side} 쪽${Math.abs(d) >= 30 ? '이 뚜렷함' : ''}`;
};

// 책 목록을 받기 전이라 자리만 보여 준다. 실제 책처럼 보이는 내용은 넣지 않는다.
const books = [
  { title: '책 제목', field: '소설', near: '천천히 흐르는 전개', note: '' },
  { title: '조금 더 긴 책 제목이 오는 경우', field: '과학·기술', near: '생각이 깊어지는 책', note: '주의소재가 있으면 여기에 작게 표시' },
  { title: '두 번째 소설 제목', field: '소설', near: '낯선 소재와 형식', note: '' },
];
const other = { title: '새 분야 책 제목', field: '역사', near: '파고들 만한 난도', note: '' };
type Book = typeof other;

const check = '<svg class="check" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12.5 9.5 18 20 6.5" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const back = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 5 8 12l6.5 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

const options = (t: string) => PURPOSE_QUESTION.options.map((o, i) =>
  `<label class="opt"><input type="radio" name="q-${t}" value="${i}"${i === 2 ? ' checked' : ''}><span class="opt-face"><span class="opt-label">${o.label}</span><span class="opt-mark">${check}</span></span></label>`).join('');

const nav = `<button class="ghost" type="button">${back}이전</button>`;
const restart = '<button class="ghost" type="button">다시 하기</button>';
const progress = '<div class="progress" role="progressbar" aria-label="진행" aria-valuemin="1" aria-valuemax="7" aria-valuenow="2"><span class="progress-text">7개 중 2번째</span><span class="progress-track"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></span></div>';
const steps = ['분야', '목적', '난도', '경험', '맞춤 1', '맞춤 2', '맞춤 3'];
const stepTabs = `<ol class="tabs" aria-label="질문 순서">${steps.map((s, i) => `<li class="${i < 1 ? 'done' : i === 1 ? 'now' : ''}"${i === 1 ? ' aria-current="step"' : ''}><span class="tab-n">${i < 1 ? check : i + 1}</span><span class="tab-t">${s}</span></li>`).join('')}</ol>`;

const question = (t: string) => `
<section class="view q" data-view="q" aria-label="질문 화면">
  <header class="bar">${nav}${t === 'c' ? '<span class="progress-text">7개 중 2번째</span>' : progress}${restart}</header>
  ${t === 'c' ? stepTabs : ''}
  <form class="q-body">
    <h2 class="q-title" id="qt-${t}">${PURPOSE_QUESTION.text}</h2>
    <div class="opts" role="radiogroup" aria-labelledby="qt-${t}">${options(t)}</div>
    <button class="next" type="submit">다음 질문</button>
  </form>
</section>`;

const axes = `<div class="axes">${AXES.map((a) => `
  <div class="axis" style="--v:${scores[a]}">
    <p class="axis-head"><b>${a}</b><span>${lean(a)}</span></p>
    <div class="axis-bar" aria-hidden="true"><i class="fill"></i><i class="dot"></i></div>
    <p class="axis-ends"><span>${ENDS[a][0]}</span><span>${ENDS[a][1]}</span></p>
  </div>`).join('')}</div>`;

const cover = (b: Book, i: number) => `<div class="cover cover-${i}" aria-hidden="true"><span class="cover-field">${b.field}</span><span class="cover-title">${b.title}</span><span class="cover-author">저자</span></div>`;
const bookItem = (b: Book, i: number) => `
  <article class="book">${cover(b, i)}
    <div class="book-text"><h4>${b.title}</h4><p class="by">저자 · 출판사 · ${b.field}</p>
      <p>책 소개가 들어가는 자리입니다. 두세 줄 정도의 길이를 가정했습니다.</p>
      <p>추천이유가 들어가는 자리입니다.</p>
      <p class="near"><b>나와 가장 비슷한 점</b> ${b.near}</p>${b.note ? `<p class="caution">${b.note}</p>` : ''}</div>
  </article>`;

const mix = `<div class="mix" style="--p:${first.percent};--q:${second.percent}"><p class="mix-a"><span>${first.type.name}</span><b>${first.percent}%</b></p><p class="mix-b"><span>${second.type.name}</span><b>${second.percent}%</b></p></div>`;

const result = (t: string) => `
<section class="view r" data-view="r" aria-label="결과 화면" hidden>
  ${t === 'c' ? `<nav class="tabs" aria-label="결과 바로 가기">${[['type', '유형'], ['axes', '취향'], ['books', '맞춤'], ['new', '새 분야'], ['life', '인생책']].map(([id, n]) => `<a href="#${t}-${id}"><span class="tab-t">${n}</span></a>`).join('')}</nav>` : ''}
  <div class="hero" id="${t}-type">
    <div class="hero-text"><p class="hero-lead">나와 가장 가까운 독서 유형</p><h2 class="type-name">${first.type.name.replace(' ', ' <br>')}</h2><p class="intro">${first.type.intro}</p></div>
    ${mix}
    <div class="hero-more"><p>${first.type.style}</p><p class="tip"><b>책 고르는 요령</b> ${first.type.tip}</p></div>
  </div>
  <div class="sec sec-axes" id="${t}-axes"><h3>나의 독서 취향</h3>${axes}</div>
  <div class="sec sec-books" id="${t}-books"><h3>나에게 맞는 책 3권</h3><div class="books">${books.map(bookItem).join('')}</div></div>
  <div class="sec sec-new" id="${t}-new"><h3>고르지 않았지만 잘 맞을 책</h3>${bookItem(other, 3)}</div>
  <div class="sec sec-life" id="${t}-life"><h3>제작자의 인생을 바꾼 책</h3><p class="slot">제작자가 줄 글이 들어갈 자리</p><p class="warn">의학계에서 논란이 있는 주장도 담겨 있습니다. 약이나 식단을 바꾸기 전에는 의사와 상의하세요.</p></div>
  <div class="actions"><button class="next" type="button">결과 링크 복사</button><button class="second" type="button">다시 하기</button></div>
</section>`;

const names: Record<string, string> = { a: '쌓은 책', b: '큰 글자', c: '색인 탭' };
const body = `
<div class="switch" role="group" aria-label="시안 고르기">
  <div class="switch-set">${Object.entries(names).map(([k, n]) => `<button type="button" data-theme-btn="${k}" aria-pressed="${k === 'a'}">${k.toUpperCase()}<span> ${n}</span></button>`).join('')}</div>
  <div class="switch-set"><button type="button" data-view-btn="q" aria-pressed="true">질문</button><button type="button" data-view-btn="r" aria-pressed="false">결과</button></div>
</div>
${Object.keys(names).map((t) => `<main class="mock ${t}" data-theme="${t}"${t === 'a' ? '' : ' hidden'}>${question(t)}${result(t)}</main>`).join('')}`;

const script = `
const state={t:'a',v:'q'};
const apply=()=>{
  document.querySelectorAll('.mock').forEach(m=>{m.hidden=m.dataset.theme!==state.t;m.querySelectorAll('.view').forEach(v=>v.hidden=v.dataset.view!==state.v)});
  document.querySelectorAll('[data-theme-btn]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.themeBtn===state.t));
  document.querySelectorAll('[data-view-btn]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.viewBtn===state.v));
  scrollTo(0,0);
};
document.addEventListener('click',e=>{const b=e.target.closest('[data-theme-btn],[data-view-btn]');if(!b)return;if(b.dataset.themeBtn)state.t=b.dataset.themeBtn;else state.v=b.dataset.viewBtn;apply()});
document.querySelectorAll('form').forEach(f=>f.addEventListener('submit',e=>{e.preventDefault();state.v='r';apply()}));
const m=/^#([abc])([qr])$/.exec(location.hash);if(m){state.t=m[1];state.v=m[2];apply()}
`;

mkdirSync(outDir, { recursive: true });
const css = readFileSync(join(here, 'mockups.css'), 'utf8');
const subset = join(outDir, 'subset.woff2');
writeFileSync(join(outDir, 'text.txt'), `${body.replace(/<[^>]+>/g, ' ')} 0123456789%·,.?`);
execFileSync('pyftsubset', [fontPath, `--text-file=${join(outDir, 'text.txt')}`, `--output-file=${subset}`, '--flavor=woff2', '--layout-features=*']);
const font = readFileSync(subset).toString('base64');
writeFileSync(join(outDir, 'index.html'), `<!DOCTYPE html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>책 추천 사이트 디자인 시안</title>
<meta name="claude:search" content="책 추천 사이트의 디자인 시안 3개를 비교하는 페이지. 위쪽 막대에서 시안 A, B, C와 질문 화면, 결과 화면을 바꿔 볼 수 있다. 코발트, 짙은 초록, 토마토색을 각각 주조색으로 쓴다.">
<style>@font-face{font-family:Pretendard;font-weight:45 920;src:url(data:font/woff2;base64,${font}) format('woff2')}
${css}</style></head><body>${body}<script>${script}</script></body></html>`);
console.log(first.type.name, first.percent, second.type.name, second.percent);
