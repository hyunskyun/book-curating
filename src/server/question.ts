import { parseAiReply, parseAiRequest } from '../core';
import { AiError, askAi, hasAiSettings, type AiEnv } from './ai';

export interface Env extends AiEnv {
  AI_ENABLED?: string;
}
/** 화면은 6초를 기다린다. 서버가 조금 먼저 포기해야 까닭을 알려 줄 수 있다. */
const TIMEOUT_MS = 5700;
const MAX_BYTES = 6000;

/** 답변이 중간에 저장되지 않게 하고, 기록도 남기지 않는다 */
const json = (body: unknown, status = 200): Response =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });

export const isAiOn = (env: Env): boolean => env.AI_ENABLED === 'true' && hasAiSettings(env);
export const handleStatus = (env: Env): Response => json({ enabled: isAiOn(env) });

function isSameSite(request: Request): boolean {
  const site = request.headers.get('Sec-Fetch-Site');
  if (site !== null && site !== 'same-origin') return false;
  return request.headers.get('Origin') === new URL(request.url).origin;
}

function reasonOf(error: unknown): string {
  if (error instanceof AiError) return error.message;
  if (error instanceof SyntaxError) return 'broken-json';
  return error instanceof Error && error.name === 'TimeoutError' ? 'timeout' : 'network';
}

export async function handleQuestion(request: Request, env: Env): Promise<Response> {
  if (!isSameSite(request)) return json({ error: 'forbidden' }, 403);
  if (!isAiOn(env)) return json({ error: 'off' }, 503);
  if (Number(request.headers.get('Content-Length')) > MAX_BYTES) return json({ error: 'too-long' }, 413);
  const body = await request.arrayBuffer();
  if (body.byteLength > MAX_BYTES) return json({ error: 'too-long' }, 413);

  let parsed;
  try {
    parsed = parseAiRequest(JSON.parse(new TextDecoder().decode(body)));
  } catch { /* 아래에서 거절한다 */ }
  if (!parsed) return json({ error: 'bad-request' }, 400);

  try {
    const reply = parseAiReply(await askAi(parsed, env, AbortSignal.timeout(TIMEOUT_MS)), parsed.note !== undefined);
    return reply ? json(reply) : json({ error: 'invalid-reply' }, 502);
  } catch (error) {
    return json({ error: reasonOf(error) }, 502);
  }
}
