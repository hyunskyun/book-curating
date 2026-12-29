import { AXES, FIELDS, distanceSquared, type Axis, type Field, type Scores } from './axes';

/** 추천 계산에 필요한 항목만 둔다. 나머지 항목은 호출한 쪽의 타입에 그대로 남는다. */
export interface RecommendableBook {
  id: string;
  field: Field;
  author: string;
  scores: Scores;
  /** 인생책: 추천에서 빼고 전용 카드에만 보여 준다 */
  isLifeBook: boolean;
}
export interface Recommendation<B> {
  /** 최대 3권, 가까운 순서 */
  matched: B[];
  /** 고르지 않은 분야의 책. 후보가 없으면 없다. */
  newField?: B;
}

const MATCH_COUNT = 3;

/** 공저는 쉼표, 세미콜론, 빗금, 가운뎃점으로 나눈다. 한 명이라도 겹치면 같은 저자로 본다. 이름 뒤의 역할 표시는 뗀다. */
export function authorsOf(book: RecommendableBook): string[] {
  return book.author
    .split(/[,;/·]/)
    .map((name) => name.trim().replace(/\s+(원작|지음|편역|엮음|옮김)$/, '').replace(/\s+/g, ''))
    .filter(Boolean);
}

/**
 * @param selected 고른 분야. '잘 모르겠어요'면 빈 배열이고 전체 분야로 처리한다.
 */
export function recommend<B extends RecommendableBook>(
  scores: Scores,
  selected: readonly Field[],
  books: readonly B[],
): Recommendation<B> {
  // 인생책은 결과 화면에 늘 나오므로 그 저자도 이미 나온 것으로 친다
  const shownAuthors = new Set(books.filter((b) => b.isLifeBook).flatMap(authorsOf));
  const candidates = books
    .filter((b) => !b.isLifeBook && !authorsOf(b).some((a) => shownAuthors.has(a)))
    .map((book) => ({ book, d2: distanceSquared(scores, book.scores) }))
    .sort((a, b) => a.d2 - b.d2 || a.book.id.localeCompare(b.book.id, 'en', { numeric: true }));
  type Candidate = (typeof candidates)[number];

  /** start에서 시작해 저자가 겹치지 않게 가까운 순서로 채운다 */
  const fill = (pool: readonly Candidate[], start: readonly Candidate[] = []): Candidate[] => {
    const picked = [...start];
    const used = new Set(picked.flatMap((c) => authorsOf(c.book)));
    for (const c of pool) {
      if (picked.length >= MATCH_COUNT) break;
      const authors = authorsOf(c.book);
      if (picked.includes(c) || authors.some((a) => used.has(a))) continue;
      picked.push(c);
      authors.forEach((a) => used.add(a));
    }
    return picked.sort((a, b) => candidates.indexOf(a) - candidates.indexOf(b));
  };

  const fields: readonly Field[] = selected.length > 0 ? selected : FIELDS;
  const pool = candidates.filter((c) => fields.includes(c.book.field));
  let picked = fill(pool);

  // 분야를 2개 이상 골랐는데 한 분야만 나왔으면, 다른 분야 책을 하나 넣은 조합 중
  // 권수가 많고 거리 합이 가장 작은 것으로 바꾼다
  if (fields.length >= 2 && new Set(picked.map((c) => c.book.field)).size === 1) {
    const onlyField = picked[0]!.book.field;
    const total = (set: Candidate[]) => set.reduce((sum, c) => sum + Math.sqrt(c.d2), 0);
    const mixed = pool
      .filter((c) => c.book.field !== onlyField)
      .map((c) => fill(pool, [c]))
      .filter((set) => new Set(set.map((c) => c.book.field)).size >= 2)
      .sort((a, b) => b.length - a.length || total(a) - total(b));
    picked = mixed[0] ?? picked;
  }

  const excludedFields = selected.length > 0 ? selected : picked.map((c) => c.book.field);
  const usedAuthors = new Set(picked.flatMap((c) => authorsOf(c.book)));
  const newField = candidates.find(
    (c) => !excludedFields.includes(c.book.field)
      && !authorsOf(c.book).some((a) => usedAuthors.has(a)),
  );

  return { matched: picked.map((c) => c.book), newField: newField?.book };
}

/** 사용자와 책의 차이가 가장 작은 축. 같으면 축 순서를 따른다. */
export function closestAxis(user: Scores, book: Scores): Axis {
  return AXES.reduce((best, axis) =>
    Math.abs(user[axis] - book[axis]) < Math.abs(user[best] - book[best]) ? axis : best);
}
