-- 016_brand_description.sql
-- Texto de apresentação da marca (página /marcas e /marca/:slug)

ALTER TABLE brands ADD COLUMN IF NOT EXISTS description text;
