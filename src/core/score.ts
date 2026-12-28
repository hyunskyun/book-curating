import { AXES, type Axis, type Scores } from './axes';
import type { Question } from './questions';

/** 축 하나에 대한 근거. 고정·준비된 질문은 정해진 가중치, AI 해석은 확신도를 weight로 쓴다. */
export interface Evidence {
  axis: Axis;
  score: number;
  weight: number;
}
export interface Profile {
  scores: Scores;
  /** 축마다 0~1 */
  confidence: Record<Axis, number>;
}

/** 질문에서 고른 답을 근거로 바꾼다. 점수에 영향이 없는 답이면 빈 배열이다. */
export function evidenceFrom(question: Question, optionIndex: number): Evidence[] {
  const option = question.options[optionIndex];
  if (!option) throw new RangeError(`${question.id}: ${optionIndex}번 선택지가 없습니다`);
  return option.effect ? [{ ...option.effect, weight: question.weight }] : [];
}

/** 축마다 가중평균을 낸다. 근거가 없는 축은 50점, 확신도 0이다. */
export function computeProfile(evidence: readonly Evidence[]): Profile {
  const scores = {} as Scores;
  const confidence = {} as Record<Axis, number>;
  for (const axis of AXES) {
    let weight = 0;
    let total = 0;
    for (const e of evidence) {
      if (e.axis !== axis) continue;
      weight += e.weight;
      total += e.score * e.weight;
    }
    scores[axis] = weight > 0 ? total / weight : 50;
    confidence[axis] = Math.min(1, weight);
  }
  return { scores, confidence };
}

/** 확신도가 같을 때의 순서. SPEC에 없는 목적과 난도는 맨 뒤에 둔다. */
const ASK_ORDER: readonly Axis[] = ['몰입', '전개', '탐색', '목적', '난도'];

/** 다음에 물을 축: 아직 묻지 않은 축 가운데 확신도가 가장 낮은 것. */
export function pickNextAxis(
  confidence: Record<Axis, number>,
  asked: readonly Axis[],
): Axis | undefined {
  let best: Axis | undefined;
  for (const axis of ASK_ORDER) {
    if (asked.includes(axis)) continue;
    if (best === undefined || confidence[axis] < confidence[best]) best = axis;
  }
  return best;
}
