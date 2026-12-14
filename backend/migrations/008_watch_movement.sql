-- 008_watch_movement.sql
-- Movimento do relógio (ex.: Automático, Quartzo)

ALTER TABLE watches ADD COLUMN IF NOT EXISTS movement text;
