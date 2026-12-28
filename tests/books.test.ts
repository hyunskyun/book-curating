import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  DIFFICULTY_QUESTION, DISLIKE_QUESTION, FIELDS, PREPARED_QUESTIONS, PURPOSE_QUESTION,
  computeProfile, evidenceFrom, loadBooks, parseCsv, recommend, type Field, type Question,
} from '../src/core';

const csv = readFileSync(new URL('../data/books.csv', import.meta.url), 'utf8');
const header = csv.split('\n')[0]!;
const row = (over: Record<string, string> = {}) => {
  const base: Record<string, string> = {
    id: 'T1', 분야: '소설', 제목: '가', 저자: '나', 출판사: '미확인', 출간연도: '미확인', 첫출간연도: '미확인', ISBN13: '미확인',
    목적: '0', 몰입: '100', 난도: '50', 전개: '50', 탐색: '50', 키워드: '다', 소개: '라', 추천이유: '마', 주의소재: '',
    점수확신도: '상', 표지주소: '', 후보출처: '바', 확인주소: '미확인', 선정자: '직접', 특별표시: '',
  };
  return header.split(',').map((k) => over[k] ?? base[k]).join(',');
};
const load = (...rows: string[]) => loadBooks([header, ...rows].join('\n'));

describe('책 목록 검사', () => {
  it('실제 목록이 검사를 통과하고 인생책은 하나다', () => {
    const books = loadBooks(csv);
    expect(new Set(books.map((b) => b.field)).size).toBe(FIELDS.length);
    expect(books.filter((b) => b.isLifeBook)).toHaveLength(1);
    expect(books.some((b) => b.publisher === '미확인')).toBe(false);
  });
  it('따옴표 칸 안의 쉼표, 겹따옴표, 줄바꿈을 읽는다', () => {
    expect(parseCsv('a,"b,""c""\nd"\r\ne,\n')).toEqual([['a', 'b,"c"\nd'], ['e', '']]);
  });
  it('문제가 있으면 멈춘다', () => {
    expect(load(row())).toHaveLength(1);
    expect(() => load(row({ 소개: '' }))).toThrow('소개');
    expect(() => load(row({ 저자: '미확인' }))).toThrow('저자');
    expect(() => load(row({ 분야: '만화' }))).toThrow('분야');
    expect(() => load(row({ 난도: '101' }))).toThrow('난도');
    expect(() => load(row({ 난도: '-1' }))).toThrow('난도');
    expect(() => load(row({ ISBN13: '9788937460754' }))).toThrow('ISBN13');
    expect(() => load(row(), row())).toThrow('id가 겹칩니다');
    expect(() => load(row({ ISBN13: '9788937460753' }), row({ id: 'T2', ISBN13: '9788937460753' }))).toThrow('T1와 겹칩니다');
    expect(() => load(`${row()},덤`)).toThrow('24개');
    expect(() => loadBooks('id,제목\n1,2')).toThrow('첫 줄');
  });
});

describe('실제 목록으로 추천', () => {
  it('모든 답 조합과 여러 분야 선택에서 늘 4권이 나온다', () => {
    const books = loadBooks(csv);
    const questions: Question[] = [
      PURPOSE_QUESTION, DIFFICULTY_QUESTION, DISLIKE_QUESTION,
      PREPARED_QUESTIONS.몰입, PREPARED_QUESTIONS.전개, PREPARED_QUESTIONS.탐색,
    ];
    let combos: number[][] = [[]];
    for (const q of questions) combos = combos.flatMap((c) => q.options.map((_, i) => [...c, i]));
    const selections: Field[][] = [[], ...FIELDS.map((f) => [f]), ['소설', '과학·기술'], ['역사', '예술', '사회·경제']];
    const shown = new Map<string, number>();
    let results = 0;
    combos.forEach((combo, n) => {
      const { scores } = computeProfile(combo.flatMap((pick, i) => evidenceFrom(questions[i]!, pick)));
      const selected = selections[n % selections.length]!;
      const r = recommend(scores, selected, books);
      expect(r.matched).toHaveLength(3);
      expect(r.newField).toBeDefined();
      if (selected.length !== 1) expect(new Set(r.matched.map((b) => b.field)).size).toBeGreaterThanOrEqual(2);
      for (const b of [...r.matched, r.newField!]) shown.set(b.title, (shown.get(b.title) ?? 0) + 1);
      results++;
    });
    const top = [...shown].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([t, c]) => `${t} ${((100 * c) / results).toFixed(1)}%`);
    console.log(`한 번이라도 추천된 책 ${shown.size}/${books.length}권, 가장 자주: ${top.join(', ')}`);
  });
});
