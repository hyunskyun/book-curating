import {
  byAiQuestions, byField, distribution, mean, summarize, withoutRead, type ExperimentResponse, type Summary,
} from '../core';

const points = (v: number | undefined): string => (v === undefined ? '-' : v.toFixed(2));
const signed = (v: number | undefined): string => (v === undefined ? '-' : `${v > 0 ? '+' : ''}${v.toFixed(2)}`);
const chance = (p: number | undefined): string => (p === undefined ? '-' : p < 0.001 ? '0.1% 미만' : `${(p * 100).toFixed(1)}%`);

export const loginScreen = (): string => `
  <section class="exp"><div class="wrap narrow">
    <h1>실험 데이터</h1>
    <p class="exp-lead">제작자만 볼 수 있어요. 비밀번호를 넣어 주세요.</p>
    <form class="login"><label for="password">비밀번호</label>
      <input id="password" type="password" autocomplete="current-password" required>
      <button class="primary" type="submit">열기</button>
      <p class="message" id="message" role="status"></p></form>
    <p><a href="/">처음 화면으로 가기</a></p>
  </div></section>`;

const table = (caption: string, head: string[], rows: string[][]): string => `
  <div class="table"><table><caption>${caption}</caption>
    <thead><tr>${head.map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead>
    <tbody>${rows.map(([first, ...rest]) => `<tr><th scope="row">${first}</th>${rest.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody>
  </table></div>`;

const summaryCells = (s: Summary): string[] => [
  `${s.people}명`, points(s.recommended), points(s.random), signed(s.difference), `${s.wins} / ${s.losses} / ${s.ties}`, chance(s.p),
];
const SUMMARY_HEAD = ['비교한 사람', '추천 평균', '무작위 평균', '차이', '이김 / 짐 / 동점', '이항검정 확률'];

const LEGEND = '<p class="legend"><span><i class="recommended"></i>추천한 책</span><span><i class="random"></i>무작위 책</span></p>';

function distributionChart(responses: readonly ExperimentResponse[]): string {
  const groups = [distribution(responses, 'recommended'), distribution(responses, 'random')] as const;
  const totals = groups.map((g) => g.reduce((a, b) => a + b, 0));
  const share = (g: 0 | 1, i: number) => (totals[g] ? (100 * groups[g][i]!) / totals[g]! : 0);
  const max = Math.max(1, ...[0, 1, 2, 3, 4].flatMap((i) => [share(0, i), share(1, i)]));
  const bar = (g: 0 | 1, i: number) => `
    <div class="bar-line"><div class="track-bare"><i class="${g ? 'random' : 'recommended'}" style="width:${(share(g, i) / max) * 100}%"></i></div>
      <span><span class="sr">${g ? '무작위' : '추천'} </span>${Math.round(share(g, i))}% (${groups[g][i]}권)</span></div>`;
  return `${LEGEND}<ul class="dist">${[4, 3, 2, 1, 0].map((i) => `<li><b>${i + 1}점</b><div>${bar(0, i)}${bar(1, i)}</div></li>`).join('')}</ul>`;
}

export function dataScreen(all: readonly ExperimentResponse[], shown: readonly ExperimentResponse[], skipRead: boolean): string {
  const s = summarize(shown);
  const scope = (value: string, label: string, on: boolean) =>
    `<label><input type="radio" name="scope" value="${value}"${on ? ' checked' : ''}><span>${label}</span></label>`;
  const head = `
    <div class="data-head"><div><h1>실험 데이터</h1><p class="exp-lead">참가자 ${all.length}명</p></div>
      <button class="secondary" type="button" data-action="csv"${all.length ? '' : ' disabled'}>CSV 내려받기</button></div>`;
  if (all.length === 0) {
    return `<section class="exp"><div class="wrap">${head}<p class="exp-box">아직 응답이 없어요. 참가자에게 <b>/experiment</b> 주소를 알려 주세요.</p></div></section>`;
  }
  return `
  <section class="exp data"><div class="wrap">${head}
    <fieldset class="scope"><legend class="sr">계산에 넣을 책</legend>
      ${scope('all', '읽은 책 포함', !skipRead)}${scope('unread', '읽은 책 제외', skipRead)}</fieldset>

    <div class="tiles">
      <div class="tile main"><p>평균 점수 차이 (추천 - 무작위)</p><b>${signed(s.difference)}점</b></div>
      <div class="tile"><p><i class="dot recommended"></i>추천한 책 평균</p><b>${points(s.recommended)}</b></div>
      <div class="tile"><p><i class="dot random"></i>무작위 책 평균</p><b>${points(s.random)}</b></div>
    </div>

    <h2>추천이 이겼나요?</h2>
    <p>사람마다 추천 3권과 무작위 3권의 평균을 비교했어요.</p>
    <div class="tiles">
      <div class="tile"><p>추천이 이긴 사람</p><b>${s.wins}명</b></div>
      <div class="tile"><p>추천이 진 사람</p><b>${s.losses}명</b></div>
      <div class="tile"><p>동점</p><b>${s.ties}명</b></div>
      <div class="tile"><p>이항검정 확률</p><b>${chance(s.p)}</b></div>
    </div>
    <p class="small">‘이항검정 확률’은 추천에 아무 효과가 없어 이기고 질 확률이 반반일 때, 결과가 이만큼 또는 그보다 더 한쪽으로 치우칠 확률이에요. 동점은 빼고 이항분포로 양쪽을 모두 계산했어요. 보통 5%보다 작으면 우연으로 보기 어렵다고 해요. 추천에 효과가 없을 확률이라는 뜻은 아니에요.</p>

    <h2>점수 분포</h2>
    ${distributionChart(shown)}

    ${table('읽은 책을 넣고 뺐을 때', ['', ...SUMMARY_HEAD], [
      ['읽은 책 포함', ...summaryCells(summarize(all))], ['읽은 책 제외', ...summaryCells(summarize(withoutRead(all)))],
    ])}
    <p class="small">읽은 책을 뺀 뒤 추천이나 무작위 책이 한 권도 남지 않은 사람은 비교에서 빠져요.</p>

    ${table('분야별 결과', ['분야', '추천 평균', '무작위 평균', '차이', '평가 수 (추천 / 무작위)'], byField(shown).map((r) => {
      const [a, b] = [mean(r.recommended), mean(r.random)];
      return [r.field, points(a), points(b), signed(a === undefined || b === undefined ? undefined : a - b), `${r.recommended.length} / ${r.random.length}`];
    }))}

    ${table('AI가 만든 질문 수에 따른 결과', ['맞춤 질문 3개 중', ...SUMMARY_HEAD],
      byAiQuestions(shown).map(({ count, summary }) => [`${count}개`, ...summaryCells(summary)]))}
    <p class="small">나누어 볼수록 사람 수가 적어 차이가 우연히 커질 수 있어요.</p>
  </div></section>`;
}
