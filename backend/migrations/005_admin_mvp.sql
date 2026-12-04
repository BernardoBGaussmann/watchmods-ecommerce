-- migrations/005_admin_mvp.sql
-- Painel admin MVP: admin, soft delete, histórico de status, estoque e auditoria

CREATE TABLE IF NOT EXISTS admin_users (
  user_id     uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role        text NOT NULL DEFAULT 'superadmin',
  active      boolean NOT NULL DEFAULT true,
  created_at  timestamptz NOT NULL DEFAULT now()
);

-- Rodar manualmente no Supabase com o UUID real:
-- INSERT INTO admin_users (user_id) VALUES ('<UUID_DO_SUPABASE_AUTH>') ON CONFLICT DO NOTHING;

ALTER TABLE watches ADD COLUMN IF NOT EXISTS active boolean NOT NULL DEFAULT true;
ALTER TABLE watches ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

ALTER TABLE orders ADD COLUMN IF NOT EXISTS pago_em timestamptz;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS cancelado_em timestamptz;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS devolvido_em timestamptz;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS nota_interna text;

CREATE TABLE IF NOT EXISTS order_status_history (
  id                 bigserial PRIMARY KEY,
  order_id           text NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  de_status          text NOT NULL,
  para_status        text NOT NULL,
  motivo             text,
  estoque_devolvido  boolean NOT NULL DEFAULT false,
  admin_user_id      uuid,
  created_at         timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_status_history_order ON order_status_history(order_id);

CREATE TABLE IF NOT EXISTS stock_movements (
  id            bigserial PRIMARY KEY,
  watch_id      text NOT NULL REFERENCES watches(id),
  delta         integer NOT NULL,
  motivo        text NOT NULL,
  admin_user_id uuid,
  created_at    timestamptz NOT NULL DEFAULT now()
);

-- Append-only: a API só insere; poda manual > 6 meses:
-- DELETE FROM admin_audit_log WHERE created_at < now() - interval '6 months';
CREATE TABLE IF NOT EXISTS admin_audit_log (
  id            bigserial PRIMARY KEY,
  admin_user_id uuid,
  action        text NOT NULL,
  entity_type   text NOT NULL,
  entity_id     text,
  before        jsonb,
  after         jsonb,
  ip            text,
  user_agent    text,
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_admin_audit_created ON admin_audit_log(created_at);

CREATE INDEX IF NOT EXISTS idx_orders_status ON orders (status);
CREATE INDEX IF NOT EXISTS idx_orders_criado_em ON orders (criado_em DESC);
