export const AXES = ['목적', '몰입', '난도', '전개', '탐색'] as const;
export type Axis = (typeof AXES)[number];
/** 축마다 0~100 */
export type Scores = Record<Axis, number>;

export const FIELDS = [
  '소설', '시·에세이', '인문·철학', '역사', '사회·경제', '과학·기술', '예술', '자기계발·실용',
] as const;
export type Field = (typeof FIELDS)[number];

/**
 * 거리의 제곱. 소수점 계산 오차 때문에 동점이 갈리지 않도록 소수 6자리로 맞춘다.
 * 순서 비교는 제곱값으로 해도 유클리드 거리와 같다.
 */
export function distanceSquared(a: Scores, b: Scores): number {
  const sum = AXES.reduce((acc, axis) => acc + (a[axis] - b[axis]) ** 2, 0);
  return Math.round(sum * 1e6) / 1e6;
}
