import { AXES, FIELDS, type Field, type Scores } from './axes';

export interface SharedResult {
  scores: Scores;
  /** 빈 배열이면 '잘 모르겠어요' */
  fields: Field[];
}

/**
 * 결과 링크의 # 뒷부분. 점수와 고른 분야만 담는다. # 뒤는 서버로 전송되지 않는다.
 * 점수를 반올림하면 유형이 달라질 수 있어 그대로 적는다.
 */
export function encodeResult({ scores, fields }: SharedResult): string {
  return `s=${AXES.map((a) => scores[a]).join('-')}&f=${fields.map((f) => FIELDS.indexOf(f)).join('')}`;
}

/** 형식이 조금이라도 다르면 undefined */
export function decodeResult(hash: string): SharedResult | undefined {
  const m = /^#?s=(\d{1,3}(?:\.\d{1,17})?(?:-\d{1,3}(?:\.\d{1,17})?){4})&f=([0-7]{0,3})$/.exec(hash);
  if (!m) return undefined;
  const values = m[1]!.split('-').map(Number);
  const picks = [...m[2]!];
  if (values.some((v) => v > 100) || new Set(picks).size !== picks.length) return undefined;
  return {
    scores: Object.fromEntries(AXES.map((a, i) => [a, values[i]!])) as Scores,
    fields: picks.map((i) => FIELDS[Number(i)]!),
  };
}
