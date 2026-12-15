-- 011_watch_specs_fields.sql
-- Novos campos do relógio para ficha técnica e identificação

ALTER TABLE watches
  ADD COLUMN IF NOT EXISTS internal_code text UNIQUE,
  ADD COLUMN IF NOT EXISTS reference text,
  ADD COLUMN IF NOT EXISTS size text,
  ADD COLUMN IF NOT EXISTS line text;

-- Índice para busca por código interno
CREATE INDEX IF NOT EXISTS idx_watches_internal_code ON watches (internal_code) WHERE internal_code IS NOT NULL;