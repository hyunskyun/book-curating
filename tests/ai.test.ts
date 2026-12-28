import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  MAX_AI_CALLS, PREPARED_QUESTIONS, isComplete, newAiSession, parseAiReply, parseAiRequest, profileOf,
  requestKey, walk, type AiReply, type AiRequest, type AiSession, type Answers,
} from '../src/core';
import { handleQuestion, handleStatus, type Env } from '../src/server/question';

const reply = (over: Partial<AiReply> = {}): AiReply => ({
  question: '과학책에서 더 끌리는 쪽은 어느 쪽인가요?',
  options: [
    { label: '발견한 사람의 이야기', score: 15 }, { label: '발견의 순간', score: 40 },
    { label: '쉬운 원리 설명', score: 62 }, { label: '빈틈없는 증명', score: 88 },
  ],
  interpretation: [],
  ...over,
});
const request: AiRequest = {
  axis: '몰입', fields: ['과학·기술'],
  answers: [1, 2, 3].map((n) => ({ question: `질문 ${n}`, answer: '답' })),
  scores: { 목적: 65, 몰입: 50, 난도: 65, 전개: 50, 탐색: 80 },
};
const base = (): Answers => ({ fields: ['과학·기술'], choices: { purpose: 2, difficulty: 2, dislike: 5 } });

/** 화면이 하는 일을 흉내 내 끝까지 답한다. answer가 undefined를 주면 호출 실패다. */
function run(answers: Answers, ai: AiSession, answer: (r: AiRequest) => AiReply | undefined, pick = 1): AiRequest[] {
  const sent: AiRequest[] = [];
  for (let i = 0; i < 20; i++) {
    const { path, request: next } = walk(answers, ai);
    if (next) {
      sent.push(next);
      ai.calls += 1;
      const r = answer(next);
      if (r) ai.replies[requestKey(next)] = r;
      else ai.failed = true;
      continue;
    }
    const open = path.find((q) => answers.choices[q.id] === undefined);
    if (!open) return sent;
    answers.choices[open.id] = pick;
  }
  throw new Error('끝나지 않는다');
}

describe('AI 질문이 있는 흐름', () => {
  it('확신도가 낮은 축부터 세 번 묻고 끝난다', () => {
    const answers = base();
    const ai = newAiSession();
    const sent = run(answers, ai, () => reply());
    expect(sent.map((r) => r.axis)).toEqual(['몰입', '전개', '탐색']);
    expect(sent.map((r) => r.answers.length)).toEqual([3, 4, 5]);
    expect(isComplete(answers, ai)).toBe(true);
    expect(profileOf(answers, ai).scores).toMatchObject({ 몰입: 40, 전개: 40, 탐색: 40 });
  });
  it('보내는 내용은 서버 검사를 통과한다', () => {
    const sent = run({ ...base(), note: ' 아주 재미있었다\n정말로 ' }, newAiSession(), () => reply());
    for (const r of sent) expect(parseAiRequest(JSON.parse(JSON.stringify(r)))).toEqual(r);
    expect(sent.map((r) => r.note)).toEqual(['아주 재미있었다\n정말로', undefined, undefined]);
  });
  it('직접 쓴 글의 해석은 확신도만큼 반영되고 다음에 물을 축을 바꾼다', () => {
    const answers = { ...base(), note: '글' };
    const ai = newAiSession();
    const sent = run(answers, ai, (r) => reply(r.note ? { interpretation: [{ axis: '전개', score: 90, confidence: 0.6 }] } : {}));
    expect(sent.map((r) => r.axis)).toEqual(['몰입', '탐색', '전개']);
    expect(profileOf(answers, ai).scores.전개).toBeCloseTo((90 * 0.6 + 40) / 1.6);
  });
  it.each([0, 1, 2])('%i번 성공한 뒤 실패하면 남은 질문은 준비된 질문이다', (good) => {
    const answers = base();
    const ai = newAiSession();
    let n = 0;
    const sent = run(answers, ai, () => (n++ < good ? reply() : undefined));
    expect(sent).toHaveLength(good + 1);
    expect(isComplete(answers, ai)).toBe(true);
    const prepared = Object.values(PREPARED_QUESTIONS).map((q) => q.id as string);
    expect(walk(answers, ai).path.filter((q) => prepared.includes(q.id))).toHaveLength(3 - good);
  });
  it('답을 바꾸지 않으면 다시 부르지 않고, 바꾸면 세 번까지만 부른다', () => {
    const answers = base();
    const ai = newAiSession();
    run(answers, ai, () => reply());
    expect(run(answers, ai, () => reply())).toEqual([]);
    answers.choices.purpose = 0;
    expect(run(answers, ai, () => reply())).toEqual([]);
    expect(ai.calls).toBe(MAX_AI_CALLS);
    expect(isComplete(answers, ai)).toBe(true);
  });
});

