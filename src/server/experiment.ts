import {
  AXES, EXPERIMENT_SIZE, FIELDS, FIELD_QUESTION, mean, pickExperiment, type Book, type Field, type Kind, type Scores,
} from '../core';
import { isRecord, json, readJson } from './http';

/** Cloudflare D1에서 쓰는 부분만 적는다 */
export interface Statement {
  bind(...values: (string | number)[]): Statement;
  first<T>(): Promise<T | null>;
  all<T>(): Promise<{ results: T[] }>;
}
export interface Database {
  prepare(sql: string): Statement;
  /** 하나라도 실패하면 모두 취소된다 */
  batch(statements: Statement[]): Promise<unknown>;
}
export interface ExperimentEnv { DB?: Database }

/** 정답이 든 확인표. 암호화해서 보내므로 저장하기 전에는 화면에서 읽을 수 없다. */
interface Trial {
  id: string;
  issuedAt: number;
  scores: Scores;
  aiQuestions: number;
  picks: { id: string; kind: Kind }[];
}
const MAX_BYTES = 6000;
const TRIAL_MS = 24 * 60 * 60 * 1000;

const toBase64 = (bytes: Uint8Array): string => btoa(String.fromCharCode(...bytes));
const fromBase64 = (text: string) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));

async function sealKey(db: Database): Promise<CryptoKey> {
  const read = () => db.prepare("SELECT value FROM settings WHERE name = 'seal'").first<{ value: string }>();
  let row = await read();
  if (!row) {
    const fresh = toBase64(crypto.getRandomValues(new Uint8Array(32)));
    await db.batch([db.prepare("INSERT OR IGNORE INTO settings (name, value) VALUES ('seal', ?)").bind(fresh)]);
    row = await read();
  }
  return crypto.subtle.importKey('raw', fromBase64(row!.value), 'AES-GCM', false, ['encrypt', 'decrypt']);
}

async function seal(trial: Trial, key: CryptoKey): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(trial)));
  return `${toBase64(iv)}.${toBase64(new Uint8Array(data))}`;
}

/** 서버가 만든 것이 아니거나 하루가 지났으면 undefined */
async function unseal(token: string, key: CryptoKey): Promise<Trial | undefined> {
  try {
    const [iv, data] = token.split('.').map(fromBase64);
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: iv! }, key, data!);
    const trial = JSON.parse(new TextDecoder().decode(plain)) as Trial;
    return Date.now() - trial.issuedAt <= TRIAL_MS ? trial : undefined;
  } catch {
    return undefined;
  }
}

function parseStart(v: unknown): { scores: Scores; fields: Field[]; aiQuestions: number } | undefined {
  if (!isRecord(v) || !isRecord(v.scores) || !Array.isArray(v.fields)) return undefined;
  const { scores, fields, aiQuestions } = v;
  const okScores = Object.keys(scores).length === AXES.length
    && AXES.every((a) => typeof scores[a] === 'number' && scores[a] >= 0 && scores[a] <= 100);
  const okFields = fields.length <= FIELD_QUESTION.max && new Set(fields).size === fields.length
    && fields.every((f) => FIELDS.includes(f));
  const okAi = Number.isInteger(aiQuestions) && (aiQuestions as number) >= 0 && (aiQuestions as number) <= 3;
  return okScores && okFields && okAi
    ? { scores: scores as Scores, fields: fields as Field[], aiQuestions: aiQuestions as number } : undefined;
}

interface Rating { score: number; read: boolean }
function parseSubmit(v: unknown): { token: string; ratings: Rating[] } | undefined {
  if (!isRecord(v) || typeof v.token !== 'string' || !Array.isArray(v.ratings) || v.ratings.length !== EXPERIMENT_SIZE) return undefined;
  const ok = v.ratings.every((r) => isRecord(r) && Number.isInteger(r.score) && (r.score as number) >= 1
    && (r.score as number) <= 5 && typeof r.read === 'boolean');
  return ok ? { token: v.token, ratings: v.ratings as Rating[] } : undefined;
}

const secureRandom = (): number => crypto.getRandomValues(new Uint32Array(1))[0]! / 2 ** 32;

export const handleExperimentStatus = (env: ExperimentEnv): Response => json({ open: env.DB !== undefined });

/** 6권을 고른다. 어느 책이 추천인지는 응답에 넣지 않는다. */
export async function handleStart(request: Request, env: ExperimentEnv, books: readonly Book[]): Promise<Response> {
  const body = await readJson(request, MAX_BYTES);
  if (body instanceof Response) return body;
  if (!env.DB) return json({ error: 'closed' }, 503);
  const start = parseStart(body.value);
  if (!start) return json({ error: 'bad-request' }, 400);
  try {
    const picks = pickExperiment(start.scores, start.fields, books, secureRandom);
    const token = await seal({
      id: crypto.randomUUID(),
      issuedAt: Date.now(),
      scores: start.scores,
      aiQuestions: start.aiQuestions,
      picks: picks.map(({ book, kind }) => ({ id: book.id, kind })),
    }, await sealKey(env.DB));
    return json({
      token,
      books: picks.map(({ book: { title, author, field, intro, caution } }) => ({ title, author, field, intro, caution })),
    });
  } catch {
    return json({ error: 'server' }, 500);
  }
}

interface SavedRating { kind: Kind; score: number }

/** 저장에 성공한 뒤에만 정답을 준다. 같은 확인표를 다시 보내면 처음 저장한 결과를 준다. */
export async function handleSubmit(request: Request, env: ExperimentEnv): Promise<Response> {
  const body = await readJson(request, MAX_BYTES);
  if (body instanceof Response) return body;
  const { DB: db } = env;
  if (!db) return json({ error: 'closed' }, 503);
  const submit = parseSubmit(body.value);
  if (!submit) return json({ error: 'bad-request' }, 400);
  try {
    const trial = await unseal(submit.token, await sealKey(db));
    if (!trial) return json({ error: 'expired' }, 410);
    const saved = async () => (await db
      .prepare('SELECT kind, score FROM ratings WHERE response_id = ? ORDER BY position').bind(trial.id).all<SavedRating>()).results;
    let rows = await saved();
    if (rows.length === 0) {
      try {
        await db.batch([
          db.prepare(`INSERT INTO responses (id, created_at, purpose, immersion, difficulty, pace, exploration, ai_questions)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
            .bind(trial.id, new Date().toISOString(), ...AXES.map((a) => trial.scores[a]), trial.aiQuestions),
          ...trial.picks.map((p, i) => db
            .prepare('INSERT INTO ratings (response_id, position, book_id, kind, score, already_read) VALUES (?, ?, ?, ?, ?, ?)')
            .bind(trial.id, i + 1, p.id, p.kind, submit.ratings[i]!.score, submit.ratings[i]!.read ? 1 : 0)),
        ]);
      } catch { /* 동시에 두 번 눌렀으면 이미 저장되어 있다. 아래에서 다시 확인한다. */ }
      rows = await saved();
    }
    if (rows.length !== EXPERIMENT_SIZE) return json({ error: 'not-saved' }, 500);
    const average = (kind: Kind) => mean(rows.filter((r) => r.kind === kind).map((r) => r.score));
    return json({
      kinds: rows.map((r) => r.kind),
      scores: rows.map((r) => r.score),
      recommended: average('recommended'),
      random: average('random'),
    });
  } catch {
    return json({ error: 'server' }, 500);
  }
}
