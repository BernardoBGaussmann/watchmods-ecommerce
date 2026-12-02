-- migrations/002_auth.sql
-- Vincula pedidos ao usuário do Supabase Auth (auth.users)

ALTER TABLE orders ADD COLUMN IF NOT EXISTS user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_orders_user_id ON orders (user_id);
