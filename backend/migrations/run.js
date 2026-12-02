// migrations/run.js
// Executa todos os .sql da pasta em ordem alfabética (idempotente)

import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { query, close } from '../db/pool.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

async function run() {
  const files = readdirSync(__dirname).filter(f => f.endsWith('.sql')).sort();

  for (const file of files) {
    const sqlPath = join(__dirname, file);
    console.log('[migrate] Executando', sqlPath);
    await query(readFileSync(sqlPath, 'utf8'));
  }

  console.log(`[migrate] OK (${files.length} arquivo(s))`);
  await close();
}

run().catch((e) => {
  console.error('[migrate] Falhou:', e);
  process.exit(1);
});
