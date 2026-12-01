-- migrations/001_init.sql
-- Schema idempotente para WatchModsBR

CREATE TABLE IF NOT EXISTS watches (
  id           text PRIMARY KEY,
  name         text NOT NULL,
  description  text,
  price_cents  integer NOT NULL,
  image_url    text,
  case_size    text,
  stock        integer NOT NULL DEFAULT 0,
  featured     boolean NOT NULL DEFAULT false,
  created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS orders (
  id                       text PRIMARY KEY,
  status                   text NOT NULL DEFAULT 'confirmado',
  total_cents              integer NOT NULL,
  metodo                   text NOT NULL,
  parcelas                 integer NOT NULL,
  valor_parcela_cents      integer,
  valor_ultima_parcela_cents integer,
  total_com_juros_cents    integer NOT NULL,
  cliente_nome             text NOT NULL,
  cliente_email            text NOT NULL,
  cliente_whatsapp         text NOT NULL,
  endereco_cep             text NOT NULL,
  endereco_rua             text NOT NULL,
  endereco_numero          text NOT NULL,
  endereco_complemento     text,
  endereco_bairro          text NOT NULL,
  endereco_cidade          text NOT NULL,
  endereco_estado          text NOT NULL,
  criado_em                timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS order_items (
  id                   serial PRIMARY KEY,
  order_id             text NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  watch_id             text NOT NULL REFERENCES watches(id),
  quantity             integer NOT NULL,
  preco_unitario_cents integer NOT NULL,
  total_item_cents     integer NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_orders_cliente_email ON orders (lower(cliente_email));
CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON order_items (order_id);

-- Seed dos 6 relógios atuais (idempotente)
INSERT INTO watches (id, name, price_cents, image_url, case_size, stock, featured) VALUES
  ('1', 'Submariner Black',       1250000, 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjAwIiBoZWlnaHQ9IjIwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cmVjdCB3aWR0aD0iMTAwJSIgaGVpZ2h0PSIxMDAlIiBmaWxsPSIjZGRkIi8+PHRleHQgeD0iNTAlIiB5PSI1MCUiIGZvbnQtZmFtaWx5PSJBcmlhbCIgZm9udC1zaXplPSIxNCIgZmlsbD0iIzk5OSIgdGV4dC1hbmNob3I9Im1pZGRsZSIgZHk9Ii4zZW0iPlN1Ym1hcmluZXI8L3RleHQ+PC9zdmc+', '40mm', 5, true),
  ('2', 'GMT Master II Batman',   1480000, 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjAwIiBoZWlnaHQ9IjIwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cmVjdCB3aWR0aD0iMTAwJSIgaGVpZ2h0PSIxMDAlIiBmaWxsPSIjZGRkIi8+PHRleHQgeD0iNTAlIiB5PSI1MCUiIGZvbnQtZmFtaWx5PSJBcmlhbCIgZm9udC1zaXplPSIxNCIgZmlsbD0iIzk5OSIgdGV4dC1hbmNob3I9Im1pZGRsZSIgZHk9Ii4zZW0iPkdNVCBCYXRtYW48L3RleHQ+PC9zdmc+', '40mm', 3, true),
  ('3', 'Daytona White',          1890000, 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjAwIiBoZWlnaHQ9IjIwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cmVjdCB3aWR0aD0iMTAwJSIgaGVpZ2h0PSIxMDAlIiBmaWxsPSIjZGRkIi8+PHRleHQgeD0iNTAlIiB5PSI1MCUiIGZvbnQtZmFtaWx5PSJBcmlhbCIgZm9udC1zaXplPSIxNCIgZmlsbD0iIzk5OSIgdGV4dC1hbmNob3I9Im1pZGRsZSIgZHk9Ii4zZW0iPkRheXRvbmE8L3RleHQ+PC9zdmc+', '40mm', 2, true),
  ('4', 'Explorer II Polar',       980000,  'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjAwIiBoZWlnaHQ9IjIwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cmVjdCB3aWR0aD0iMTAwJSIgaGVpZ2h0PSIxMDAlIiBmaWxsPSIjZGRkIi8+PHRleHQgeD0iNTAlIiB5PSI1MCUiIGZvbnQtZmFtaWx5PSJBcmlhbCIgZm9udC1zaXplPSIxNCIgZmlsbD0iIzk5OSIgdGV4dC1hbmNob3I9Im1pZGRsZSIgZHk9Ii4zZW0iPkV4cGxvcmVyPC90ZXh0Pjwvc3ZnPg==', '42mm', 7, false),
  ('5', 'Datejust Jubilee',        1120000, 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjAwIiBoZWlnaHQ9IjIwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cmVjdCB3aWR0aD0iMTAwJSIgaGVpZ2h0PSIxMDAlIiBmaWxsPSIjZGRkIi8+PHRleHQgeD0iNTAlIiB5PSI1MCUiIGZvbnQtZmFtaWx5PSJBcmlhbCIgZm9udC1zaXplPSIxNCIgZmlsbD0iIzk5OSIgdGV4dC1hbmNob3I9Im1pZGRsZSIgZHk9Ii4zZW0iPkRhdGVqdXN0PC90ZXh0Pjwvc3ZnPg==', '36mm', 4, false),
  ('6', 'Sea-Dweller Deepsea',     1650000, 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjAwIiBoZWlnaHQ9IjIwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cmVjdCB3aWR0aD0iMTAwJSIgaGVpZ2h0PSIxMDAlIiBmaWxsPSIjZGRkIi8+PHRleHQgeD0iNTAlIiB5PSI1MCUiIGZvbnQtZmFtaWx5PSJBcmlhbCIgZm9udC1zaXplPSIxNCIgZmlsbD0iIzk5OSIgdGV4dC1hbmNob3I9Im1pZGRsZSIgZHk9Ii4zZW0iPlNlYS1Ed2VsbGVyPC90ZXh0Pjwvc3ZnPg==', '44mm', 1, false)
ON CONFLICT (id) DO NOTHING;