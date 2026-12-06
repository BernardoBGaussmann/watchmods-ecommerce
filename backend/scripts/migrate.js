// scripts/migrate.js
// Aplica migrations pendentes em ordem, registrando em schema_migrations.

import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const dir = join(dirname(fileURLToPath(import.meta.url)), '../migrations');

/** Arquivos ainda não registrados, preservando a ordem recebida. */
export const pending = (files, applied) => files.filter((f) => !applied.has(f));

async function run() {
  const url = process.env.SUPABASE_DB_URL;
  if (!url) throw new Error('SUPABASE_DB_URL ausente');

  const files = readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
  const client = new pg.Client({ connectionString: url, ssl: { rejectUnauthorized: false } });

  try {
    await client.connect();
    await client.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
      filename text PRIMARY KEY,
      applied_at timestamptz NOT NULL DEFAULT now()
    )`);

    const { rows } = await client.query('SELECT filename FROM schema_migrations');
    const novas = pending(files, new Set(rows.map((r) => r.filename)));

    for (const file of novas) {
      console.log('[migrate] aplicando', file);
      await client.query('BEGIN');
      try {
        await client.query(readFileSync(join(dir, file), 'utf8'));
        await client.query('INSERT INTO schema_migrations (filename) VALUES ($1)', [file]);
        await client.query('COMMIT');
      } catch (e) {
        await client.query('ROLLBACK');
        throw e;
      }
    }

    console.log(`[migrate] OK (${novas.length} nova(s), ${files.length} total)`);
  } finally {
    await client.end().catch(() => {});
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  run().catch((e) => {
    console.error('[migrate] Falhou:', e.message);
    process.exit(1);
  });
}
