-- 006_add_shipping_timeline.sql
-- Envio/entrega para timeline do pedido (previsão + observação)

ALTER TABLE orders ADD COLUMN IF NOT EXISTS enviado_em timestamptz;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS entregue_em timestamptz;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS previsao_entrega text;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS observacao_envio text;

ALTER TABLE orders DROP CONSTRAINT IF EXISTS orders_status_check;
ALTER TABLE orders ADD CONSTRAINT orders_status_check
  CHECK (status IN ('aguardando_pagamento', 'pago', 'confirmado', 'cancelado', 'devolvido', 'enviado', 'entregue'));
