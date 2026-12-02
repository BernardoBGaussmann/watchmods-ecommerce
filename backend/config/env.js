// config/env.js
// Configuração de ambiente (porta, CORS origin, Supabase)
import { readFileSync } from 'node:fs';

try {
  for (const [, k, v] of readFileSync(new URL('../.env', import.meta.url), 'utf8').matchAll(/^\s*(\w+)\s*=(.*)$/gm))
    process.env[k] ??= v.trim();
} catch {}

export const env = {
  port: Number(process.env.PORT) || 3333,
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  nodeEnv: process.env.NODE_ENV || 'development',
  supabaseDbUrl: process.env.SUPABASE_DB_URL || '',
  supabaseUrl: process.env.SUPABASE_URL || '',
  supabaseJwtSecret: process.env.SUPABASE_JWT_SECRET || '' // opcional: só para projetos com JWT secret legado
};
