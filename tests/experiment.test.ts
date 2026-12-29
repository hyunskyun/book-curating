import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  AXES, FIELDS, authorsOf, binomialP, byAiQuestions, byField, distribution, loadBooks, pickExperiment, recommend, summarize,
  toCsv, withoutRead, type ExperimentResponse, type Field, type Scores,
} from '../src/core';
import { handleData, type DataEnv } from '../src/server/data';
import { handleExperimentStatus, handleStart, handleSubmit, type Database, type Statement } from '../src/server/experiment';

const books = loadBooks(readFileSync('data/books.csv', 'utf8'));
const scoresAt = (...v: number[]) => Object.fromEntries(AXES.map((a, i) => [a, v[i]])) as Scores;
const count = (fields: Field[]) => fields.slice().sort().join();

describe('책 6권 고르기', () => {
  it('여러 취향과 분야에서 규칙을 모두 지킨다', () => {
    const choices: Field[][] = [[], ...FIELDS.map((f) => [f]), ['소설', '역사'], ['예술', '과학·기술', '시·에세이']];
    for (const fields of choices) for (const base of [5, 35, 50, 80]) for (let n = 0; n < 12; n++) {
      const scores = scoresAt(base, 100 - base, 50, base, n * 8);
      const picks = pickExperiment(scores, fields, books, Math.random);
      const of = (kind: string) => picks.filter((p) => p.kind === kind).map((p) => p.book);
      const { matched, newField } = recommend(scores, fields, books);
      const random = of('random');
      expect(of('recommended').map((b) => b.id).sort()).toEqual(matched.map((b) => b.id).sort());
      expect(random).toHaveLength(3);
      expect(new Set(picks.map((p) => p.book.id)).size).toBe(6);
      expect(count(random.map((b) => b.field))).toBe(count(matched.map((b) => b.field)));
      expect(random.some((b) => b.isLifeBook || b === newField)).toBe(false);
      const authors = picks.flatMap((p) => authorsOf(p.book));
      const perBook = picks.reduce((sum, p) => sum + new Set(authorsOf(p.book)).size, 0);
      expect(new Set(authors).size).toBe(perBook);
    }
  });
  it('순서와 무작위 책이 한쪽으로 쏠리지 않는다', () => {
    const places = [0, 0, 0, 0, 0, 0];
    const seen = new Set<string>();
    for (let n = 0; n < 3000; n++) {
      pickExperiment(scoresAt(50, 50, 50, 50, 50), ['소설'], books, Math.random).forEach((p, i) => {
        if (p.kind === 'random') { places[i]! += 1; seen.add(p.book.id); }
      });
    }
    for (const n of places) expect(Math.abs(n - 1500)).toBeLessThan(200);
    expect(seen.size).toBeGreaterThan(30);
  });
});

/** 저장 형식을 실제 SQLite로 확인한다 */
function openDb() {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(readFileSync('db/schema.sql', 'utf8'));
  const state = { failWrites: false };
  type Local = Statement & { run(): void };
  const prepare = (sql: string, values: (string | number)[] = []): Local => ({
    bind: (...v) => prepare(sql, v),
    first: async <T>() => (sqlite.prepare(sql).get(...values) as T | undefined) ?? null,
    all: async <T>() => ({ results: sqlite.prepare(sql).all(...values) as T[] }),
    run: () => { sqlite.prepare(sql).run(...values); },
  });
  const db: Database = {
    prepare,
    async batch(statements) {
      if (state.failWrites) throw new Error('D1 오류');
      sqlite.exec('BEGIN');
      try {
        for (const s of statements) (s as Local).run();
        sqlite.exec('COMMIT');
      } catch (error) {
        sqlite.exec('ROLLBACK');
        throw error;
      }
    },
  };
  const rows = (table: string) => sqlite.prepare(`SELECT * FROM ${table}`).all() as Record<string, unknown>[];
  return { db, state, rows, sqlite };
}

const SITE = 'https://site.test';
const post = (body: unknown, origin = SITE) =>
  new Request(`${SITE}/api`, { method: 'POST', headers: { Origin: origin }, body: JSON.stringify(body) });
const START = { scores: scoresAt(70, 20.5, 60, 40, 80), fields: ['소설', '역사'], aiQuestions: 2 };
const PASSWORD = 'a-long-test-password';

