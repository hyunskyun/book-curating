import type { Book, ExperimentResponse, Kind } from '../core';
import type { ExperimentEnv } from './experiment';
import { json } from './http';

interface Row {
  response_id: string; purpose: number; immersion: number; difficulty: number; pace: number;
  exploration: number; ai_questions: number; position: number; book_id: string; kind: Kind; score: number; already_read: number;
}

/**
 * 모든 응답을 누구에게나 준다. 임의 ID와 시각은 넣지 않는다.
 * 참여한 순서도 드러나지 않게 임의 ID 순서로 늘어놓는다.
 */
export async function handleData(env: ExperimentEnv, books: readonly Book[]): Promise<Response> {
  if (!env.DB) return json({ error: 'not-ready' }, 503);
  try {
    const { results } = await env.DB.prepare(`SELECT b.response_id, r.purpose, r.immersion, r.difficulty, r.pace, r.exploration,
      r.ai_questions, b.position, b.book_id, b.kind, b.score, b.already_read
      FROM responses r JOIN ratings b ON b.response_id = r.id ORDER BY b.response_id, b.position`).all<Row>();
    const known = new Map(books.map((b) => [b.id, b]));
    const responses = new Map<string, ExperimentResponse>();
    for (const row of results) {
      let response = responses.get(row.response_id);
      if (!response) {
        response = {
          scores: { 목적: row.purpose, 몰입: row.immersion, 난도: row.difficulty, 전개: row.pace, 탐색: row.exploration },
          aiQuestions: row.ai_questions,
          books: [],
        };
        responses.set(row.response_id, response);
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
