// config/env.js
// Configuração de ambiente (porta, CORS origin, Supabase)
import { readFileSync } from 'node:fs';

try {
  for (const [, k, v] of readFileSync(new URL('../.env', import.meta.url), 'utf8').matchAll(/^\s*(\w+)\s*=(.*)$/gm))
    process.env[k] ??= v.trim();
} catch {}

export const env = {
  port: Number(process.env.PORT) || 3333,
  // Aceita uma ou mais origens separadas por vírgula (localhost e 127.0.0.1 são origens distintas)
  corsOrigins: (process.env.CORS_ORIGIN || 'http://localhost:5173,http://127.0.0.1:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  nodeEnv: process.env.NODE_ENV || 'development',
  supabaseDbUrl: process.env.SUPABASE_DB_URL || '',
  supabaseUrl: process.env.SUPABASE_URL || '',
  // Opcional: só para limpar fotos do Storage ao excluir um relógio (nunca vai ao front)
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY || '',
  supabaseJwtSecret: process.env.SUPABASE_JWT_SECRET || '', // opcional: só para projetos com JWT secret legado
  // Chave estável do token de pedido; em produção defina ORDER_TOKEN_SECRET
  orderTokenSecret: process.env.ORDER_TOKEN_SECRET || process.env.SUPABASE_JWT_SECRET || process.env.SUPABASE_DB_URL || 'dev-only-order-token'
};
