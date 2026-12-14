-- 009_brands.sql
-- Marcas com logo (SVG como data URL) ligadas aos relógios

CREATE TABLE IF NOT EXISTS brands (
  id         text PRIMARY KEY,
  name       text NOT NULL,
  slug       text NOT NULL UNIQUE,
  logo_url   text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_brands_name_lower ON brands (lower(name));

ALTER TABLE watches ADD COLUMN IF NOT EXISTS brand_id text REFERENCES brands(id) ON DELETE RESTRICT;
ALTER TABLE watches ADD COLUMN IF NOT EXISTS model text;

UPDATE watches SET model = name WHERE model IS NULL;

CREATE INDEX IF NOT EXISTS idx_watches_brand_id ON watches(brand_id);