describe('AI가 준 답 검사', () => {
  const opts = (...scores: number[]) => scores.map((score, i) => ({ label: `답 ${'가나다라마'[i]}`, score }));
  it('올바른 답은 받는다', () => expect(parseAiReply(reply(), true)).toEqual(reply()));
  it('글이 없었으면 해석을 버린다', () => {
    const r = reply({ interpretation: [{ axis: '몰입', score: 30, confidence: 0.6 }] });
    expect(parseAiReply(r, true)!.interpretation).toHaveLength(1);
    expect(parseAiReply(r, false)!.interpretation).toEqual([]);
  });
  it.each<[string, unknown]>([
    ['객체 아님', []], ['빈 객체', {}], ['긴 질문', reply({ question: '가'.repeat(61) })], ['빈 질문', reply({ question: ' ' })],
    ['유형 이름', reply({ question: '당신은 경계 횡단자인가요?' })], ['책 제목', reply({ question: '『1984』를 좋아하나요?' })],
    ['점수', reply({ question: '80점쯤 되나요?' })], ['태그', reply({ question: '<b>무엇인가요?' })],
    ['선택지 3개', reply({ options: opts(10, 40, 80) })], ['선택지 5개', reply({ options: opts(10, 30, 50, 70, 90) })],
    ['긴 선택지', reply({ options: [{ label: '가'.repeat(26), score: 10 }, ...opts(40, 60, 85)] })],
    ['같은 선택지', reply({ options: opts(10, 40, 60, 85).map((o) => ({ ...o, label: '같다' })) })],
    ['거꾸로', reply({ options: opts(90, 60, 40, 10) })], ['치우침', reply({ options: opts(10, 20, 30, 40) })],
    ['범위 밖', reply({ options: opts(10, 40, 70, 110) })],
    ['문자 점수', { ...reply(), options: opts(10, 40, 60, 85).map((o) => ({ ...o, score: `${o.score}` })) }],
    ['모르는 축', { ...reply(), interpretation: [{ axis: '기분', score: 1, confidence: 1 }] }],
    ['확신도 초과', { ...reply(), interpretation: [{ axis: '몰입', score: 1, confidence: 2 }] }],
    ['같은 축 두 번', { ...reply(), interpretation: [1, 2].map(() => ({ axis: '몰입', score: 1, confidence: 1 })) }],
  ])('%s: 버린다', (_, v) => expect(parseAiReply(v, true)).toBeUndefined());
});

