// services/tx.js
// Transação curta; `db` injetado permite testar o service sem Postgres
import { getClient } from '../db/pool.js';

export async function withTx(fn, db = null) {
  if (db) return fn(db);
  const client = await getClient();
  try {
    await client.query('BEGIN');
    const out = await fn(client);
    await client.query('COMMIT');
    return out;
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}
