-- 012_spec_items.sql
-- Itens da ficha técnica: linhas por bloco ligadas ao relógio

CREATE TABLE IF NOT EXISTS spec_items (
  id         bigserial PRIMARY KEY,
  watch_id   text NOT NULL REFERENCES watches(id) ON DELETE CASCADE,
  block      text NOT NULL,
  label      text NOT NULL,
  value      text NOT NULL,
  position   integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_spec_items_watch_position ON spec_items (watch_id, position);
CREATE INDEX IF NOT EXISTS idx_spec_items_watch_id ON spec_items (watch_id);

-- Blocos válidos (apenas para documentação; validação real no backend)
-- GERAL, CAIXA, PROCEDENCIA, MOVIMENTO, MOSTRADOR_E_PULSEIRA