-- ─── Professores ──────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS users (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nome        VARCHAR(255) NOT NULL,
  email       VARCHAR(255) UNIQUE NOT NULL,
  senha       TEXT NOT NULL,
  created_at  BIGINT NOT NULL DEFAULT EXTRACT(EPOCH FROM NOW()) * 1000
);

-- ─── Provas ───────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS exams (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  professor_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  titulo       VARCHAR(255) NOT NULL,
  linguagem    VARCHAR(50) NOT NULL DEFAULT 'c',
  tempo        INTEGER DEFAULT NULL,
  pausada      BOOLEAN NOT NULL DEFAULT FALSE,
  created_at   BIGINT NOT NULL DEFAULT EXTRACT(EPOCH FROM NOW()) * 1000,
  updated_at   BIGINT DEFAULT NULL
);

-- ─── Questões ─────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS perguntas (
  id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_id   UUID NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
  numero    INTEGER NOT NULL,
  titulo    TEXT NOT NULL,
  descricao TEXT DEFAULT ''
);

-- ─── Tokens de acesso ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS tokens (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_id    UUID NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
  token      VARCHAR(20) UNIQUE NOT NULL,
  apelido    VARCHAR(255) DEFAULT '',
  ativo      BOOLEAN NOT NULL DEFAULT TRUE,
  created_at BIGINT NOT NULL DEFAULT EXTRACT(EPOCH FROM NOW()) * 1000
);

-- ─── Submissões ───────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS submissions (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_id     UUID NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
  session_id  VARCHAR(100) UNIQUE NOT NULL,
  nome        VARCHAR(255) NOT NULL,
  turma       VARCHAR(100) NOT NULL,
  forcado     BOOLEAN NOT NULL DEFAULT FALSE,
  entregue    BOOLEAN NOT NULL DEFAULT TRUE,
  enviado_em  BIGINT NOT NULL DEFAULT EXTRACT(EPOCH FROM NOW()) * 1000
);

-- ─── Respostas (uma por questão por submissão) ─────────────────
CREATE TABLE IF NOT EXISTS respostas (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id UUID NOT NULL REFERENCES submissions(id) ON DELETE CASCADE,
  pergunta_id   UUID NOT NULL REFERENCES perguntas(id) ON DELETE CASCADE,
  codigo        TEXT DEFAULT '',
  entradas      TEXT DEFAULT ''
);

-- ─── Comportamento ────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS behavior (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id     VARCHAR(100) UNIQUE NOT NULL,
  copy_attempt   INTEGER NOT NULL DEFAULT 0,
  paste_attempt  INTEGER NOT NULL DEFAULT 0,
  devtools_attempt INTEGER NOT NULL DEFAULT 0,
  tab_switch     INTEGER NOT NULL DEFAULT 0,
  right_click    INTEGER NOT NULL DEFAULT 0,
  focus_lost     INTEGER NOT NULL DEFAULT 0,
  idle           INTEGER NOT NULL DEFAULT 0,
  last_activity  BIGINT NOT NULL DEFAULT EXTRACT(EPOCH FROM NOW()) * 1000,
  created_at     BIGINT NOT NULL DEFAULT EXTRACT(EPOCH FROM NOW()) * 1000
);

-- ─── Índices pra performance ──────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_exams_professor ON exams(professor_id);
CREATE INDEX IF NOT EXISTS idx_perguntas_exam ON perguntas(exam_id);
CREATE INDEX IF NOT EXISTS idx_tokens_exam ON tokens(exam_id);
CREATE INDEX IF NOT EXISTS idx_tokens_token ON tokens(token);
CREATE INDEX IF NOT EXISTS idx_submissions_exam ON submissions(exam_id);
CREATE INDEX IF NOT EXISTS idx_submissions_session ON submissions(session_id);
CREATE INDEX IF NOT EXISTS idx_respostas_submission ON respostas(submission_id);
CREATE INDEX IF NOT EXISTS idx_behavior_session ON behavior(session_id);