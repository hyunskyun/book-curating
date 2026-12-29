-- 추천 검증 실험. 이름, IP, 직접 쓴 글은 담지 않는다.
CREATE TABLE IF NOT EXISTS responses (
  id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL,
  purpose REAL NOT NULL,
  immersion REAL NOT NULL,
  difficulty REAL NOT NULL,
  pace REAL NOT NULL,
  exploration REAL NOT NULL,
  -- 맞춤 질문 3개 가운데 AI가 만든 질문 수
  ai_questions INTEGER NOT NULL CHECK (ai_questions BETWEEN 0 AND 3)
);
CREATE TABLE IF NOT EXISTS ratings (
  response_id TEXT NOT NULL REFERENCES responses (id),
  position INTEGER NOT NULL CHECK (position BETWEEN 1 AND 6),
  book_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('recommended', 'random')),
  score INTEGER NOT NULL CHECK (score BETWEEN 1 AND 5),
  already_read INTEGER NOT NULL CHECK (already_read IN (0, 1)),
  PRIMARY KEY (response_id, position)
);
-- 평가 전에 정답을 암호화하는 열쇠. 서버가 처음 쓸 때 만든다.
CREATE TABLE IF NOT EXISTS settings (name TEXT PRIMARY KEY, value TEXT NOT NULL);
