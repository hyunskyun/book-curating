import { parseAiReply, parseAiRequest } from '../core';
import { AiError, askAi, hasAiSettings, type AiEnv } from './ai';
import { json, readJson } from './http';

export interface Env extends AiEnv {
  AI_ENABLED?: string;
}
/** 화면은 6초를 기다린다. 서버가 조금 먼저 포기해야 까닭을 알려 줄 수 있다. */
const TIMEOUT_MS = 5700;
const MAX_BYTES = 6000;

export const isAiOn = (env: Env): boolean => env.AI_ENABLED === 'true' && hasAiSettings(env);
export const handleStatus = (env: Env): Response => json({ enabled: isAiOn(env) });

function reasonOf(error: unknown): string {
  if (error instanceof AiError) return error.message;
  if (error instanceof SyntaxError) return 'broken-json';
  return error instanceof Error && error.name === 'TimeoutError' ? 'timeout' : 'network';
}

export async function handleQuestion(request: Request, env: Env): Promise<Response> {
  const body = await readJson(request, MAX_BYTES);
  if (body instanceof Response) return body;
  if (!isAiOn(env)) return json({ error: 'off' }, 503);
  const parsed = parseAiRequest(body.value);
  if (!parsed) return json({ error: 'bad-request' }, 400);

  try {
    const reply = parseAiReply(await askAi(parsed, env, AbortSignal.timeout(TIMEOUT_MS)), parsed.note !== undefined);
    return reply ? json(reply) : json({ error: 'invalid-reply' }, 502);
  } catch (error) {
    return json({ error: reasonOf(error) }, 502);
  }
}
