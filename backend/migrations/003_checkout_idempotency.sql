-- migrations/003_checkout_idempotency.sql
-- Idempotência de checkout e status inicial dos pedidos

ALTER TABLE orders ADD COLUMN IF NOT EXISTS idempotency_key text;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS payload_hash text;
CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_idempotency_key
  ON orders (idempotency_key) WHERE idempotency_key IS NOT NULL;
ALTER TABLE orders ALTER COLUMN status SET DEFAULT 'aguardando_pagamento';
