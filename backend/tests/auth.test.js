// tests/auth.test.js
// JWT do Supabase (HS256 local, sem rede) + rotas de pedidos com services falsos (sem DB)

import test from 'node:test';
import assert from 'node:assert/strict';
import Fastify from 'fastify';
import { SignJWT } from 'jose';

const SECRET = 'segredo-de-teste-hs256-com-tamanho-suficiente';
process.env.SUPABASE_URL = 'https://example.supabase.co';
process.env.SUPABASE_JWT_SECRET = SECRET;

const { pedidosRoutes } = await import('../routes/pedidos.js');

const ISSUER = 'https://example.supabase.co/auth/v1';
const USER = '11111111-1111-4111-8111-111111111111';
const KEY = 'chave-idempotencia-teste-123';

/** Token de teste no mesmo formato do Supabase */
const token = (sub, { exp = '1h', secret = SECRET } = {}) =>
  new SignJWT({ role: 'authenticated' })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(sub)
    .setIssuer(ISSUER)
    .setAudience('authenticated')
    .setIssuedAt()
    .setExpirationTime(exp)
    .sign(new TextEncoder().encode(secret));

const auth = async (sub) => ({ authorization: `Bearer ${await token(sub)}` });

const pedido = (overrides = {}) => ({
  pedidoId: '22222222-2222-4222-8222-222222222222',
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

const corpo = () => ({
  itens: [{ id: 'watch-1', quantity: 1 }],
  cliente: { nome: 'Cliente Teste', email: 'cliente@example.com', whatsapp: '11999999999' },
  endereco: { cep: '01310100', rua: 'Av. Paulista', numero: '1000', bairro: 'Bela Vista', cidade: 'São Paulo', estado: 'SP' },
  pagamento: { metodo: 'pix' }
});

function appCom({ createOrder = async () => ({ success: true, pedido: pedido(), reused: false }), getOrder = async () => null, listOrdersByUser = async () => [] } = {}) {
  const app = Fastify({ logger: false });
  app.register(pedidosRoutes, { createOrder, getOrder, listOrdersByUser });
  return app;
}

const post = (app, headers = {}) => app.inject({
  method: 'POST', url: '/pedidos',
  headers: { 'idempotency-key': KEY, ...headers }, payload: corpo()
});

test('GET /me/pedidos sem token -> 401', async () => {
  const app = appCom();
  const res = await app.inject({ method: 'GET', url: '/me/pedidos' });
  assert.equal(res.statusCode, 401);
  await app.close();
});

test('GET /me/pedidos com token inválido/expirado -> 401', async () => {
  const app = appCom();
  for (const headers of [
    { authorization: 'Bearer token-invalido' },
    { authorization: `Bearer ${await token(USER, { exp: '-1h' })}` }
  ]) {
    const res = await app.inject({ method: 'GET', url: '/me/pedidos', headers });
    assert.equal(res.statusCode, 401);
  }
  await app.close();
});

test('GET /me/pedidos filtra pelo sub do token', async () => {
  const listOrdersByUser = async (userId) => [{ pedidoId: userId, status: 'aguardando_pagamento', total: 10000, criadoEm: '2026-01-01T00:00:00.000Z', itens: 1 }];
  const app = appCom({ listOrdersByUser });
  const res = await app.inject({ method: 'GET', url: '/me/pedidos', headers: await auth(USER) });
  assert.equal(res.statusCode, 200);
  assert.equal(res.json().pedidos[0].pedidoId, USER);
  await app.close();
});

test('POST /pedidos sem token segue como visitante (user_id null)', async () => {
  let recebido;
  const app = appCom({ createOrder: async (payload, userId, key) => {
    recebido = { userId, key };
    return { success: true, pedido: pedido(), reused: false };
  } });
  const res = await post(app);
  assert.equal(res.statusCode, 201);
  assert.deepEqual(recebido, { userId: null, key: KEY });
  assert.ok(res.json().accessToken);
  await app.close();
});

test('POST /pedidos com token vincula o user_id do sub e repassa a chave', async () => {
  let recebido;
  const app = appCom({ createOrder: async (payload, userId, key) => {
    recebido = { userId, key };
    return { success: true, pedido: pedido(), reused: false };
  } });
  const res = await post(app, await auth(USER));
  assert.equal(res.statusCode, 201);
  assert.deepEqual(recebido, { userId: USER, key: KEY });
  await app.close();
});

test('POST /pedidos com token inválido -> 401 e não cria pedido', async () => {
  let chamou = false;
  const app = appCom({ createOrder: async () => { chamou = true; return { success: true, pedido: pedido() }; } });
  const res = await post(app, { authorization: 'Bearer token-invalido' });
  assert.equal(res.statusCode, 401);
  assert.equal(chamou, false);
  await app.close();
});

test('POST /pedidos com Idempotency-Key reutilizado -> 200 com accessToken', async () => {
  const app = appCom({ createOrder: async () => ({ success: true, pedido: pedido(), reused: true }) });
  const res = await post(app);
  assert.equal(res.statusCode, 200);
  assert.ok(res.json().accessToken);
  await app.close();
});

test('POST /pedidos com conflito de idempotência -> 409', async () => {
  const app = appCom({ createOrder: async () => ({ success: false, conflict: true, error: 'Conflito de idempotência' }) });
  const res = await post(app);
  assert.equal(res.statusCode, 409);
  assert.match(res.json().error, /Conflito de idempotência/);
  await app.close();
});

test('GET /pedidos/:id sem prova -> 404', async () => {
  const app = appCom();
  const res = await app.inject({ method: 'GET', url: '/pedidos/abc' });
  assert.equal(res.statusCode, 404);
  await app.close();
});

test('GET /pedidos/:id com X-Order-Access-Token do dono -> 200 sem dados sensíveis', async () => {
  const getOrder = async (_id, { token }) => token === 'token-acesso-pedido' ? pedido() : null;
  const app = appCom({ getOrder });
  const res = await app.inject({ method: 'GET', url: '/pedidos/abc', headers: { 'x-order-access-token': 'token-acesso-pedido' } });
  assert.equal(res.statusCode, 200);
  const json = res.json();
  assert.equal(json.accessToken, undefined);
  assert.equal(json.cliente.email, undefined);
  assert.equal(json.endereco.rua, undefined);
  await app.close();
});

test('GET /pedidos/:id com ?token do dono -> 200', async () => {
  const getOrder = async (_id, { token }) => token === 'token-acesso-pedido' ? pedido() : null;
  const app = appCom({ getOrder });
  const res = await app.inject({ method: 'GET', url: '/pedidos/abc?token=token-acesso-pedido' });
  assert.equal(res.statusCode, 200);
  await app.close();
});

test('GET /pedidos/:id com JWT do dono -> 200; com outro user -> 404 indistinto', async () => {
  const getOrder = async (_id, { userId }) => userId === USER ? pedido() : null;
  const app = appCom({ getOrder });
  const dono = await app.inject({ method: 'GET', url: '/pedidos/abc', headers: await auth(USER) });
  const outro = await app.inject({ method: 'GET', url: '/pedidos/abc', headers: await auth('33333333-3333-4333-8333-333333333333') });
  assert.equal(dono.statusCode, 200);
  assert.equal(outro.statusCode, 404);
  assert.equal(outro.json().error, 'Pedido não encontrado');
  await app.close();
});

test('GET /pedidos/:id com JWT inválido -> 404 (não revela falha de auth)', async () => {
  let recebido;
  const app = appCom({ getOrder: async (_id, ctx) => { recebido = ctx; return null; } });
  const res = await app.inject({ method: 'GET', url: '/pedidos/abc', headers: { authorization: 'Bearer invalido' } });
  assert.equal(res.statusCode, 404);
  assert.deepEqual(recebido, { token: undefined, userId: null });
  await app.close();
});

test('pedido de outro é indistinguível de inexistente (mesmo body 404)', async () => {
  const getOrder = async (_id, { token }) => token === 'token-do-dono' ? pedido() : null;
  const app = appCom({ getOrder });
  const outro = await app.inject({ method: 'GET', url: '/pedidos/abc?token=token-errado' });
  const inexistente = await app.inject({ method: 'GET', url: '/pedidos/xyz?token=token-errado' });
  assert.equal(outro.statusCode, inexistente.statusCode);
  assert.equal(outro.json().error, inexistente.json().error);
  assert.ok(outro.json().requestId);
  await app.close();
});
