// tests/api.test.js
// Testes HTTP (fastify.inject) — app com services mockados, sem DB real

import test from 'node:test';
import assert from 'node:assert/strict';
import Fastify from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import { pedidoRequestSchema, pedidoResponseSchema, pedidoPublicoSchema } from '../schemas/pedidos.js';
import { buildApp, errorHandler, CORS_ALLOWED_HEADERS } from '../server.js';

const erroSchema = {
  type: 'object',
  properties: { errors: { type: 'array', items: { type: 'string' } }, error: { type: 'string' }, requestId: { type: 'string' } }
};

const KEY = 'chave-idempotencia-teste-123';

const pedido = (overrides = {}) => ({
  pedidoId: 'PED-123456-ABC123',
  status: 'aguardando_pagamento',
  accessToken: 'token-acesso-pedido',
  total: 10000,
  itens: [{ id: 'watch-1', name: 'Relógio', quantity: 1, precoUnitario: 10000, totalItem: 10000 }],
  parcelamento: { metodo: 'pix', parcelas: 1, valorParcela: null, valorUltimaParcela: null, totalComJuros: 10000 },
  cliente: { nome: 'Cliente Teste', email: 'cliente@example.com', whatsapp: '11999999999' },
  endereco: { cep: '01310100', rua: 'Av. Paulista', numero: '1000', bairro: 'Bela Vista', cidade: 'São Paulo', estado: 'SP' },
  criadoEm: '2026-01-01T00:00:00.000Z',
  ...overrides
});

const corpo = (overrides = {}) => ({
  itens: [{ id: 'watch-1', quantity: 1 }],
  cliente: { nome: 'Cliente Teste', email: 'cliente@example.com', whatsapp: '11999999999' },
  endereco: { cep: '01310100', rua: 'Av. Paulista', numero: '1000', bairro: 'Bela Vista', cidade: 'São Paulo', estado: 'SP' },
  pagamento: { metodo: 'pix' },
  ...overrides
});

function buildTestApp({ createOrder = async () => ({ success: true, pedido: pedido(), reused: false }), getOrder = async () => null } = {}) {
  const app = Fastify({ logger: false, bodyLimit: 32768, ajv: { customOptions: { removeAdditional: false } } });

  app.register(cors, { origin: 'http://localhost:5173', allowedHeaders: CORS_ALLOWED_HEADERS });
  app.register(helmet);
  app.register(rateLimit, { global: false });

  app.post('/api/pedidos', {
    config: { rateLimit: { max: 20, timeWindow: '1 minute' } },
    schema: {
      body: pedidoRequestSchema,
      headers: { type: 'object', required: ['idempotency-key'], properties: { 'idempotency-key': { type: 'string', minLength: 8, maxLength: 128 } } },
      response: { 200: pedidoResponseSchema, 201: pedidoResponseSchema, 400: erroSchema, 409: erroSchema }
    }
  }, async (request, reply) => {
    const result = await createOrder(request.body, null, request.headers['idempotency-key']);
    if (!result.success) {
      if (result.conflict) return reply.code(409).send({ error: result.error || 'Conflito de idempotência', requestId: request.id });
      return reply.code(400).send({ errors: result.errors, requestId: request.id });
    }
    return reply.code(result.reused ? 200 : 201).send(result.pedido);
  });

  app.get('/api/pedidos/:id', {
    schema: {
      params: { type: 'object', required: ['id'], properties: { id: { type: 'string' } } },
      headers: { type: 'object', properties: { 'x-order-access-token': { type: 'string' } } },
      querystring: { type: 'object', additionalProperties: false, properties: { token: { type: 'string' } } },
      response: { 200: pedidoPublicoSchema, 404: erroSchema }
    }
  }, async (request, reply) => {
    const p = await getOrder(request.params.id, { token: request.headers['x-order-access-token'] || request.query.token, userId: null });
    if (!p) return reply.code(404).send({ error: 'Pedido não encontrado', requestId: request.id });
    return p;
  });

  app.setErrorHandler(errorHandler);
  return app;
}

