import type { Axis, Scores } from './axes';
import { closestAxis } from './recommend';

/** 축 양 끝의 뜻 [0쪽, 100쪽] */
export const AXIS_ENDS: Record<Axis, readonly [string, string]> = {
  목적: ['재미·휴식', '배움·성장'],
  몰입: ['인물·감정', '논리·구조'],
  난도: ['술술', '도전'],
  전개: ['잔잔함', '빠름'],
  탐색: ['익숙함', '낯섦'],
};

/** 점수를 숫자 없이 말로 바꾼다 */
export function leanText(axis: Axis, score: number): string {
  const off = score - 50;
  if (Math.abs(off) < 5) return '가운데';
  const side = `${AXIS_ENDS[axis][off < 0 ? 0 : 1]} 쪽`;
  return Math.abs(off) >= 30 ? `뚜렷하게 ${side}` : side;
}

/** [0쪽, 가운데, 100쪽] */
const SIMILAR: Record<Axis, readonly [string, string, string]> = {
  목적: ['재미와 쉼을 바라는 마음이 닮았어요.', '재미와 배움을 고루 바라는 점이 닮았어요.', '배우고 자라려는 마음이 닮았어요.'],
  몰입: ['사람과 감정에 끌리는 점이 닮았어요.', '감정과 논리를 함께 보는 점이 닮았어요.', '논리와 짜임새에 끌리는 점이 닮았어요.'],
  난도: ['술술 읽히는 편안함이 잘 맞아요.', '조금 집중하면 되는 난도가 잘 맞아요.', '파고들 만한 어려움이 잘 맞아요.'],
  전개: ['천천히 흐르는 속도가 잘 맞아요.', '느리지도 빠르지도 않은 속도가 잘 맞아요.', '빠르게 나아가는 속도가 잘 맞아요.'],
  탐색: ['익숙하고 편안한 내용이 잘 맞아요.', '익숙함과 새로움이 섞인 정도가 잘 맞아요.', '처음 만나는 낯선 내용이 잘 맞아요.'],
};

/** "나와 가장 비슷한 점". 차이가 가장 작은 축을 골라 사용자와 책의 가운데 점수로 말한다. */
export function similarityText(user: Scores, book: Scores): string {
  const axis = closestAxis(user, book);
  const middle = (user[axis] + book[axis]) / 2;
  return SIMILAR[axis][middle < 40 ? 0 : middle <= 60 ? 1 : 2];
}
