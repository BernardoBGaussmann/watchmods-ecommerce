// db/pool.js
// Cliente PostgreSQL (Supabase pooler) — singleton

import pg from 'pg';
import { env } from '../config/env.js';

const { Pool } = pg;

let pool;

export function getPool() {
  if (!pool) {
    if (!env.supabaseDbUrl) {
      throw new Error('SUPABASE_DB_URL não configurada. Defina no .env ou variáveis de ambiente.');
    }
    pool = new Pool({
      connectionString: env.supabaseDbUrl,
      // Baixo de propósito: em serverless cada instância quente abre o próprio
      // pool; 2 conexões/instância evita esgotar o pooler do Supabase
      max: 2,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 5000,
      ssl: { rejectUnauthorized: false }
    });
    pool.on('error', (err) => {
      console.error('[PG] Erro inesperado no pool:', err);
    });
  }
  return pool;
}

export async function query(sql, params) {
  const p = getPool();
  return p.query(sql, params);
}

export async function getClient() {
  return getPool().connect();
}

export async function close() {
  if (pool) {
    await pool.end();
    pool = null;
  }
}