describe('실험 서버', () => {
  let store: ReturnType<typeof openDb>;
  let env: DataEnv;
  beforeEach(() => {
    store = openDb();
    env = { DB: store.db, DATA_PASSWORD: PASSWORD };
  });
  const start = async (body: unknown = START) => {
    const response = await handleStart(post(body), env, books);
    return { status: response.status, text: await response.text() };
  };
  const ratings = (...scores: number[]) => scores.map((score, i) => ({ score, read: i === 0 }));
  const submit = async (token: unknown, r: unknown = ratings(5, 4, 3, 2, 1, 5)) => {
    const response = await handleSubmit(post({ token, ratings: r }), env);
    return { status: response.status, body: await response.json() };
  };
  const data = async (password: unknown, e = env) => {
    const response = await handleData(post({ password }), e, books);
    return { status: response.status, text: await response.text(), cache: response.headers.get('Cache-Control') };
  };

  it('평가 전 응답에는 정답을 짐작하게 하는 것이 없다', async () => {
    const { status, text } = await start();
    expect(status).toBe(200);
    const body = JSON.parse(text);
    expect(Object.keys(body).sort()).toEqual(['books', 'token']);
    for (const book of body.books) expect(Object.keys(book).sort()).toEqual(['author', 'caution', 'field', 'intro', 'title']);
    const [iv, sealed] = body.token.split('.');
    expect(text + atob(iv) + atob(sealed)).not.toMatch(/recommended|random|추천|무작위|kind/);
    // 저장하기 전에는 응답도 남지 않는다
    expect(store.rows('responses')).toEqual([]);
  });
  it('확인표의 길이로도 순서를 알 수 없다', async () => {
    const lengths = new Set<number>();
    for (let n = 0; n < 30; n++) {
      const body = JSON.parse((await start()).text);
      lengths.add(body.token.length);
    }
    expect(lengths.size).toBe(1);
  });
  it('저장하고 나서 정답과 평균을 준다', async () => {
    const { token, books: shown } = JSON.parse((await start()).text);
    const { status, body } = await submit(token);
    expect(status).toBe(200);
    expect(body.kinds.filter((k: string) => k === 'random')).toHaveLength(3);
    expect(body.scores).toEqual([5, 4, 3, 2, 1, 5]);
    expect(body.recommended + body.random).toBeCloseTo(20 / 3);
    const [response] = store.rows('responses');
    expect(Object.keys(response!)).toEqual(['id', 'created_at', 'purpose', 'immersion', 'difficulty', 'pace', 'exploration', 'ai_questions']);
    expect(response).toMatchObject({ purpose: 70, immersion: 20.5, difficulty: 60, pace: 40, exploration: 80, ai_questions: 2 });
    const saved = store.rows('ratings');
    expect(saved.map((r) => books.find((b) => b.id === r.book_id)!.title)).toEqual(shown.map((b: { title: string }) => b.title));
    expect(saved.map((r) => r.kind)).toEqual(body.kinds);
    expect(saved.map((r) => r.already_read)).toEqual([1, 0, 0, 0, 0, 0]);
  });
  it('같은 확인표로 다시 보내도 한 번만 저장하고 처음 점수를 준다', async () => {
    const { token } = JSON.parse((await start()).text);
    const [a, b] = await Promise.all([submit(token), submit(token)]);
    const again = await submit(token, ratings(1, 1, 1, 1, 1, 1));
    expect([a, b, again].map((r) => r.status)).toEqual([200, 200, 200]);
    expect(again.body).toEqual(a.body);
    expect(store.rows('responses')).toHaveLength(1);
    expect(store.rows('ratings')).toHaveLength(6);
  });
  it('저장에 실패하면 정답을 주지 않고, 다시 보내면 저장한다', async () => {
    const { token } = JSON.parse((await start()).text);
    store.state.failWrites = true;
    const failed = await submit(token);
    expect(failed).toEqual({ status: 500, body: { error: 'not-saved' } });
    expect(store.rows('ratings')).toEqual([]);
    store.state.failWrites = false;
    expect((await submit(token)).status).toBe(200);
  });
  it('고친 확인표와 하루 지난 확인표는 거절한다', async () => {
    const { token } = JSON.parse((await start()).text);
    expect((await submit(`${token.slice(0, -6)}AAAAA=`)).status).toBe(410);
    expect((await submit('abc')).status).toBe(410);
    vi.useFakeTimers({ now: Date.now() + 25 * 60 * 60 * 1000, toFake: ['Date'] });
    expect((await submit(token)).status).toBe(410);
    vi.useRealTimers();
    expect(store.rows('responses')).toEqual([]);
  });
  it('잘못된 입력과 다른 사이트의 요청은 거절한다', async () => {
    for (const bad of [null, {}, { ...START, aiQuestions: 4 }, { ...START, fields: ['없는 분야'] }, { ...START, fields: ['소설', '소설'] },
      { ...START, scores: { ...START.scores, 목적: 101 } }, { ...START, scores: { 목적: 1 } }]) expect((await start(bad)).status).toBe(400);
    const { token } = JSON.parse((await start()).text);
    for (const bad of [[], ratings(1, 2, 3, 4, 5), ratings(0, 1, 1, 1, 1, 1), ratings(6, 1, 1, 1, 1, 1), ratings(1.5, 1, 1, 1, 1, 1)]) {
      expect((await submit(token, bad)).status).toBe(400);
    }
    expect((await handleStart(post(START, 'https://evil.test'), env, books)).status).toBe(403);
    expect((await handleSubmit(post({}, 'https://evil.test'), env)).status).toBe(403);
    expect((await handleData(post({ password: PASSWORD }, 'https://evil.test'), env, books)).status).toBe(403);
  });
  it('저장소가 없으면 실험을 열지 않는다', async () => {
    expect(await handleExperimentStatus({}).json()).toEqual({ open: false });
    expect((await handleStart(post(START), {}, books)).status).toBe(503);
    expect((await handleSubmit(post({}), {})).status).toBe(503);
  });
  it('데이터는 비밀번호가 맞을 때만 준다', async () => {
    const { token } = JSON.parse((await start()).text);
    await submit(token);
    for (const wrong of ['', 'wrong', undefined, `${PASSWORD} `]) {
      const refused = await data(wrong);
      expect(refused).toMatchObject({ status: 401, text: '{"error":"wrong-password"}' });
    }
    // 설정하지 않았거나 짧은 비밀번호로는 열리지 않는다
    for (const weak of [undefined, '', 'short']) expect((await data(weak, { ...env, DATA_PASSWORD: weak })).status).toBe(503);
    const opened = await data(PASSWORD);
    expect(opened).toMatchObject({ status: 200, cache: 'no-store' });
    const { responses } = JSON.parse(opened.text);
    expect(responses).toHaveLength(1);
    expect(responses[0]).toMatchObject({ scores: START.scores, aiQuestions: 2 });
    expect(responses[0].books.map((b: { score: number }) => b.score)).toEqual([5, 4, 3, 2, 1, 5]);
  });
});

