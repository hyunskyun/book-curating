/** 답변이 중간에 저장되지 않게 하고, 기록도 남기지 않는다 */
export const json = (body: unknown, status = 200): Response =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });

function isSameSite(request: Request): boolean {
  const site = request.headers.get('Sec-Fetch-Site');
  if (site !== null && site !== 'same-origin') return false;
  return request.headers.get('Origin') === new URL(request.url).origin;
}

/** 다른 사이트에서 온 요청과 너무 긴 입력은 Response로 거절한다. JSON이 아니면 undefined를 준다. */
export async function readJson(request: Request, maxBytes: number): Promise<Response | { value: unknown }> {
  if (!isSameSite(request)) return json({ error: 'forbidden' }, 403);
  if (Number(request.headers.get('Content-Length')) > maxBytes) return json({ error: 'too-long' }, 413);
  const body = await request.arrayBuffer();
  if (body.byteLength > maxBytes) return json({ error: 'too-long' }, 413);
  try {
    return { value: JSON.parse(new TextDecoder().decode(body)) };
  } catch {
    return { value: undefined };
  }
}

export const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
