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
const { adminRoutes } = await import('../routes/admin.js');
const { requireAdmin, httpError } = await import('../lib/adminAuth.js');
const { errorHandler, loggerOptions } = await import('../server.js');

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
  app.register(pedidosRoutes, { prefix: '/api', createOrder, getOrder, listOrdersByUser });
  return app;
}

const post = (app, headers = {}) => app.inject({
  method: 'POST', url: '/api/pedidos',
  headers: { 'idempotency-key': KEY, ...headers }, payload: corpo()
});

test('GET /api/me/pedidos sem token -> 401', async () => {
  const app = appCom();
  const res = await app.inject({ method: 'GET', url: '/api/me/pedidos' });
  assert.equal(res.statusCode, 401);
  await app.close();
});

test('GET /api/me/pedidos com token inválido/expirado -> 401', async () => {
  const app = appCom();
  for (const headers of [
    { authorization: 'Bearer token-invalido' },
    { authorization: `Bearer ${await token(USER, { exp: '-1h' })}` }
  ]) {
    const res = await app.inject({ method: 'GET', url: '/api/me/pedidos', headers });
    assert.equal(res.statusCode, 401);
  }
  await app.close();
});

test('GET /api/me/pedidos filtra pelo sub do token', async () => {
  const listOrdersByUser = async (userId) => [{ pedidoId: userId, status: 'aguardando_pagamento', total: 10000, criadoEm: '2026-01-01T00:00:00.000Z', itens: 1 }];
  const app = appCom({ listOrdersByUser });
  const res = await app.inject({ method: 'GET', url: '/api/me/pedidos', headers: await auth(USER) });
  assert.equal(res.statusCode, 200);
  assert.equal(res.json().pedidos[0].pedidoId, USER);
  await app.close();
});

