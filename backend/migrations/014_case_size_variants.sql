-- 014_case_size_variants.sql
-- Multi-tamanho: guarda todos os tamanhos alternativos em mm.
-- case_size_mm continua sendo o primeiro valor (exibição e ordenação).
-- Em "32 mm x 50 mm" (largura x altura) só entra o primeiro número.

ALTER TABLE watches ADD COLUMN IF NOT EXISTS case_size_mm_all numeric[];

UPDATE watches w
SET case_size_mm_all = sub.medidas
FROM (
  SELECT w.id,
         array_agg(DISTINCT x.mm) FILTER (WHERE x.mm IS NOT NULL) AS medidas
  FROM watches w
  CROSS JOIN LATERAL regexp_split_to_table(w.case_size, '\s+ou\s+') AS t(parte)
  CROSS JOIN LATERAL (
    SELECT nullif(replace(substring(parte from '(\d+([.,]\d+)?)'), ',', '.'), '')::numeric(4,1) AS mm
  ) x
  WHERE w.case_size ~ '\d'
  GROUP BY w.id
) sub
WHERE w.id = sub.id
  AND (w.case_size_mm_all IS NULL OR w.case_size_mm_all IS DISTINCT FROM sub.medidas);
