// config/env.js
// Configuração de ambiente (porta, CORS origin do frontend)
import { readFileSync } from 'node:fs';

// .env é opcional: carrega só o que não vier do ambiente do processo
try {
  for (const [, k, v] of readFileSync(new URL('../.env', import.meta.url), 'utf8').matchAll(/^\s*(\w+)\s*=(.*)$/gm))
    process.env[k] ??= v.trim();
} catch {} // sem .env, valem os defaults abaixo

export const env = {
  port: Number(process.env.PORT) || 3333,
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173', // Vite default
  nodeEnv: process.env.NODE_ENV || 'development'
};