const post = (app, body = corpo(), headers = {}) =>
  app.inject({ method: 'POST', url: '/api/pedidos', headers: { 'idempotency-key': KEY, ...headers }, payload: body });

test('POST /api/pedidos responde 201 com status aguardando_pagamento e accessToken', async () => {
  const app = buildTestApp();
  const res = await post(app);
  assert.equal(res.statusCode, 201);
  const json = res.json();
  assert.equal(json.status, 'aguardando_pagamento');
  assert.ok(json.accessToken);
  await app.close();
});

test('POST /api/pedidos sem Idempotency-Key é 400', async () => {
  const app = buildTestApp();
  const res = await app.inject({ method: 'POST', url: '/api/pedidos', payload: corpo() });
  assert.equal(res.statusCode, 400);
  await app.close();
});

test('POST /api/pedidos com chave curta é 400', async () => {
  const app = buildTestApp();
  const res = await post(app, corpo(), { 'idempotency-key': 'curta' });
  assert.equal(res.statusCode, 400);
  await app.close();
});

test('reuso de Idempotency-Key responde 200; conflito responde 409', async () => {
  const app = buildTestApp({ createOrder: async () => ({ success: true, pedido: pedido(), reused: true }) });
  assert.equal((await post(app)).statusCode, 200);
  await app.close();

  const conflito = buildTestApp({ createOrder: async () => ({ success: false, conflict: true, error: 'Conflito de idempotência' }) });
  const res = await post(conflito);
  assert.equal(res.statusCode, 409);
  assert.equal(res.json().error, 'Conflito de idempotência');
  await conflito.close();
});

test('falha de validação do service é 400 em pt-BR', async () => {
  const app = buildTestApp({ createOrder: async () => ({ success: false, errors: ['Estoque insuficiente'] }) });
  const res = await post(app);
  assert.equal(res.statusCode, 400);
  assert.deepEqual(res.json().errors, ['Estoque insuficiente']);
  await app.close();
});

test('POST /api/pedidos com campo extra é 400 em pt-BR', async () => {
  const app = buildTestApp();
  const res = await post(app, corpo({ campoExtra: 1 }));
  assert.equal(res.statusCode, 400);
  assert.match(res.json().errors[0], /Campo não permitido/);
  await app.close();
});

test('nome acima do maxLength é 400', async () => {
  const app = buildTestApp();
  const res = await post(app, corpo({ cliente: { ...corpo().cliente, nome: 'a'.repeat(121) } }));
  assert.equal(res.statusCode, 400);
  await app.close();
});

test('pix com parcelas continua aceito (parcelas são ignoradas no service)', async () => {
  const app = buildTestApp();
  const res = await post(app, corpo({ pagamento: { metodo: 'pix', parcelas: 12 } }));
  assert.equal(res.statusCode, 201);
  await app.close();
});

test('GET /api/pedidos/:id expõe schema público sem token/e-mail/endereço completo', () => {
  assert.equal(pedidoPublicoSchema.properties.accessToken, undefined);
  assert.deepEqual(Object.keys(pedidoPublicoSchema.properties.cliente.properties), ['nome']);
  assert.deepEqual(Object.keys(pedidoPublicoSchema.properties.endereco.properties), ['cidade', 'estado']);
});

test('GET /api/pedidos/:id sem token e id inexistente devolvem 404 indistinto', async () => {
  const app = buildTestApp();
  const semToken = await app.inject({ method: 'GET', url: '/api/pedidos/id-inexistente' });
  const comTokenErrado = await app.inject({ method: 'GET', url: '/api/pedidos/id-inexistente?token=abc' });
  assert.equal(semToken.statusCode, 404);
  assert.equal(comTokenErrado.statusCode, 404);
  assert.equal(semToken.json().error, comTokenErrado.json().error);
  await app.close();
});

