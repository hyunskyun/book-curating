import { describe, expect, it } from 'vitest';
import {
  AXES, PREPARED_QUESTIONS, classify, closestAxis, decodeResult, encodeResult, isComplete, leanText,
  profileOf, questionPath, similarityText, type Answers, type Scores,
} from '../src/core';

const fixed = (dislike: number) => ({ purpose: 2, difficulty: 2, dislike });
const ids = (choices: Record<string, number>) => questionPath({ choices }).map((q) => q.id);
const { 몰입, 전개, 탐색 } = PREPARED_QUESTIONS;

describe('질문 흐름', () => {
  it('답한 곳까지만 이어진다', () => {
    expect(ids({})).toEqual(['purpose']);
    expect(ids({ purpose: 0 })).toEqual(['purpose', 'difficulty']);
  });
  it('고정 4의 답에 따라 맞춤 질문 순서가 바뀐다', () => {
    const custom = { [몰입.id]: 0, [전개.id]: 0, [탐색.id]: 0 };
    const order = (dislike: number) => ids({ ...fixed(dislike), ...custom }).slice(3);
    expect(order(5)).toEqual([몰입.id, 전개.id, 탐색.id]);
    expect(order(0)).toEqual([몰입.id, 탐색.id, 전개.id]);
    expect(order(1)).toEqual([전개.id, 탐색.id, 몰입.id]);
    expect(order(3)).toEqual([몰입.id, 전개.id, 탐색.id]);
  });
  it('앞의 답을 바꾸면 점수가 다시 계산된다', () => {
    const choices = { ...fixed(0), [몰입.id]: 2, [전개.id]: 1, [탐색.id]: 2 };
    expect(profileOf({ choices }).scores.전개).toBeCloseTo((75 * 0.5 + 35) / 1.5);
    expect(profileOf({ choices: { ...choices, dislike: 5 } }).scores.전개).toBe(35);
  });
  it('7개를 모두 답해야 끝난다', () => {
    const answers: Answers = { fields: [], choices: { ...fixed(5), [몰입.id]: 0, [전개.id]: 0 } };
    expect(isComplete(answers)).toBe(false);
    answers.choices[탐색.id] = 0;
    expect(isComplete(answers)).toBe(true);
    expect(isComplete({ choices: answers.choices })).toBe(false);
  });
});

describe('결과 링크', () => {
  const scores = { 목적: 65, 몰입: 60, 난도: 65, 전개: 125 / 3, 탐색: 0 };
  it('다시 열어도 점수와 분야가 그대로다', () => {
    for (const fields of [[], ['소설', '자기계발·실용'] as const]) {
      const back = decodeResult(`#${encodeResult({ scores, fields: [...fields] })}`);
      expect(back).toEqual({ scores, fields });
      expect(classify(back!.scores)).toEqual(classify(scores));
    }
  });
  it('망가진 링크는 받지 않는다', () => {
    for (const bad of ['', '#', '#s=1-2-3-4&f=0', '#s=1-2-3-4-101&f=0', '#s=1-2-3-4-5&f=8', '#s=1-2-3-4-5&f=00', '#s=1-2-3-4-5&f=0123', '#s=a-2-3-4-5&f=', '#s=1-2-3-4-5&f=0&x=<b>']) {
      expect(decodeResult(bad), bad).toBeUndefined();
    }
  });
});

describe('말로 바꾸기', () => {
  const all = (n: number) => Object.fromEntries(AXES.map((a) => [a, n])) as Scores;
  it('축마다 어느 쪽인지 말한다', () => {
    expect([10, 40, 50, 70, 90].map((v) => leanText('전개', v)))
      .toEqual(['뚜렷하게 잔잔함 쪽', '잔잔함 쪽', '가운데', '빠름 쪽', '뚜렷하게 빠름 쪽']);
  });
  it('가장 가까운 축으로 비슷한 점을 말한다', () => {
    const book = { ...all(0), 전개: 88 };
    expect(closestAxis(all(90), book)).toBe('전개');
    expect(similarityText(all(90), book)).toBe('빠르게 나아가는 속도가 잘 맞아요.');
  });
});
