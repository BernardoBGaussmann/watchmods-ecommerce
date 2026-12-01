// migrations/run.js
// Executa migrações SQL (idempotente)

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { query, close } from '../db/pool.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

async function run() {
  const sqlPath = join(__dirname, '001_init.sql');
  const sql = readFileSync(sqlPath, 'utf8');

  console.log('[migrate] Executando', sqlPath);
  await query(sql);
  console.log('[migrate] OK');
  await close();
}

run().catch((e) => {
  console.error('[migrate] Falhou:', e);
  process.exit(1);
});