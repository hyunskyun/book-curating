import type { Axis, Field } from './axes';
import {
  DIFFICULTY_QUESTION, DISLIKE_QUESTION, PREPARED_QUESTIONS, PURPOSE_QUESTION, type Question,
} from './questions';
import { computeProfile, evidenceFrom, pickNextAxis, type Evidence, type Profile } from './score';

export const FIXED_QUESTIONS: readonly Question[] = [PURPOSE_QUESTION, DIFFICULTY_QUESTION, DISLIKE_QUESTION];
/** 분야 1개 + 고정 3개 + 맞춤 3개 */
export const TOTAL_QUESTIONS = 7;
const CUSTOM_COUNT = 3;

export interface Answers {
  /** undefined면 아직 고르지 않은 것, 빈 배열이면 '잘 모르겠어요' */
  fields?: Field[];
  /** 질문 id → 고른 선택지 번호 */
  choices: Record<string, number>;
}

/**
 * 분야 다음에 나올 질문들. 앞의 답에 따라 맞춤 질문의 순서가 달라지므로 답이 바뀔 때마다 다시 구한다.
 * 답하지 않은 질문을 만나면 거기까지만 준다.
 */
export function questionPath(answers: Answers): Question[] {
  const path: Question[] = [];
  const evidence: Evidence[] = [];
  /** 질문을 길에 넣고, 이미 답했는지 알려 준다 */
  const visit = (q: Question): boolean => {
    path.push(q);
    const choice = answers.choices[q.id];
    if (choice === undefined) return false;
    evidence.push(...evidenceFrom(q, choice));
    return true;
  };

  for (const q of FIXED_QUESTIONS) if (!visit(q)) return path;
  const asked: Axis[] = [];
  while (asked.length < CUSTOM_COUNT) {
    const axis = pickNextAxis(computeProfile(evidence).confidence, asked);
    if (axis === undefined) break;
    asked.push(axis);
    const prepared: Partial<Record<Axis, Question>> = PREPARED_QUESTIONS;
    const q = prepared[axis];
    if (q && !visit(q)) return path;
  }
  return path;
}

export function profileOf(answers: Answers): Profile {
  return computeProfile(questionPath(answers).flatMap((q) => {
    const choice = answers.choices[q.id];
    return choice === undefined ? [] : evidenceFrom(q, choice);
  }));
}

/** 분야까지 포함해 모든 질문에 답했는지 */
export function isComplete(answers: Answers): boolean {
  const path = questionPath(answers);
  return answers.fields !== undefined
    && path.length === TOTAL_QUESTIONS - 1
    && path.every((q) => answers.choices[q.id] !== undefined);
}