describe('서버', () => {
  const env: Env = { AI_ENABLED: 'true', GEMINI_MODEL: 'some-model', GEMINI_API_KEY: 'secret-test-key' };
  const SITE = 'https://site.test';
  const post = (body: unknown, headers: Record<string, string> = { Origin: SITE }) =>
    new Request(`${SITE}/api/question`, { method: 'POST', headers, body: typeof body === 'string' ? body : JSON.stringify(body) });
  const gemini = (text: string) => Response.json({ candidates: [{ content: { parts: [{ text: '생각', thought: true }, { text }] } }] });
  const upstream = (f: () => Promise<Response> | Response) => {
    const mock = vi.fn(async (_url: string, _init: RequestInit) => f());
    vi.stubGlobal('fetch', mock);
    return mock;
  };
  const call = async (f: () => Promise<Response> | Response) => {
    const logs = (['log', 'info', 'warn', 'error'] as const).map((m) => vi.spyOn(console, m).mockImplementation(() => {}));
    const mock = upstream(f);
    const response = await handleQuestion(post(request), env);
    for (const l of logs) expect(l).not.toHaveBeenCalled();
    expect(mock).toHaveBeenCalledTimes(1);
    const text = await response.text();
    expect(text).not.toContain('secret-test-key');
    return { status: response.status, body: JSON.parse(text) };
  };
  afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); vi.useRealTimers(); });

  it('세 값이 모두 있어야 켜진다', async () => {
    const on = async (e: Env) => (await handleStatus(e).json()).enabled;
    expect(await on(env)).toBe(true);
    for (const off of [{}, { ...env, AI_ENABLED: 'false' }, { ...env, AI_ENABLED: 'TRUE' }, { ...env, GEMINI_API_KEY: '' }, { ...env, GEMINI_MODEL: undefined }]) {
      expect(await on(off)).toBe(false);
      expect((await handleQuestion(post(request), off)).status).toBe(503);
    }
  });
  it('검사한 답을 돌려주고 키는 헤더로만 보낸다', async () => {
    const mock = upstream(() => gemini(JSON.stringify(reply())));
    const response = await handleQuestion(post(request), env);
    expect(await response.json()).toEqual(reply());
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    const [url, init] = mock.mock.calls[0]!;
    expect(url).toContain('/models/some-model:generateContent');
    expect(url + init.body).not.toContain('secret-test-key');
  });
  it('AI가 실패하면 한 번만 부르고 까닭만 알려 준다', async () => {
    expect(await call(() => new Response('{}', { status: 400 }))).toEqual({ status: 502, body: { error: 'status-400' } });
    expect(await call(() => new Response('{}', { status: 429 }))).toEqual({ status: 502, body: { error: 'status-429' } });
    expect(await call(() => gemini('{"question": '))).toEqual({ status: 502, body: { error: 'broken-json' } });
    expect(await call(() => new Response('<html>'))).toEqual({ status: 502, body: { error: 'broken-json' } });
    expect(await call(() => gemini(JSON.stringify(reply({ question: '' }))))).toEqual({ status: 502, body: { error: 'invalid-reply' } });
    expect(await call(() => Response.json({}))).toEqual({ status: 502, body: { error: 'empty' } });
    expect(await call(() => { throw new TypeError('x'); })).toEqual({ status: 502, body: { error: 'network' } });
    expect(await call(() => { throw new DOMException('x', 'TimeoutError'); })).toEqual({ status: 502, body: { error: 'timeout' } });
  });
  it('답이 없으면 6초 안에 포기한다', async () => {
    vi.stubGlobal('fetch', (_: string, init: RequestInit) => new Promise((_ok, no) => {
      init.signal!.addEventListener('abort', () => no(init.signal!.reason));
    }));
    const start = Date.now();
    const response = await handleQuestion(post(request), env);
    expect(await response.json()).toEqual({ error: 'timeout' });
    expect(Date.now() - start).toBeLessThan(6000);
  }, 10_000);
  it('다른 사이트, 긴 입력, 잘못된 입력은 AI를 부르기 전에 거절한다', async () => {
    const mock = upstream(() => gemini(JSON.stringify(reply())));
    const status = async (body: unknown, headers?: Record<string, string>) => (await handleQuestion(post(body, headers), env)).status;
    expect(await status(request, {})).toBe(403);
    expect(await status(request, { Origin: 'https://evil.test' })).toBe(403);
    expect(await status(request, { Origin: SITE, 'Sec-Fetch-Site': 'cross-site' })).toBe(403);
    expect(await status('가'.repeat(3000))).toBe(413);
    for (const bad of [
      'x', {}, { ...request, axis: '기분' }, { ...request, fields: ['요리'] }, { ...request, answers: [] },
      { ...request, note: '가'.repeat(201) }, { ...request, scores: { 목적: 1 } },
      { ...request, answers: [...request.answers, { question: 'q', answer: 'a' }], note: '두 번째 호출의 글' },
      { ...request, answers: request.answers.map((a) => ({ ...a, answer: '가'.repeat(26) })) },
    ]) expect(await status(bad), JSON.stringify(bad)).toBe(400);
    expect(mock).not.toHaveBeenCalled();
  });
});
