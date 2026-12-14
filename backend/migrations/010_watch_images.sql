-- 010_watch_images.sql
-- Fotos múltiplas do relógio: lista ordenada ligada ao relógio, primeira é a capa
-- (em produção a tabela já existia criada manualmente com a coluna "ordem"; IF NOT EXISTS preserva as linhas)

CREATE TABLE IF NOT EXISTS watch_images (
  id         bigserial PRIMARY KEY,
  watch_id   text NOT NULL REFERENCES watches(id) ON DELETE CASCADE,
  url        text NOT NULL,
  ordem      integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_watch_images_watch_ordem ON watch_images (watch_id, ordem);

INSERT INTO watch_images (watch_id, url, ordem)
SELECT id, image_url, 0 FROM watches
WHERE image_url IS NOT NULL AND trim(image_url) <> ''
ON CONFLICT (watch_id, ordem) DO NOTHING;