/** 앞의 3권이 추천, 뒤의 3권이 무작위 */
const person = (scores: number[], read: number[] = [], aiQuestions = 0): ExperimentResponse => ({
  id: 'x', createdAt: '2026-12-29T00:00:00.000Z', scores: scoresAt(1, 2, 3, 4, 5), aiQuestions,
  books: scores.map((score, i) => ({
    position: i + 1, bookId: `b${i}`, title: '제목, "따옴표"', field: i % 3 ? '소설' : '역사',
    kind: i < 3 ? 'recommended' : 'random', score, read: read.includes(i),
  })),
});

describe('결과 계산', () => {
  it('이항분포 확률이 손으로 구한 값과 같다', () => {
    expect(binomialP(0, 0)).toBeUndefined();
    expect(binomialP(5, 0)).toBeCloseTo(2 / 32);
    expect(binomialP(8, 2)).toBeCloseTo((2 * (1 + 10 + 45)) / 1024);
    expect(binomialP(2, 8)).toBeCloseTo(binomialP(8, 2)!);
    expect(binomialP(3, 3)).toBe(1);
    expect(binomialP(1100, 900)).toBeGreaterThan(0);
    expect(binomialP(1100, 900)).toBeLessThan(0.0001);
  });
  const people = [person([5, 5, 5, 1, 1, 1], [0, 1, 2], 3), person([4, 3, 2, 3, 3, 3], [], 3), person([1, 2, 3, 3, 3, 3], [0]), person([5, 4, 4, 2, 2, 1])];
  it('이긴 사람, 진 사람, 동점과 평균', () => {
    const s = summarize(people);
    expect(s).toMatchObject({ people: 4, wins: 2, losses: 1, ties: 1 });
    expect(s.recommended).toBeCloseTo((5 + 3 + 2 + 13 / 3) / 4);
    expect(s.difference).toBeCloseTo((4 + 0 - 1 + 8 / 3) / 4);
    expect(s.p).toBe(1);
    expect(summarize([])).toMatchObject({ people: 0, difference: undefined, p: undefined });
  });
  it('읽은 책을 빼면 비교할 책이 없는 사람은 빠진다', () => {
    const s = summarize(withoutRead(people));
    expect(s).toMatchObject({ people: 3, wins: 1, losses: 1, ties: 1 });
    expect(people[0]!.books).toHaveLength(6);
  });
  it('분포, 분야, AI 질문 수로 나누어도 빠진 것이 없다', () => {
    expect(distribution(people, 'recommended')).toEqual([1, 2, 2, 3, 4]);
    expect(distribution(people, 'random').reduce((a, b) => a + b)).toBe(12);
    expect(byField(people).map((r) => [r.field, r.recommended.length, r.random.length])).toEqual([['소설', 8, 8], ['역사', 4, 4]]);
    expect(byAiQuestions(people).map((g) => g.summary.people)).toEqual([2, 0, 0, 2]);
  });
  it('CSV는 책 한 권이 한 줄이다', () => {
    const lines = toCsv(people).trimEnd().split('\r\n');
    expect(lines).toHaveLength(1 + 24);
    expect(lines[0]).toMatch(/^\uFEFF응답id,시각/);
    expect(lines[1]).toBe('x,2026-12-29T00:00:00.000Z,1,2,3,4,5,3,1,b0,"제목, ""따옴표""",역사,추천,5,1');
  });
});
