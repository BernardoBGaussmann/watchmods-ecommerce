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
const { canAccess } = await import('../services/orders.js');

const ISSUER = 'https://example.supabase.co/auth/v1';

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

const pedidoFake = () => ({
  pedidoId: 'PED-1', status: 'confirmado', total: 100,
  itens: [{ id: '1', name: 'Submariner', quantity: 1, precoUnitario: 100, totalItem: 100 }],
  parcelamento: { metodo: 'pix', parcelas: 1, valorParcela: null, valorUltimaParcela: null, totalComJuros: 100 },
  cliente: { nome: 'Ana', email: 'ana@example.com', whatsapp: '11999999999' },
  endereco: { cep: '01001000', rua: 'Rua A', numero: '1', bairro: 'Centro', cidade: 'SP', estado: 'SP' },
  criadoEm: new Date().toISOString()
});

const body = {
  itens: [{ id: '1', quantity: 1 }],
  cliente: { nome: 'Ana', email: 'ana@example.com', whatsapp: '11999999999' },
  endereco: { cep: '01001000', rua: 'Rua A', numero: '1', bairro: 'Centro', cidade: 'SP', estado: 'SP' },
  pagamento: { metodo: 'pix' }
};

function buildApp(deps) {
  const app = Fastify({ logger: false });
  app.register(pedidosRoutes, deps);
  return app;
}

test('GET /me/pedidos sem token -> 401', async () => {
  const app = buildApp({});
  const res = await app.inject({ method: 'GET', url: '/me/pedidos' });
  assert.equal(res.statusCode, 401);
  assert.equal(res.json().error, 'Sessão expirada. Entre novamente.');
  await app.close();
});

test('GET /me/pedidos com token inválido/expirado -> 401', async () => {
  const app = buildApp({});
  const outroSegredo = await token('u1', { secret: 'outro-segredo-diferente-do-usado-no-backend' });
  const expirado = await token('u1', { exp: '-1s' });

  const invalido = await app.inject({ method: 'GET', url: '/me/pedidos', headers: { authorization: `Bearer ${outroSegredo}` } });
  const velho = await app.inject({ method: 'GET', url: '/me/pedidos', headers: { authorization: `Bearer ${expirado}` } });

  assert.equal(invalido.statusCode, 401);
  assert.equal(velho.statusCode, 401);
  await app.close();
});

test('GET /me/pedidos filtra pelo sub do token', async () => {
  let recebido;
  const app = buildApp({
    listOrdersByUser: async (userId) => {
      recebido = userId;
      return [{ pedidoId: 'PED-1', status: 'confirmado', total: 100, criadoEm: new Date().toISOString(), itens: 2 }];
    }
  });

  const res = await app.inject({ method: 'GET', url: '/me/pedidos', headers: await auth('user-123') });

  assert.equal(res.statusCode, 200);
  assert.equal(recebido, 'user-123');
  assert.deepEqual(Object.keys(res.json().pedidos[0]), ['pedidoId', 'status', 'total', 'criadoEm', 'itens']);
  await app.close();
});

test('POST /pedidos sem token segue como visitante (user_id null)', async () => {
  let recebido = 'não chamado';
  const app = buildApp({
    createOrder: async (_payload, userId) => { recebido = userId; return { success: true, pedido: pedidoFake() }; }
  });

  const res = await app.inject({ method: 'POST', url: '/pedidos', payload: body });

  assert.equal(res.statusCode, 201);
  assert.equal(recebido, null);
  await app.close();
});

test('POST /pedidos com token vincula o user_id do sub', async () => {
  let recebido;
  const app = buildApp({
    createOrder: async (_payload, userId) => { recebido = userId; return { success: true, pedido: pedidoFake() }; }
  });

  const res = await app.inject({ method: 'POST', url: '/pedidos', payload: body, headers: await auth('user-123') });

  assert.equal(res.statusCode, 201);
  assert.equal(recebido, 'user-123');
  await app.close();
});

test('POST /pedidos com token inválido -> 401 e não cria pedido', async () => {
  let chamou = false;
  const app = buildApp({ createOrder: async () => { chamou = true; return { success: true, pedido: pedidoFake() }; } });
  const invalido = await token('user-123', { secret: 'outro-segredo-diferente-do-usado-no-backend' });

  const res = await app.inject({ method: 'POST', url: '/pedidos', payload: body, headers: { authorization: `Bearer ${invalido}` } });

  assert.equal(res.statusCode, 401);
  assert.equal(res.json().error, 'Sessão expirada. Entre novamente.');
  assert.equal(chamou, false);
  await app.close();
});

test('GET /pedidos/:id sem e-mail e sem token -> 404', async () => {
  const app = buildApp({});
  const res = await app.inject({ method: 'GET', url: '/pedidos/PED-1' });
  assert.equal(res.statusCode, 404);
  await app.close();
});

test('GET /pedidos/:id com token de outro usuário -> 404; com o dono -> 200', async () => {
  const order = { user_id: 'dono-1', cliente_email: 'ana@example.com' };
  const app = buildApp({
    getOrder: async (_id, { email, userId }) => (canAccess(order, { email, userId }) ? pedidoFake() : null)
  });

  const outro = await app.inject({ method: 'GET', url: '/pedidos/PED-1', headers: await auth('outro-2') });
  const dono = await app.inject({ method: 'GET', url: '/pedidos/PED-1', headers: await auth('dono-1') });

  assert.equal(outro.statusCode, 404);
  assert.equal(dono.statusCode, 200);
  await app.close();
});

test('canAccess: e-mail OU user_id dono, nunca sem prova', () => {
  const visitante = { user_id: null, cliente_email: 'Ana@Example.com' };
  const logado = { user_id: 'u1', cliente_email: 'ana@example.com' };

  assert.equal(canAccess(visitante, { email: 'ana@example.com' }), true); // e-mail case-insensitive
  assert.equal(canAccess(logado, { userId: 'u1' }), true);
  assert.equal(canAccess(logado, { userId: 'u2' }), false);
  assert.equal(canAccess(logado, { userId: 'u2', email: 'outra@example.com' }), false);
  assert.equal(canAccess(visitante, {}), false);
  assert.equal(canAccess(visitante, { userId: 'u1' }), false);
});
