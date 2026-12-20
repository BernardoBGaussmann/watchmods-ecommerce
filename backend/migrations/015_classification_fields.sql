-- 015_classification_fields.sql
-- F2: Estilo e Função em campos controlados + correção do backfill da 014.
-- Idempotente. O texto livre da ficha (spec_items) não é alterado.

-- 1) Auditoria da 014: separar " ou " sem diferenciar maiúsculas/minúsculas,
-- igual ao parser de shared/catalog.js (/i). Recalcula todos os multi-tamanho.
UPDATE watches w
SET case_size_mm_all = sub.medidas
FROM (
  SELECT w.id,
         array_agg(DISTINCT x.mm) FILTER (WHERE x.mm IS NOT NULL) AS medidas
  FROM watches w
  CROSS JOIN LATERAL regexp_split_to_table(w.case_size, '(?i)\s+ou\s+') AS t(parte)
  CROSS JOIN LATERAL (
    SELECT nullif(replace(substring(parte from '(\d+([.,]\d+)?)'), ',', '.'), '')::numeric(4,1) AS mm
  ) x
  WHERE w.case_size ~ '\d'
  GROUP BY w.id
) sub
WHERE w.id = sub.id
  AND w.case_size_mm_all IS DISTINCT FROM sub.medidas;

-- 2) Campos controlados: arrays de slugs estáveis (vocabulário em shared/catalog.js).
ALTER TABLE watches ADD COLUMN IF NOT EXISTS styles text[] NOT NULL DEFAULT '{}';
ALTER TABLE watches ADD COLUMN IF NOT EXISTS functions text[] NOT NULL DEFAULT '{}';

-- 3) Converte o Estilo que já existia na ficha (6 valores) para os slugs aprovados.
-- Só roda em relógios ainda sem estilo, para não sobrescrever revisão humana.
UPDATE watches w
SET styles = sub.slugs
FROM (
  SELECT s.watch_id,
         array_agg(DISTINCT CASE lower(btrim(s.value))
           WHEN 'esportivo' THEN 'esportivo'
           WHEN 'social' THEN 'social'
           WHEN 'mergulho' THEN 'mergulho'
           WHEN 'vintage' THEN 'vintage'
           WHEN 'campo' THEN 'campo'
           WHEN 'aviador' THEN 'aviador'
           WHEN 'casual' THEN 'casual'
           WHEN 'militar' THEN 'militar'
           WHEN 'racing' THEN 'racing'
         END) FILTER (WHERE lower(btrim(s.value)) IN
           ('esportivo','social','mergulho','vintage','campo','aviador','casual','militar','racing')) AS slugs
  FROM spec_items s
  WHERE s.block = 'GERAL' AND lower(btrim(s.label)) = 'estilo'
  GROUP BY s.watch_id
) sub
WHERE w.id = sub.watch_id
  AND w.styles = '{}'
  AND sub.slugs IS NOT NULL;

-- Função NÃO é migrada automaticamente: as sugestões passam por revisão humana
-- antes de gravar (backend/scripts/suggest-classifications.js).
