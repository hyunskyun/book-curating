import { AXES, FIELDS, type Axis, type Field, type Scores } from './axes';
import type { Question } from './questions';
import type { Evidence } from './score';
import { READER_TYPES } from './types';

export const LIMITS = { question: 60, label: 25, note: 200, options: 4 } as const;
/** 맞춤 질문을 만들기 전에 이미 답한 고정 질문 수(분야 제외) */
const FIXED_ANSWERS = 3;
const MAX_ANSWERS = 5;

/** 화면이 서버로 보내는 것 */
export interface AiRequest {
  axis: Axis;
  /** 빈 배열이면 '잘 모르겠어요' */
  fields: Field[];
  answers: { question: string; answer: string }[];
  scores: Scores;
  /** 직접 쓴 글. 첫 호출에만 넣는다. */
  note?: string;
}
/** 서버가 검사를 마치고 화면에 주는 것 */
export interface AiReply {
  question: string;
  options: { label: string; score: number }[];
  interpretation: { axis: Axis; score: number; confidence: number }[];
}

type Json = Record<string, unknown>;
const isObject = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v);
const isAxis = (v: unknown): v is Axis => (AXES as readonly unknown[]).includes(v);
const isField = (v: unknown): v is Field => (FIELDS as readonly unknown[]).includes(v);
const isBetween = (v: unknown, min: number, max: number): v is number =>
  typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;
const isUnique = (values: readonly unknown[]): boolean => new Set(values).size === values.length;

/** 한 줄로 다듬은 글. 비었거나 길거나 줄바꿈 같은 제어 문자가 있으면 undefined */
function line(v: unknown, max: number): string | undefined {
  if (typeof v !== 'string') return undefined;
  const text = v.trim();
  return text !== '' && text.length <= max && !/\p{Cc}/u.test(text) ? text : undefined;
}

export function parseAiRequest(v: unknown): AiRequest | undefined {
  if (!isObject(v) || !isAxis(v.axis)) return undefined;
  const { axis, fields, answers, scores, note } = v;
  if (!Array.isArray(fields) || fields.length > 3 || !fields.every(isField) || !isUnique(fields)) return undefined;
  if (!Array.isArray(answers) || answers.length < FIXED_ANSWERS || answers.length > MAX_ANSWERS) return undefined;
  const clean: AiRequest['answers'] = [];
  for (const a of answers) {
    if (!isObject(a)) return undefined;
    const question = line(a.question, LIMITS.question);
    const answer = line(a.answer, LIMITS.label);
    if (question === undefined || answer === undefined) return undefined;
    clean.push({ question, answer });
  }
  if (!isObject(scores) || !AXES.every((x) => isBetween(scores[x], 0, 100))) return undefined;
  const request: AiRequest = {
    axis, fields, answers: clean,
    scores: Object.fromEntries(AXES.map((x) => [x, scores[x]])) as Scores,
  };
  if (note === undefined) return request;
  if (typeof note !== 'string' || note.trim() === '' || note.length > LIMITS.note) return undefined;
  if (answers.length !== FIXED_ANSWERS) return undefined;
  return { ...request, note };
}

/** 질문에 드러나면 안 되는 것: 유형 이름, 점수, 책 제목 표시, 링크 */
const revealsTooMuch = (text: string): boolean =>
  READER_TYPES.some((t) => text.includes(t.name)) || /[『「《〈<>]|\d+\s*점|https?:/.test(text);

/**
 * AI의 답을 검사한다. 하나라도 어긋나면 통째로 버린다.
 * 선택지 점수는 낮은 값에서 높은 값으로 고르게 퍼져 있어야 한다.
 */
export function parseAiReply(v: unknown, hasNote: boolean): AiReply | undefined {
  if (!isObject(v) || !Array.isArray(v.options) || !Array.isArray(v.interpretation)) return undefined;
  const question = line(v.question, LIMITS.question);
  if (question === undefined || revealsTooMuch(question)) return undefined;

  const options: AiReply['options'] = [];
  for (const o of v.options) {
    if (!isObject(o) || !isBetween(o.score, 0, 100)) return undefined;
    const label = line(o.label, LIMITS.label);
    if (label === undefined || revealsTooMuch(label)) return undefined;
    options.push({ label, score: o.score });
  }
  if (options.length !== LIMITS.options || !isUnique(options.map((o) => o.label))) return undefined;
  if (options[0]!.score > 30 || options.at(-1)!.score < 70) return undefined;
  for (let i = 1; i < options.length; i++) {
    if (!isBetween(options[i]!.score - options[i - 1]!.score, 10, 45)) return undefined;
  }

  const interpretation: AiReply['interpretation'] = [];
  for (const e of v.interpretation) {
    if (!isObject(e) || !isAxis(e.axis) || !isBetween(e.score, 0, 100) || !isBetween(e.confidence, 0, 1)) return undefined;
    interpretation.push({ axis: e.axis, score: e.score, confidence: e.confidence });
  }
  if (!isUnique(interpretation.map((e) => e.axis))) return undefined;
  // 직접 쓴 글이 없으면 해석할 것도 없다
  return { question, options, interpretation: hasNote ? interpretation : [] };
}

export const aiQuestion = (id: string, axis: Axis, reply: AiReply): Question => ({
  id,
  text: reply.question,
  weight: 1,
  options: reply.options.map(({ label, score }) => ({ label, effect: { axis, score } })),
});

export const aiEvidence = (reply: AiReply): Evidence[] =>
  reply.interpretation.map(({ axis, score, confidence }) => ({ axis, score, weight: confidence }));
