-- 001_init_schema.sql
-- Core schema for LAW_WEB (AI Contract Review + Multi-AI Admin + Law Knowledge Base)

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  name TEXT NOT NULL,
  role VARCHAR(20) NOT NULL DEFAULT 'user' CHECK (role IN ('admin', 'user')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  is_premium BOOLEAN NOT NULL DEFAULT FALSE,
  balance_xu NUMERIC(12, 2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ai_provider_configs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider VARCHAR(20) NOT NULL UNIQUE CHECK (provider IN ('gemini', 'claude', 'openai')),
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  is_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  model_basic TEXT NOT NULL,
  model_advanced TEXT NOT NULL,
  api_key_encrypted TEXT,
  temperature NUMERIC(3, 2) NOT NULL DEFAULT 0.2,
  max_tokens INTEGER NOT NULL DEFAULT 8192,
  extra_config JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS review_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  original_filename TEXT NOT NULL,
  original_file_path TEXT NOT NULL,
  pdf_file_path TEXT,
  extracted_text TEXT NOT NULL DEFAULT '',
  pages_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  expired_laws JSONB NOT NULL DEFAULT '[]'::jsonb,
  summary TEXT NOT NULL DEFAULT '',
  quality VARCHAR(20) NOT NULL DEFAULT 'basic' CHECK (quality IN ('basic', 'advanced')),
  focus_laws JSONB NOT NULL DEFAULT '[]'::jsonb,
  share_id UUID UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_review_sessions_user_id ON review_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_review_sessions_share_id ON review_sessions(share_id);

CREATE TABLE IF NOT EXISTS review_findings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES review_sessions(id) ON DELETE CASCADE,
  item_index INTEGER NOT NULL,
  tieu_de TEXT NOT NULL,
  muc_do VARCHAR(20) NOT NULL CHECK (muc_do IN ('An toàn', 'Cảnh báo', 'Nguy hiểm')),
  bo_phan TEXT NOT NULL DEFAULT '',
  noi_dung_phan_tich TEXT NOT NULL DEFAULT '',
  location JSONB NOT NULL DEFAULT '[]'::jsonb,
  de_xuat_sua JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (session_id, item_index)
);

CREATE INDEX IF NOT EXISTS idx_review_findings_session_id ON review_findings(session_id);

CREATE TABLE IF NOT EXISTS review_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES review_sessions(id) ON DELETE CASCADE,
  role VARCHAR(20) NOT NULL CHECK (role IN ('user', 'assistant')),
  content TEXT NOT NULL,
  rag_log JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_review_messages_session_id ON review_messages(session_id);

CREATE TABLE IF NOT EXISTS law_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ref TEXT NOT NULL UNIQUE,
  number TEXT NOT NULL,
  title TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT '',
  agency TEXT NOT NULL DEFAULT '',
  signer TEXT NOT NULL DEFAULT '',
  eff_status INTEGER NOT NULL DEFAULT 1, -- 1=active, 0=expired, 2=upcoming
  effective_from DATE,
  issued_on DATE,
  html_content TEXT NOT NULL DEFAULT '',
  consolidated_html TEXT NOT NULL DEFAULT '',
  has_lines BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_law_documents_number ON law_documents(number);
CREATE INDEX IF NOT EXISTS idx_law_documents_eff_status ON law_documents(eff_status);

CREATE TABLE IF NOT EXISTS law_units (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id UUID NOT NULL REFERENCES law_documents(id) ON DELETE CASCADE,
  unit_index INTEGER NOT NULL,
  article_no TEXT NOT NULL DEFAULT '',
  clause_no TEXT NOT NULL DEFAULT '',
  heading TEXT NOT NULL DEFAULT '',
  content_text TEXT NOT NULL,
  marks JSONB NOT NULL DEFAULT '[]'::jsonb,
  search_tsv TSVECTOR GENERATED ALWAYS AS (
    to_tsvector('simple', coalesce(heading, '') || ' ' || coalesce(content_text, ''))
  ) STORED,
  embedding_json JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_law_units_document_id ON law_units(document_id);
CREATE INDEX IF NOT EXISTS idx_law_units_search_tsv ON law_units USING GIN(search_tsv);

CREATE TABLE IF NOT EXISTS law_relations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_doc_id UUID NOT NULL REFERENCES law_documents(id) ON DELETE CASCADE,
  target_doc_id UUID NOT NULL REFERENCES law_documents(id) ON DELETE CASCADE,
  kind VARCHAR(20) NOT NULL CHECK (kind IN ('replaces', 'amends', 'guides')),
  whole BOOLEAN NOT NULL DEFAULT FALSE,
  places JSONB NOT NULL DEFAULT '[]'::jsonb,
  effective_from DATE
);

CREATE TABLE IF NOT EXISTS law_forms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id UUID NOT NULL REFERENCES law_documents(id) ON DELETE CASCADE,
  form_key TEXT NOT NULL,
  code TEXT NOT NULL DEFAULT '',
  title TEXT NOT NULL DEFAULT '',
  file_url TEXT NOT NULL DEFAULT ''
);
