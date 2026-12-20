-- 013_catalog_normalization.sql
-- F0 dos filtros do catálogo: movimento em enum fixo e tamanho da caixa em mm.
-- Idempotente. O texto original da ficha técnica (spec_items) não é alterado.

-- 1) Movimento: grafias legadas passam para as 4 opções do admin.
UPDATE watches SET movement = CASE
  WHEN movement IN ('Automático', 'Automático (GMT)') THEN 'Automático'
  WHEN movement IN ('Corda manual', 'Corda Manual') THEN 'Corda Manual'
  WHEN movement IN ('Meca-quartzo', 'Meca-Quartz') THEN 'Meca-Quartz'
  WHEN movement IN ('Quartzo', 'Quartzo (cronógrafo)', 'Solar (cronógrafo)') THEN 'Quartzo'
  WHEN btrim(coalesce(movement, '')) = '' THEN NULL
  ELSE movement
END
WHERE movement IS NOT NULL;

ALTER TABLE watches DROP CONSTRAINT IF EXISTS watches_movement_check;
ALTER TABLE watches ADD CONSTRAINT watches_movement_check
  CHECK (movement IS NULL OR movement IN ('Automático', 'Quartzo', 'Corda Manual', 'Meca-Quartz'));

-- 2) Tamanho da caixa em mm (numérico) para o filtro por faixa.
-- case_size continua guardando o texto exibido; este campo é derivado dele.
ALTER TABLE watches ADD COLUMN IF NOT EXISTS case_size_mm numeric(4,1);

UPDATE watches
SET case_size_mm = nullif(replace(substring(case_size from '(\d+([.,]\d+)?)'), ',', '.'), '')::numeric(4,1)
WHERE case_size_mm IS NULL
  AND case_size ~ '\d';
