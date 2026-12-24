// server.js
// Entry point - Fastify app + plugins (CORS, helmet, rate limit) + rotas

import Fastify from 'fastify';
import { fileURLToPath } from 'node:url';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import { env } from './config/env.js';
import { relogiosRoutes } from './routes/relogios.js';
import { marcasRoutes } from './routes/marcas.js';
import { pedidosRoutes } from './routes/pedidos.js';
import { adminRoutes } from './routes/admin.js';

// Headers aceitos pelo navegador (preflight CORS). Ah, e todo header custom novo
// usado pelo front precisa entrar aqui, senão o fetch falha com "Failed to fetch".
export const CORS_ALLOWED_HEADERS = ['Content-Type', 'Authorization', 'Idempotency-Key', 'X-Order-Access-Token', 'X-Admin-MFA'];

// Mensagens de validação em pt-BR (AJV keyword -> texto)
const TRADUCOES = {
  required: v => `Campo obrigatório: ${v.params.missingProperty}`,
  additionalProperties: v => `Campo não permitido: ${v.params.additionalProperty}`,
  format: v => `Formato inválido: ${v.instancePath.slice(1)}`,
  minLength: v => `Campo muito curto: ${v.instancePath.slice(1)}`,
  maxLength: v => `Campo muito longo: ${v.instancePath.slice(1)}`,
  minimum: v => `Valor abaixo do mínimo (${v.params.limit}): ${v.instancePath.slice(1)}`,
  maximum: v => `Valor acima do máximo (${v.params.limit}): ${v.instancePath.slice(1)}`,
  pattern: v => `Formato inválido: ${v.instancePath.slice(1)}`,
  enum: v => `Valor inválido: ${v.instancePath.slice(1)}`,
  type: v => `Tipo inválido: ${v.instancePath.slice(1)}`,
  minItems: v => `Envie ao menos ${v.params.limit} item(ns)`,
  maxItems: v => `Máximo de ${v.params.limit} item(ns)`
};

const descrever = v =>
  TRADUCOES[v.keyword]?.(v) ?? `Requisição inválida: ${v.instancePath.slice(1) || 'body'}`;

// Nunca logar PII: corpo/query inteiros e headers sensíveis
export const loggerOptions = {
  redact: {
    paths: [
      'req.headers.authorization', 'req.headers["x-order-access-token"]',
      'req.query', 'req.body', 'body',
      'req.body.cliente', 'req.body.endereco', 'body.cliente', 'body.endereco'
    ],
    censor: '[Redacted]'
  },
  serializers: {
    req: req => ({ method: req.method, url: req.url?.split('?')[0], host: req.hostname })
  }
};

export function buildApp(opts = {}) {
  const app = Fastify({ logger: loggerOptions, bodyLimit: 32768, ajv: { customOptions: { removeAdditional: false } }, ...opts });

  app.register(cors, {
    // Inclui PUT e DELETE usados nas rotas admin de marcas e exclusão de relógios
    origin: env.corsOrigins, methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE'],
    allowedHeaders: CORS_ALLOWED_HEADERS,
    // O front lê o Retry-After do 429 para saber quanto esperar antes do retry
    exposedHeaders: ['Retry-After']
  });
  app.register(helmet);
  app.register(rateLimit, {
    max: 100,
    timeWindow: '1 minute',
    // O plugin lança o retorno deste builder: precisa ser um Error com
    // statusCode, senão o error handler global responde 500 em vez de 429.
    errorResponseBuilder: (request, ctx) => {
      const error = new Error(`Muitas requisições. Tente novamente em ${Math.ceil(ctx.ttl / 1000)}s.`);
      error.statusCode = ctx.statusCode;
      return error;
    }
  });

  // Prefixo /api em tudo: evita colisão com as rotas da SPA (/relogios, /pedido/:id...)
  app.register(relogiosRoutes, { prefix: '/api' });
  app.register(marcasRoutes, { prefix: '/api' });
  app.register(pedidosRoutes, { prefix: '/api' });
  app.register(adminRoutes, { prefix: '/api' });

  app.get('/api/health', async () => ({ status: 'ok', timestamp: new Date().toISOString() }));

  app.setErrorHandler(errorHandler);

  return app;
}

export function errorHandler(error, request, reply) {
  if (error.validation) {
    const errors = error.validation.map(descrever);
    return reply.code(400).send({ error: errors[0], errors, requestId: request.id });
  }
  if (error.statusCode === 413) {
    return reply.code(413).send({ error: 'Payload muito grande', requestId: request.id });
  }
  if (error.statusCode === 429) {
    return reply.code(429).send({
      error: error.message || 'Muitas requisições. Tente novamente mais tarde.',
      requestId: request.id
    });
  }
  if (error.statusCode >= 400 && error.statusCode < 500) {
    return reply.code(error.statusCode).send({ error: error.message, requestId: request.id });
  }
  request.log.error(error);
  return reply.code(500).send({ error: 'Erro interno do servidor', requestId: request.id });
}

async function start() {
  const app = buildApp();
  try {
    await app.listen({ port: env.port, host: '0.0.0.0' });
    console.log(`🚀 Backend rodando em http://localhost:${env.port}`);
    console.log(`📋 Catálogo: GET http://localhost:${env.port}/api/relogios`);
    console.log(`📦 Pedidos:  POST http://localhost:${env.port}/api/pedidos | GET /api/pedidos/:id (token)`);
    console.log(`🛠️  Admin:    http://localhost:${env.port}/api/admin/*`);
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) start();
