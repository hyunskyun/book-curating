import type { Book, ExperimentResponse, Kind } from '../core';
import type { ExperimentEnv } from './experiment';
import { isRecord, json, readJson } from './http';

export interface DataEnv extends ExperimentEnv { DATA_PASSWORD?: string }

/** 짧은 비밀번호는 맞혀 볼 수 있어 설정하지 않은 것으로 본다 */
export const MIN_PASSWORD = 12;
const WRONG_DELAY_MS = 700;
const MAX_BYTES = 1000;

interface Row {
  id: string; created_at: string; purpose: number; immersion: number; difficulty: number; pace: number;
  exploration: number; ai_questions: number; position: number; book_id: string; kind: Kind; score: number; already_read: number;
}

/** 걸린 시간으로 비밀번호를 짐작하지 못하게 해시끼리 끝까지 비교한다 */
async function isSame(a: string, b: string): Promise<boolean> {
  const [x, y] = await Promise.all([a, b].map(async (text) =>
    new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))));
  return x!.reduce((diff, byte, i) => diff | (byte ^ y![i]!), 0) === 0;
}

/** 비밀번호가 맞을 때만 모든 응답을 준다 */
export async function handleData(request: Request, env: DataEnv, books: readonly Book[]): Promise<Response> {
  const body = await readJson(request, MAX_BYTES);
  if (body instanceof Response) return body;
  if (!env.DB || !env.DATA_PASSWORD || env.DATA_PASSWORD.length < MIN_PASSWORD) return json({ error: 'not-ready' }, 503);
  const password = isRecord(body.value) && typeof body.value.password === 'string' ? body.value.password : '';
  if (!await isSame(password, env.DATA_PASSWORD)) {
    await new Promise((done) => setTimeout(done, WRONG_DELAY_MS));
    return json({ error: 'wrong-password' }, 401);
  }
  try {
    const { results } = await env.DB.prepare(`SELECT r.*, b.position, b.book_id, b.kind, b.score, b.already_read
      FROM responses r JOIN ratings b ON b.response_id = r.id ORDER BY r.created_at, r.id, b.position`).all<Row>();
    const known = new Map(books.map((b) => [b.id, b]));
    const responses = new Map<string, ExperimentResponse>();
    for (const row of results) {
      let response = responses.get(row.id);
      if (!response) {
        response = {
          id: row.id,
          createdAt: row.created_at,
          scores: { 목적: row.purpose, 몰입: row.immersion, 난도: row.difficulty, 전개: row.pace, 탐색: row.exploration },
          aiQuestions: row.ai_questions,
          books: [],
        };
        responses.set(row.id, response);
      }
      const book = known.get(row.book_id);
      // 나중에 목록에서 뺀 책도 점수는 남긴다
      response.books.push({
        position: row.position, bookId: row.book_id, title: book?.title ?? '(목록에서 뺀 책)', field: book?.field,
        kind: row.kind, score: row.score, read: row.already_read === 1,
      });
    }
    return json({ responses: [...responses.values()] });
  } catch {
    return json({ error: 'server' }, 500);
  }
}
