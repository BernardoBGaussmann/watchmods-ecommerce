// api/[...path].js
// Vercel Serverless Function handler for Fastify backend
// Receives the request, forwards to the built Fastify app via emit('request')

import { buildApp } from '../backend/server.js';

let appPromise;

async function getApp() {
  if (!appPromise) {
    const app = buildApp();
    await app.ready();
    appPromise = app;
  }
  return appPromise;
}

export default async function handler(req, res) {
  const app = await getApp();
  // A Vercel injeta o catch-all como ?path=... na URL. Sem remover, a validação
  // das rotas (additionalProperties:false) rejeita qualquer rota com querystring
  // validada, como GET /pedidos/:id ("Campo não permitido: path").
  if (req.url) {
    const url = new URL(req.url, 'http://localhost');
    if (url.searchParams.has('path')) {
      url.searchParams.delete('path');
      req.url = `${url.pathname}${url.search}`;
    }
  }
  // Vercel passes Node-like req/res; Fastify's emit('request') expects them
  app.server.emit('request', req, res);
}

export const config = {
  // 300s default max duration; override if needed
  maxDuration: 300,
  // Run in iad1 (US East) to match Supabase session pooler region
  regions: ['iad1']
};