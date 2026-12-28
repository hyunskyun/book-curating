import { parseAiReply, type AiReply, type AiRequest } from './core';

const URL = '/api/question';
const STATUS_MS = 1500;
const TIMEOUT_MS = 6000;

/** AI를 켰는지 묻는다. 답이 늦거나 오류가 나면 꺼진 것으로 본다. */
export async function isAiEnabled(): Promise<boolean> {
  try {
    const response = await fetch(URL, { signal: AbortSignal.timeout(STATUS_MS) });
    return response.ok && (await response.json()).enabled === true;
  } catch {
    return false;
  }
}

/** 질문 하나를 받는다. 실패하면 undefined이고 다시 시도하지 않는다. */
export async function fetchQuestion(request: AiRequest): Promise<AiReply | undefined> {
  try {
    const response = await fetch(URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    return response.ok ? parseAiReply(await response.json(), request.note !== undefined) : undefined;
  } catch {
    return undefined;
  }
}
