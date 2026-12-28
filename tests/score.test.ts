import { describe, expect, it } from 'vitest';
import {
  DISLIKE_QUESTION, PURPOSE_QUESTION, computeProfile, evidenceFrom, pickNextAxis,
} from '../src/core';

describe('점수 계산', () => {
  it('근거가 없으면 50점, 확신도 0', () => {
    const p = computeProfile([]);
    expect(Object.values(p.scores)).toEqual([50, 50, 50, 50, 50]);
    expect(Object.values(p.confidence)).toEqual([0, 0, 0, 0, 0]);
  });
  it('가중평균: 고정 4(0.5)와 준비된 질문(1.0)', () => {
    const p = computeProfile([
      { axis: '전개', score: 75, weight: 0.5 },
      { axis: '전개', score: 15, weight: 1 },
    ]);
    expect(p.scores.전개).toBeCloseTo(35);
    expect(p.confidence.전개).toBe(1); // 합 1.5지만 최대 1.0
    expect(p.scores.몰입).toBe(50);
  });
  it('AI 확신도를 가중치로 쓰고, 확신도 0은 근거로 치지 않는다', () => {
    const p = computeProfile([
      { axis: '몰입', score: 30, weight: 0.6 },
      { axis: '탐색', score: 90, weight: 0 },
    ]);
    expect(p.scores.몰입).toBeCloseTo(30);
    expect(p.confidence.몰입).toBeCloseTo(0.6);
    expect(p.scores.탐색).toBe(50);
  });
  it('답을 근거로 바꾼다', () => {
    expect(evidenceFrom(PURPOSE_QUESTION, 0)).toEqual([{ axis: '목적', score: 10, weight: 1 }]);
    expect(evidenceFrom(DISLIKE_QUESTION, 5)).toEqual([]);
    expect(() => evidenceFrom(PURPOSE_QUESTION, 9)).toThrow(RangeError);
  });
});

describe('다음에 물을 축', () => {
  const base = { 목적: 1, 난도: 1, 몰입: 0, 전개: 0, 탐색: 0 };
  it('같으면 몰입, 전개, 탐색 순이고 물은 축은 다시 고르지 않는다', () => {
    expect(pickNextAxis(base, [])).toBe('몰입');
    expect(pickNextAxis(base, ['몰입'])).toBe('전개');
    expect(pickNextAxis(base, ['몰입', '전개'])).toBe('탐색');
  });
  it('확신도가 가장 낮은 축이 먼저다', () => {
    expect(pickNextAxis({ ...base, 몰입: 0.5 }, [])).toBe('전개');
    expect(pickNextAxis({ ...base, 몰입: 0.5, 전개: 0.6 }, [])).toBe('탐색');
  });
});
