-- migrations/004_order_privacy.sql
-- Identificador público e token de acesso ao pedido (hash, nunca o token em claro)

ALTER TABLE orders ADD COLUMN IF NOT EXISTS public_id uuid DEFAULT gen_random_uuid();
ALTER TABLE orders ADD COLUMN IF NOT EXISTS access_token_hash text;
UPDATE orders SET public_id = gen_random_uuid() WHERE public_id IS NULL;
ALTER TABLE orders ALTER COLUMN public_id SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_public_id ON orders (public_id);
