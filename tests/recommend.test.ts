import { describe, expect, it } from 'vitest';
import {
  AXES, FIELDS, closestAxis, recommend, type Field, type RecommendableBook, type Scores,
} from '../src/core';

const all = (n: number): Scores => ({ 목적: n, 몰입: n, 난도: n, 전개: n, 탐색: n });
const me = all(50);
/** 테스트용 가짜 책. far는 사용자(50점)와의 축별 차이다. */
const book = (id: string, field: Field, far: number, author = `저자${id}`, isLifeBook = false): RecommendableBook =>
  ({ id, field, author, scores: all(50 + far), isLifeBook });
const ids = (books: RecommendableBook[]) => books.map((b) => b.id);

describe('책 추천', () => {
  it('고른 분야에서 가까운 순서로 3권, 고르지 않은 분야에서 1권', () => {
    const r = recommend(me, ['소설'], [
      book('1', '소설', 9), book('2', '소설', 1), book('3', '소설', 5), book('4', '소설', 3),
      book('5', '역사', 7), book('6', '예술', 2),
    ]);
    expect(ids(r.matched)).toEqual(['2', '4', '3']);
    expect(r.newField?.id).toBe('6');
  });
  it('분야를 2개 이상 고르면 최소 2개 분야가 나온다', () => {
    const r = recommend(me, ['소설', '역사'], [
      book('1', '소설', 1), book('2', '소설', 2), book('3', '소설', 3), book('4', '역사', 20), book('5', '역사', 30),
    ]);
    expect(ids(r.matched)).toEqual(['1', '2', '4']);
  });
  it('다른 분야 책이 앞 책과 저자가 같으면 앞 책을 바꿔서라도 2개 분야를 지킨다', () => {
    const r = recommend(me, ['소설', '역사'], [
      book('1', '소설', 1, '가'), book('2', '소설', 2), book('3', '소설', 3), book('4', '역사', 20, '가'),
    ]);
    expect(ids(r.matched)).toEqual(['2', '3', '4']);
  });
  it('같은 저자는 한 번만 나온다 (공저, 새 분야, 인생책 포함)', () => {
    const r = recommend(me, ['소설'], [
      book('1', '소설', 1, '김 하나'), book('2', '소설', 2, '이둘, 김하나'), book('3', '소설', 3),
      book('4', '소설', 4, '박셋'), book('5', '소설', 5),
      book('6', '역사', 1, '김하나'), book('7', '역사', 9),
      book('8', '자기계발·실용', 0, '박셋', true),
    ]);
    expect(ids(r.matched)).toEqual(['1', '3', '5']);
    expect(r.newField?.id).toBe('7');
  });
  it('저자 이름 뒤의 원작·편역 표시는 떼고 비교한다', () => {
    const r = recommend(me, ['소설'], [
      book('1', '소설', 1, '프리드리히 니체 원작, 어나니머스 편역'), book('2', '소설', 2, '프리드리히 니체'), book('3', '소설', 3),
    ]);
    expect(ids(r.matched)).toEqual(['1', '3']);
  });
  it("'잘 모르겠어요'면 새 분야는 맞춤 3권에 없는 분야다", () => {
    const r = recommend(me, [], [
      book('1', '소설', 1), book('2', '역사', 2), book('3', '소설', 3), book('4', '역사', 4), book('5', '예술', 5),
    ]);
    expect(ids(r.matched)).toEqual(['1', '2', '3']);
    expect(r.newField?.id).toBe('5');
  });
  it('인생책은 가장 가까워도 추천하지 않는다', () => {
    const r = recommend(me, ['소설'], [book('1', '소설', 0, '가', true), book('2', '역사', 0, '나', true), book('3', '소설', 9)]);
    expect(ids(r.matched)).toEqual(['3']);
    expect(r.newField).toBeUndefined();
  });
  it('후보가 모자라도 오류 없이 있는 책만 준다', () => {
    expect(recommend(me, ['소설'], [])).toEqual({ matched: [], newField: undefined });
    expect(recommend(me, [], [])).toEqual({ matched: [], newField: undefined });
    expect(ids(recommend(me, ['소설', '예술'], [book('1', '소설', 1), book('2', '소설', 2)]).matched)).toEqual(['1', '2']);
  });
  it('거리가 같으면 id 순서이고, 목록 순서가 바뀌어도 결과가 같다', () => {
    const books = ['10', '9', '2', '1'].map((id) => book(id, '소설', 5));
    expect(ids(recommend(me, ['소설'], books).matched)).toEqual(['1', '2', '9']);
    expect(ids(recommend(me, ['소설'], [...books].reverse()).matched)).toEqual(['1', '2', '9']);
  });
  it('무작위 목록 5,000개에서 규칙이 모두 지켜진다', () => {
    let seed = 1; // 고정 시드라 매번 같은 목록이다
    const rand = (n: number) => { seed = (seed * 48271) % 2147483647; return seed % n; };
    const randomScores = () => Object.fromEntries(AXES.map((a) => [a, rand(101)])) as Scores;
    for (let round = 0; round < 5000; round++) {
      const books = Array.from({ length: rand(25) }, (_, i): RecommendableBook => ({
        id: `${i}`, field: FIELDS[rand(8)]!, author: `저자${rand(12)}`, scores: randomScores(), isLifeBook: rand(20) === 0,
      }));
      const selected = [...new Set(Array.from({ length: rand(4) }, () => FIELDS[rand(8)]!))];
      const r = recommend(randomScores(), selected, books);
      const shown = [...r.matched, ...(r.newField ? [r.newField] : [])];
      const life = books.filter((b) => b.isLifeBook);
      const allowed = books.filter((b) => !b.isLifeBook && !life.some((l) => l.author === b.author)
        && (selected.length === 0 || selected.includes(b.field)));

      expect(shown.every((b) => books.includes(b) && !b.isLifeBook)).toBe(true);
      expect(new Set(shown.map((b) => b.author)).size).toBe(shown.length);
      expect(shown.some((b) => life.some((l) => l.author === b.author))).toBe(false);
      expect(r.matched.every((b) => allowed.includes(b))).toBe(true);
      const matchedFields = new Set(r.matched.map((b) => b.field));
      if (r.newField) expect(selected.length ? selected.includes(r.newField.field) : matchedFields.has(r.newField.field)).toBe(false);
      // 저자가 다른 두 분야의 짝이 하나라도 있으면 반드시 2개 분야가 나와야 한다
      const pairExists = allowed.some((a) => allowed.some((b) => a.field !== b.field && a.author !== b.author));
      if (selected.length !== 1 && pairExists) expect(matchedFields.size).toBeGreaterThanOrEqual(2);
    }
  });
});

describe('나와 가장 비슷한 점', () => {
  it('차이가 가장 작은 축, 같으면 축 순서', () => {
    expect(closestAxis(me, { ...all(80), 전개: 52 })).toBe('전개');
    expect(closestAxis(me, all(60))).toBe('목적');
  });
});