test('POST /api/pedidos sem token segue como visitante (user_id null)', async () => {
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

test('POST /api/pedidos com token vincula o user_id do sub e repassa a chave', async () => {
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

test('POST /api/pedidos com token inválido -> 401 e não cria pedido', async () => {
  let chamou = false;
  const app = appCom({ createOrder: async () => { chamou = true; return { success: true, pedido: pedido() }; } });
  const res = await post(app, { authorization: 'Bearer token-invalido' });
  assert.equal(res.statusCode, 401);
  assert.equal(chamou, false);
  await app.close();
});

test('POST /api/pedidos com Idempotency-Key reutilizado -> 200 com accessToken', async () => {
  const app = appCom({ createOrder: async () => ({ success: true, pedido: pedido(), reused: true }) });
  const res = await post(app);
  assert.equal(res.statusCode, 200);
  assert.ok(res.json().accessToken);
  await app.close();
});

test('POST /api/pedidos com conflito de idempotência -> 409', async () => {
  const app = appCom({ createOrder: async () => ({ success: false, conflict: true, error: 'Conflito de idempotência' }) });
  const res = await post(app);
  assert.equal(res.statusCode, 409);
  assert.match(res.json().error, /Conflito de idempotência/);
  await app.close();
});

test('GET /api/pedidos/:id sem prova -> 404', async () => {
  const app = appCom();
  const res = await app.inject({ method: 'GET', url: '/api/pedidos/abc' });
  assert.equal(res.statusCode, 404);
  await app.close();
});

test('GET /api/pedidos/:id com X-Order-Access-Token do dono -> 200 sem dados sensíveis', async () => {
  const getOrder = async (_id, { token }) => token === 'token-acesso-pedido' ? pedido() : null;
  const app = appCom({ getOrder });
  const res = await app.inject({ method: 'GET', url: '/api/pedidos/abc', headers: { 'x-order-access-token': 'token-acesso-pedido' } });
  assert.equal(res.statusCode, 200);
  const json = res.json();
  assert.equal(json.accessToken, undefined);
  assert.equal(json.cliente.email, undefined);
  assert.equal(json.endereco.rua, undefined);
  await app.close();
});

test('GET /api/pedidos/:id com ?token do dono -> 200', async () => {
  const getOrder = async (_id, { token }) => token === 'token-acesso-pedido' ? pedido() : null;
  const app = appCom({ getOrder });
  const res = await app.inject({ method: 'GET', url: '/api/pedidos/abc?token=token-acesso-pedido' });
  assert.equal(res.statusCode, 200);
  await app.close();
});

test('GET /api/pedidos/:id com JWT do dono -> 200; com outro user -> 404 indistinto', async () => {
  const getOrder = async (_id, { userId }) => userId === USER ? pedido() : null;
  const app = appCom({ getOrder });
  const dono = await app.inject({ method: 'GET', url: '/api/pedidos/abc', headers: await auth(USER) });
  const outro = await app.inject({ method: 'GET', url: '/api/pedidos/abc', headers: await auth('33333333-3333-4333-8333-333333333333') });
  assert.equal(dono.statusCode, 200);
  assert.equal(outro.statusCode, 404);
  assert.equal(outro.json().error, 'Pedido não encontrado');
  await app.close();
});

test('GET /api/pedidos/:id com JWT inválido -> 404 (não revela falha de auth)', async () => {
  let recebido;
  const app = appCom({ getOrder: async (_id, ctx) => { recebido = ctx; return null; } });
  const res = await app.inject({ method: 'GET', url: '/api/pedidos/abc', headers: { authorization: 'Bearer invalido' } });
  assert.equal(res.statusCode, 404);
  assert.deepEqual(recebido, { token: undefined, userId: null });
  await app.close();
});

test('pedido de outro é indistinguível de inexistente (mesmo body 404)', async () => {
  const getOrder = async (_id, { token }) => token === 'token-do-dono' ? pedido() : null;
  const app = appCom({ getOrder });
  const outro = await app.inject({ method: 'GET', url: '/api/pedidos/abc?token=token-errado' });
  const inexistente = await app.inject({ method: 'GET', url: '/api/pedidos/xyz?token=token-errado' });
  assert.equal(outro.statusCode, inexistente.statusCode);
  assert.equal(outro.json().error, inexistente.json().error);
  assert.ok(outro.json().requestId);
  await app.close();
});

// --- Admin MVP ---

const ADMIN = '44444444-4444-4444-8444-444444444444';
const CLIENTE = '55555555-5555-4555-8555-555555555555';
const CRIADO = '2026-01-01T00:00:00.000Z';

const adminAtivo = async (userId) => userId === ADMIN ? { role: 'superadmin', active: true } : null;

const listaPedidos = {
  pedidos: [{ pedidoId: 'PED-1', status: 'pago', total: 10000, criadoEm: CRIADO, itens: 2, clienteNome: 'Ana', cliente: { email: 'ana@example.com' }, relogios: 'Submariner Black' }],
  total: 1, page: 1, limit: 20
};

const detalhePedido = {
  pedidoId: 'PED-1', status: 'pago', total: 10000, criadoEm: CRIADO,
  itens: [{ id: 'w1', name: 'Relógio', quantity: 1, precoUnitario: 10000, totalItem: 10000 }],
  cliente: { nome: 'Ana', email: 'ana@example.com', whatsapp: '11999999999' },
  endereco: { cep: '01310100', rua: 'Av. Paulista', numero: '1', bairro: 'Centro', cidade: 'SP', estado: 'SP' },
  parcelamento: { metodo: 'pix', parcelas: 1 },
  historico: [{ de: 'aguardando_pagamento', para: 'pago', motivo: null, estoqueDevolvido: false, adminUserId: ADMIN, criadoEm: CRIADO }]
};

const adminDeps = (over = {}) => ({
  listAdminOrders: async () => listaPedidos,
  getAdminOrder: async () => detalhePedido,
  transitionStatus: async (id, para, opts = {}) => ({
    pedidoId: id, status: para, estoqueDevolvido: opts.devolverEstoque === true
  }),
  listAudit: async () => ({ eventos: [], total: 0, page: 1, limit: 20 }),
  listAdminWatches: async () => ({ relogios: [{ id: 'w1', name: 'Relógio', priceCents: 10000, caseSize: '40mm', imageUrl: 'https://x/y.jpg', stock: 5, featured: false, active: true }], total: 1, page: 1, limit: 20 }),
  createWatch: async (body) => ({ id: 'w1', ...body }),
  updateWatch: async (id, body) => ({ id, ...body }),
  adjustStock: async (id, dados) => ({
    relogio: { id, stock: 5 + dados.delta },
    movimento: { id: 1, watchId: id, delta: dados.delta, motivo: dados.motivo }
  }),
  ...over
});

const appAdmin = (deps = {}) => {
  const app = Fastify({ logger: false, ajv: { customOptions: { removeAdditional: false } } });
  app.register(adminRoutes, {
    prefix: '/api',
    requireAdmin: (request) => requireAdmin(request, { findAdmin: adminAtivo, verifyMfa: () => true }),
    ...deps
  });
  app.setErrorHandler(errorHandler);
  return app;
};

test('admin: visitante 401, cliente 403, admin 200 em /api/admin/me', async () => {
  const app = appAdmin(adminDeps());
  const sem = await app.inject({ method: 'GET', url: '/api/admin/me' });
  const cliente = await app.inject({ method: 'GET', url: '/api/admin/me', headers: await auth(CLIENTE) });
  const admin = await app.inject({ method: 'GET', url: '/api/admin/me', headers: await auth(ADMIN) });
  assert.equal(sem.statusCode, 401);
  assert.equal(cliente.statusCode, 403);
  assert.equal(admin.statusCode, 200);
  assert.deepEqual(admin.json(), { role: 'superadmin', active: true });
  await app.close();
});

test('admin: dashboard exige admin e devolve contrato', async () => {
  const dashboard = {
    cards: { aguardandoPagamento: 2, pagos: 3, canceladosOuDevolvidos: 1, estoqueBaixo: 1 },
    precisaAcao: {
      pedidosAguardando: [{ pedidoId: 'PED-1', clienteNome: 'Ana', total: 10000, criadoEm: CRIADO }],
      relogiosEstoqueBaixo: [{ id: 'w1', name: 'Relógio', stock: 1 }]
    }
  };
  const app = appAdmin(adminDeps({ getAdminDashboard: async () => dashboard }));
  const sem = await app.inject({ method: 'GET', url: '/api/admin/dashboard' });
  const cliente = await app.inject({ method: 'GET', url: '/api/admin/dashboard', headers: await auth(CLIENTE) });
  const ok = await app.inject({ method: 'GET', url: '/api/admin/dashboard', headers: await auth(ADMIN) });
  assert.equal(sem.statusCode, 401);
  assert.equal(cliente.statusCode, 403);
  assert.equal(ok.statusCode, 200);
  assert.deepEqual(ok.json(), dashboard);
  await app.close();
});

test('admin: lista sem PII, detalhe com PII e histórico', async () => {
  const app = appAdmin(adminDeps());
  const headers = await auth(ADMIN);
  const lista = await app.inject({ method: 'GET', url: '/api/admin/pedidos?status=pago&page=1&limit=20', headers });
  assert.equal(lista.statusCode, 200);
  assert.equal(lista.json().pedidos[0].clienteEmail, undefined);
  assert.equal(lista.json().pedidos[0].cliente, undefined);

  const detalhe = await app.inject({ method: 'GET', url: '/api/admin/pedidos/PED-1', headers });
  assert.equal(detalhe.statusCode, 200);
  assert.equal(detalhe.json().cliente.email, 'ana@example.com');
  assert.equal(detalhe.json().endereco.rua, 'Av. Paulista');
  assert.equal(detalhe.json().historico[0].para, 'pago');
  await app.close();
});

test('admin: pagar, cancelar com estoque e devolver respondem 200', async () => {
  const chamadas = [];
  const app = appAdmin(adminDeps({
    transitionStatus: async (id, para, opts) => {
      chamadas.push({ id, para, opts });
      return { pedidoId: id, status: para, estoqueDevolvido: opts.devolverEstoque === true };
    }
  }));
  const headers = await auth(ADMIN);

  assert.equal((await app.inject({ method: 'POST', url: '/api/admin/pedidos/PED-1/pagar', headers })).statusCode, 200);
  const cancelar = await app.inject({
    method: 'POST', url: '/api/admin/pedidos/PED-1/cancelar', headers,
    payload: { motivo: 'cliente desistiu', devolverEstoque: true }
  });
  const devolver = await app.inject({
    method: 'POST', url: '/api/admin/pedidos/PED-1/devolver', headers,
    payload: { motivo: 'produto devolvido', voltarAoEstoque: false }
  });

  assert.equal(cancelar.statusCode, 200);
  assert.equal(cancelar.json().estoqueDevolvido, true);
  assert.equal(devolver.statusCode, 200);
  assert.equal(devolver.json().estoqueDevolvido, false);
  assert.equal(chamadas[0].opts.adminUserId, ADMIN);
  assert.equal(chamadas[1].opts.motivo, 'cliente desistiu');
  assert.equal(chamadas[1].opts.devolverEstoque, true);
  await app.close();
});

test('admin: transição inválida e dupla devolução -> 409 com requestId', async () => {
  let devolucoes = 0;
  const app = appAdmin(adminDeps({
    transitionStatus: async (id, para) => {
      if (para === 'devolvido' && ++devolucoes === 2) throw httpError(409, 'Estoque já devolvido');
      return { pedidoId: id, status: 'devolvido', estoqueDevolvido: true };
    }
  }));
  const headers = await auth(ADMIN);
  const body = { motivo: 'produto voltou', voltarAoEstoque: true };

  assert.equal((await app.inject({ method: 'POST', url: '/api/admin/pedidos/PED-1/devolver', headers, payload: body })).statusCode, 200);
  const segunda = await app.inject({ method: 'POST', url: '/api/admin/pedidos/PED-1/devolver', headers, payload: body });
  assert.equal(segunda.statusCode, 409);
  assert.equal(segunda.json().error, 'Estoque já devolvido');
  assert.ok(segunda.json().requestId);
  await app.close();
});

test('admin: motivo ausente é 400', async () => {
  const app = appAdmin(adminDeps());
  const res = await app.inject({
    method: 'POST', url: '/api/admin/pedidos/PED-1/cancelar',
    headers: await auth(ADMIN), payload: { devolverEstoque: true }
  });
  assert.equal(res.statusCode, 400);
  assert.match(res.json().errors[0], /motivo/);
  await app.close();
});

test('admin: catálogo, estoque e auditoria respondem 200/201', async () => {
  const app = appAdmin(adminDeps());
  const headers = await auth(ADMIN);
  const relogio = { name: 'Relógio', priceCents: 10000, caseSize: '40mm', imageUrl: 'https://x/y.jpg', stock: 5, featured: false };

  const criado = await app.inject({ method: 'POST', url: '/api/admin/relogios', headers, payload: relogio });
  const lista = await app.inject({ method: 'GET', url: '/api/admin/relogios?includeInactive=true', headers });
  const patch = await app.inject({ method: 'PATCH', url: '/api/admin/relogios/w1', headers, payload: { active: false } });
  const estoque = await app.inject({ method: 'POST', url: '/api/admin/relogios/w1/estoque', headers, payload: { delta: 2, motivo: 'reposição' } });
  const audit = await app.inject({ method: 'GET', url: '/api/admin/audit?action=pedido.pagar', headers });

  assert.equal(criado.statusCode, 201);
  assert.equal(criado.json().relogio.name, 'Relógio');
  assert.equal(lista.statusCode, 200);
  assert.equal(patch.statusCode, 200);
  assert.equal(estoque.statusCode, 200);
  assert.equal(estoque.json().movimento.delta, 2);
  assert.equal(audit.statusCode, 200);
  await app.close();
});

test('admin: imagem sem https é 400 e delta zero é 400', async () => {
  const app = appAdmin(adminDeps());
  const headers = await auth(ADMIN);
  const imagem = await app.inject({
    method: 'POST', url: '/api/admin/relogios', headers,
    payload: { name: 'Relógio', priceCents: 10000, caseSize: '40mm', imageUrl: 'http://x/y.jpg', stock: 5, featured: false }
  });
  const delta = await app.inject({
    method: 'POST', url: '/api/admin/relogios/w1/estoque', headers,
    payload: { delta: 0, motivo: 'teste' }
  });
  assert.equal(imagem.statusCode, 400);
  assert.equal(delta.statusCode, 400);
  await app.close();
});

test('admin: estoque não muda por PATCH e data:image legado é aceito', async () => {
  const app = appAdmin(adminDeps());
  const headers = await auth(ADMIN);
  const patch = await app.inject({
    method: 'PATCH', url: '/api/admin/relogios/w1', headers, payload: { stock: 10 }
  });
  const legado = await app.inject({
    method: 'POST', url: '/api/admin/relogios', headers,
    payload: { name: 'Relógio', priceCents: 10000, caseSize: '40mm', imageUrl: 'data:image/svg+xml;base64,AAA', stock: 5, featured: false }
  });
  assert.equal(patch.statusCode, 400);
  assert.equal(legado.statusCode, 201);
  await app.close();
});

test('logger não loga corpo/query e remove query string da URL', () => {
  assert.ok(loggerOptions.redact.paths.includes('req.body'));
  assert.ok(loggerOptions.redact.paths.includes('req.query'));
  const req = loggerOptions.serializers.req({ method: 'POST', url: '/api/admin/pedidos/PED-1/cancelar?token=abc', hostname: 'localhost' });
  assert.equal(req.url, '/api/admin/pedidos/PED-1/cancelar');
  assert.equal(req.body, undefined);
});