test('GET /api/pedidos/:id aceita token por header e por query e remove dados sensíveis', async () => {
  const getOrder = async (_id, { token }) => token === 'tok-ok' ? pedido() : null;
  const app = buildTestApp({ getOrder });
  const viaQuery = await app.inject({ method: 'GET', url: '/api/pedidos/abc?token=tok-ok' });
  const viaHeader = await app.inject({ method: 'GET', url: '/api/pedidos/abc', headers: { 'x-order-access-token': 'tok-ok' } });
  for (const res of [viaQuery, viaHeader]) {
    assert.equal(res.statusCode, 200);
    const json = res.json();
    assert.equal(json.pedidoId, 'PED-123456-ABC123');
    assert.equal(json.accessToken, undefined);
    assert.equal(json.cliente.email, undefined);
    assert.equal(json.endereco.rua, undefined);
  }
  await app.close();
});

test('preflight CORS libera os headers usados pelo front (inclui X-Admin-MFA)', async () => {
  const app = buildTestApp();
  const res = await app.inject({
    method: 'OPTIONS',
    url: '/api/pedidos',
    headers: {
      origin: 'http://localhost:5173',
      'access-control-request-method': 'POST',
      'access-control-request-headers': 'authorization,content-type,idempotency-key,x-admin-mfa'
    }
  });
  assert.equal(res.statusCode, 204);
  const liberados = String(res.headers['access-control-allow-headers']).toLowerCase();
  for (const h of ['authorization', 'content-type', 'idempotency-key', 'x-admin-mfa']) {
    assert.ok(liberados.includes(h), `header ${h} deveria estar liberado`);
  }
  await app.close();
});

test('preflight CORS do buildApp libera métodos PUT e DELETE usados no admin', async () => {
  const app = buildApp({ logger: false });
  for (const method of ['GET', 'POST', 'PATCH', 'PUT', 'DELETE']) {
    const res = await app.inject({
      method: 'OPTIONS',
      url: '/api/admin/marcas/123',
      headers: {
        origin: 'http://localhost:5173',
        'access-control-request-method': method,
        'access-control-request-headers': 'authorization,content-type,x-admin-mfa'
      }
    });
    assert.equal(res.statusCode, 204, `preflight falhou para ${method}`);
    const metodos = String(res.headers['access-control-allow-methods']).toUpperCase();
    assert.ok(metodos.includes(method), `método ${method} deveria estar liberado no CORS`);
  }
  await app.close();
});

test('rate limit excedido responde 429 (nunca 500) com mensagem em pt-BR e Retry-After', async () => {
  const app = buildApp({ logger: false });
  let res;
  // POST /api/pedidos tem max 20/min: a 21ª requisição é bloqueada.
  // Payload vazio para na validação (400) sem tocar no banco.
  for (let i = 0; i < 21; i++) res = await app.inject({ method: 'POST', url: '/api/pedidos', headers: { origin: 'http://localhost:5173' }, payload: {} });
  assert.equal(res.statusCode, 429);
  assert.match(res.json().error, /^Muitas requisições\. Tente novamente em \d+s\.$/);
  assert.ok(Number(res.headers['retry-after']) > 0, 'Retry-After deve vir no 429');
  assert.ok(String(res.headers['access-control-expose-headers']).toLowerCase().includes('retry-after'), 'CORS deve expor Retry-After');
  await app.close();
});

test('buildApp serve /api/health na raiz do prefixo e nao responde em /health', async () => {
  const app = buildApp({ logger: false });
  const ok = await app.inject({ method: 'GET', url: '/api/health' });
  assert.equal(ok.statusCode, 200);
  assert.equal(ok.json().status, 'ok');
  const raiz = await app.inject({ method: 'GET', url: '/health' });
  assert.equal(raiz.statusCode, 404);
  await app.close();
});
