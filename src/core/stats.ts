import { FIELDS, type Field, type Scores } from './axes';
import type { Kind } from './experiment';

export interface RatedBook {
  position: number;
  bookId: string;
  title: string;
  /** 나중에 목록에서 뺀 책이면 없다 */
  field?: Field;
  kind: Kind;
  score: number;
  read: boolean;
}
export interface ExperimentResponse {
  id: string;
  createdAt: string;
  scores: Scores;
  /** 맞춤 질문 3개 가운데 AI가 만든 질문 수 */
  aiQuestions: number;
  books: RatedBook[];
}

export interface Summary {
  /** 두 묶음을 모두 비교할 수 있는 사람 수 */
  people: number;
  recommended?: number;
  random?: number;
  difference?: number;
  wins: number;
  losses: number;
  ties: number;
  /** 동점을 뺀 양쪽 이항검정. 승패가 갈린 사람이 없으면 없다. */
  p?: number;
}

export const mean = (values: readonly number[]): number | undefined =>
  values.length > 0 ? values.reduce((a, b) => a + b, 0) / values.length : undefined;

export const scoresOf = (books: readonly RatedBook[], kind: Kind): number[] =>
  books.filter((b) => b.kind === kind).map((b) => b.score);

/** 이길 확률이 반반일 때, 이만큼 또는 이보다 더 한쪽으로 치우칠 확률 */
export function binomialP(wins: number, losses: number): number | undefined {
  const n = wins + losses;
  if (n === 0) return undefined;
  // 사람이 많아도 0으로 뭉개지지 않게 로그로 더한다
  let log = n * Math.log(0.5);
  let tail = 0;
  for (let k = 0; k <= Math.min(wins, losses); k++) {
    tail += Math.exp(log);
    log += Math.log(n - k) - Math.log(k + 1);
  }
  return Math.min(1, 2 * tail);
}

/** 읽은 책을 뺀다. 원래 응답은 바꾸지 않는다. */
export const withoutRead = (responses: readonly ExperimentResponse[]): ExperimentResponse[] =>
  responses.map((r) => ({ ...r, books: r.books.filter((b) => !b.read) }));

/** 사람마다 두 묶음의 평균을 내어 비교한다. 한 묶음이라도 비면 그 사람은 뺀다. */
export function summarize(responses: readonly ExperimentResponse[]): Summary {
  const pairs = responses.flatMap(({ books }) => {
    const recommended = mean(scoresOf(books, 'recommended'));
    const random = mean(scoresOf(books, 'random'));
    return recommended === undefined || random === undefined ? [] : [{ recommended, random }];
  });
  const gaps = pairs.map((p) => p.recommended - p.random);
  const wins = gaps.filter((g) => g > 1e-9).length;
  const losses = gaps.filter((g) => g < -1e-9).length;
  return {
    people: pairs.length,
    recommended: mean(pairs.map((p) => p.recommended)),
    random: mean(pairs.map((p) => p.random)),
    difference: mean(gaps),
    wins,
    losses,
    ties: pairs.length - wins - losses,
    p: binomialP(wins, losses),
  };
}

/** 1~5점을 준 책 수 */
export function distribution(responses: readonly ExperimentResponse[], kind: Kind): number[] {
  const counts = [0, 0, 0, 0, 0];
  for (const score of responses.flatMap((r) => scoresOf(r.books, kind))) counts[score - 1]! += 1;
  return counts;
}

export interface FieldRow { field: Field; recommended: number[]; random: number[] }

/** 평가가 하나라도 있는 분야의 점수 */
export function byField(responses: readonly ExperimentResponse[]): FieldRow[] {
  const books = responses.flatMap((r) => r.books);
  return FIELDS.map((field) => {
    const own = books.filter((b) => b.field === field);
    return { field, recommended: scoresOf(own, 'recommended'), random: scoresOf(own, 'random') };
  }).filter((row) => row.recommended.length + row.random.length > 0);
}

export const byAiQuestions = (responses: readonly ExperimentResponse[]): { count: number; summary: Summary }[] =>
  [0, 1, 2, 3].map((count) => ({ count, summary: summarize(responses.filter((r) => r.aiQuestions === count)) }));

const cell = (value: string | number): string => {
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
};

/** 책 한 권이 한 줄이다. 엑셀에서 한글이 깨지지 않게 BOM을 붙인다. */
export function toCsv(responses: readonly ExperimentResponse[]): string {
  const head = ['응답id', '시각', '목적', '몰입', '난도', '전개', '탐색', 'AI질문수', '화면순서', '책id', '제목', '분야', '구분', '점수', '이미읽음'];
  const rows = responses.flatMap((r) => r.books.map((b) => [
    r.id, r.createdAt, r.scores.목적, r.scores.몰입, r.scores.난도, r.scores.전개, r.scores.탐색, r.aiQuestions,
    b.position, b.bookId, b.title, b.field ?? '', b.kind === 'recommended' ? '추천' : '무작위', b.score, b.read ? 1 : 0,
  ]));
  return `\uFEFF${[head, ...rows].map((row) => row.map(cell).join(',')).join('\r\n')}\r\n`;
}
