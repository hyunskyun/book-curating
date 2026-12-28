import { aiEvidence, aiQuestion, type AiReply, type AiRequest } from './ai-question';
import { AXES, type Axis, type Field, type Scores } from './axes';
import {
  DIFFICULTY_QUESTION, DISLIKE_QUESTION, PREPARED_QUESTIONS, PURPOSE_QUESTION, type Question,
} from './questions';
import { computeProfile, evidenceFrom, pickNextAxis, type Evidence, type Profile } from './score';

export const FIXED_QUESTIONS: readonly Question[] = [PURPOSE_QUESTION, DIFFICULTY_QUESTION, DISLIKE_QUESTION];
/** 분야 1개 + 고정 3개 + 맞춤 3개 */
export const TOTAL_QUESTIONS = 7;
const CUSTOM_COUNT = 3;
export const MAX_AI_CALLS = 3;

export interface Answers {
  /** undefined면 아직 고르지 않은 것, 빈 배열이면 '잘 모르겠어요' */
  fields?: Field[];
  /** 질문 id → 고른 선택지 번호 */
  choices: Record<string, number>;
  /** 고정 4 아래에 직접 쓴 글. AI를 켰을 때만 받는다. */
  note?: string;
}

/** 한 사람이 처음부터 결과까지 가는 동안의 AI 상태. '다시 하기'를 누르면 새로 만든다. */
export interface AiSession {
  calls: number;
  /** 한 번이라도 실패했는지. 그 뒤로는 준비된 질문만 쓴다. */
  failed: boolean;
  /** 보낸 내용 → 받은 답. 앞의 답이 바뀌면 보낼 내용도 달라져 저절로 새로 묻는다. */
  replies: Record<string, AiReply>;
}
export const newAiSession = (): AiSession => ({ calls: 0, failed: false, replies: {} });
export const requestKey = (request: AiRequest): string => JSON.stringify(request);

interface Walk {
  path: Question[];
  evidence: Evidence[];
  /** 다음 질문을 AI에게 받아야 하면 보낼 내용 */
  request?: AiRequest;
}

/**
 * 분야 다음에 나올 질문들. 앞의 답에 따라 맞춤 질문이 달라지므로 답이 바뀔 때마다 다시 구한다.
 * 답하지 않은 질문이나 AI에게 받아야 할 질문을 만나면 거기까지만 준다.
 */
export function walk(answers: Answers, ai?: AiSession): Walk {
  const path: Question[] = [];
  const evidence: Evidence[] = [];
  const said: AiRequest['answers'] = [];
  /** 질문을 길에 넣고, 이미 답했는지 알려 준다 */
  const visit = (q: Question): boolean => {
    path.push(q);
    const choice = answers.choices[q.id];
    if (choice === undefined) return false;
    evidence.push(...evidenceFrom(q, choice));
    said.push({ question: q.text, answer: q.options[choice]!.label });
    return true;
  };

  for (const q of FIXED_QUESTIONS) if (!visit(q)) return { path, evidence };
  const prepared: Partial<Record<Axis, Question>> = PREPARED_QUESTIONS;
  const asked: Axis[] = [];
  while (asked.length < CUSTOM_COUNT) {
    const { scores, confidence } = computeProfile(evidence);
    const axis = pickNextAxis(confidence, asked);
    if (axis === undefined) break;
    let q = prepared[axis];
    if (ai) {
      const note = asked.length === 0 ? answers.note?.trim() : undefined;
      const request: AiRequest = {
        axis,
        fields: answers.fields ?? [],
        answers: [...said],
        scores: Object.fromEntries(AXES.map((a) => [a, Math.round(scores[a])])) as Scores,
        ...(note ? { note } : {}),
      };
      const key = requestKey(request);
      const reply = ai.replies[key];
      if (reply) {
        evidence.push(...aiEvidence(reply));
        q = aiQuestion(`ai:${key}`, axis, reply);
      } else if (!ai.failed && ai.calls < MAX_AI_CALLS) {
        return { path, evidence, request };
      }
    }
    asked.push(axis);
    if (q && !visit(q)) return { path, evidence };
  }
  return { path, evidence };
}

export const questionPath = (answers: Answers, ai?: AiSession): Question[] => walk(answers, ai).path;
export const profileOf = (answers: Answers, ai?: AiSession): Profile => computeProfile(walk(answers, ai).evidence);

/** 분야까지 포함해 모든 질문에 답했는지 */
export function isComplete(answers: Answers, ai?: AiSession): boolean {
  const path = questionPath(answers, ai);
  return answers.fields !== undefined
    && path.length === TOTAL_QUESTIONS - 1
    && path.every((q) => answers.choices[q.id] !== undefined);
}
