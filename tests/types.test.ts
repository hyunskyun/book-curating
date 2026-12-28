import { describe, expect, it } from 'vitest';
import {
  DIFFICULTY_QUESTION, DISLIKE_QUESTION, PREPARED_QUESTIONS, PURPOSE_QUESTION, READER_TYPES,
  classify, computeProfile, evidenceFrom, type Question,
} from '../src/core';

describe('유형 판정', () => {
  it('기준점과 같으면 그 유형 100%', () => {
    for (const type of READER_TYPES) {
      const [a, b] = classify(type.center);
      expect([a.type.name, a.percent, b.percent]).toEqual([type.name, 100, 0]);
    }
  });
  it('비율은 1/거리²로 나눈다', () => {
    // 감정 잠수부에서 거리 3인 점. 두 번째 유형과의 거리는 직접 계산해 비교한다.
    const scores = { 목적: 20, 몰입: 15, 난도: 38, 전개: 20, 탐색: 30 };
    const [a, b] = classify(scores);
    expect([a.type.name, b.type.name]).toEqual(['감정 잠수부', '휴식 산책자']);
    const w1 = 1 / 144;
    const w2 = 1 / (25 + 100 + 23 ** 2 + 25 + 100);
    expect(a.percent).toBe(Math.round((100 * w1) / (w1 + w2)));
    expect(a.percent + b.percent).toBe(100);
  });
  it('유형 15개에 소개, 설명 2문장, 요령 1문장이 있다', () => {
    expect(new Set(READER_TYPES.map((t) => t.name)).size).toBe(15);
    for (const t of READER_TYPES) {
      expect(t.intro).not.toBe('');
      expect(t.style.match(/다\./g), t.name).toHaveLength(2);
      expect(t.tip.match(/\./g), t.name).toHaveLength(1);
    }
  });
  it('7,680가지 답에서 15개 유형이 모두 나오고 15%를 넘지 않는다', () => {
    const questions: Question[] = [
      PURPOSE_QUESTION, DIFFICULTY_QUESTION, DISLIKE_QUESTION,
      PREPARED_QUESTIONS.몰입, PREPARED_QUESTIONS.전개, PREPARED_QUESTIONS.탐색,
    ];
    let combos: number[][] = [[]];
    for (const q of questions) combos = combos.flatMap((c) => q.options.map((_, i) => [...c, i]));
    expect(combos).toHaveLength(7680);

    const counts = new Map<string, number>();
    for (const combo of combos) {
      const { scores } = computeProfile(combo.flatMap((pick, i) => evidenceFrom(questions[i]!, pick)));
      const [a, b] = classify(scores);
      expect(a.percent).toBeGreaterThanOrEqual(b.percent);
      counts.set(a.type.name, (counts.get(a.type.name) ?? 0) + 1);
    }
    const shares = [...counts].map(([name, n]) => [name, (100 * n) / 7680] as const).sort((x, y) => y[1] - x[1]);
    console.log(shares.map(([name, p]) => `${name} ${p.toFixed(2)}%`).join('\n'));
    expect(shares).toHaveLength(15);
    expect(shares[0]![1]).toBeLessThanOrEqual(15);
  });
});
