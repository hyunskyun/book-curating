import type { Field, Scores } from './axes';
import { authorsOf, recommend, type RecommendableBook } from './recommend';

export type Kind = 'recommended' | 'random';
export const EXPERIMENT_SIZE = 6;

export interface Pick<B> { book: B; kind: Kind }

/** 0 이상 1 미만 */
type Random = () => number;

/**
 * 추천 3권과, 분야를 하나씩 맞춘 무작위 3권을 섞어서 준다.
 * 새로운 분야의 책과 인생책은 넣지 않고, 6권의 저자는 겹치지 않는다.
 */
export function pickExperiment<B extends RecommendableBook>(
  scores: Scores, fields: readonly Field[], books: readonly B[], random: Random,
): Pick<B>[] {
  const { matched, newField } = recommend(scores, fields, books);
  const picks: Pick<B>[] = matched.map((book) => ({ book, kind: 'recommended' }));
  const used = new Set(matched.flatMap(authorsOf));
  for (const { field } of matched) {
    const pool = books.filter((b) => b.field === field && !b.isLifeBook && b !== newField && !matched.includes(b)
      && !authorsOf(b).some((a) => used.has(a)));
    const book = pool[Math.floor(random() * pool.length)];
    if (!book) throw new Error(`무작위로 고를 책이 모자란다: ${field}`);
    picks.push({ book, kind: 'random' });
    authorsOf(book).forEach((a) => used.add(a));
  }
  if (picks.length !== EXPERIMENT_SIZE) throw new Error('책 6권을 고르지 못했다');
  for (let i = picks.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [picks[i], picks[j]] = [picks[j]!, picks[i]!];
  }
  return picks;
}
