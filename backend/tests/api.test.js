// tests/api.test.js
// Testes HTTP (fastify.inject) — cria app Fastify com handlers mockados (sem DB real)

import test from 'node:test';
import assert from 'node:assert/strict';
import Fastify from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import { pedidoRequestSchema, pedidoResponseSchema, pedidoPublicoSchema } from '../schemas/pedidos.js';
import { calculateTotalWithInstallments, splitInstallments } from '../utils/installments.js';

const erroSchema = {
  type: 'object',
  properties: { errors: { type: 'array', items: { type: 'string' } }, error: { type: 'string' }, requestId: { type: 'string' } }
};

const watchMock = (id, name, price, stock) => ({
  id, name, price, stock, caseSize: '40mm', imageUrl: '', featured: false, movement: 'Automático'
});

function buildTestApp() {
  const app = Fastify({ logger: false, bodyLimit: 32768, ajv: { customOptions: { removeAdditional: false } } });
  
  app.register(cors, { origin: 'http://localhost:5173', methods: ['GET', 'POST'], allowedHeaders: ['Content-Type'] });
  app.register(helmet);
  app.register(rateLimit, { max: 100, timeWindow: '1 minute' });

  // Mock catalog state
  const watches = [
    watchMock('1', 'Submariner Black', 1250000, 5),
    watchMock('2', 'GMT Master II Batman', 1480000, 3),
    watchMock('3', 'Daytona White', 1890000, 2),
    watchMock('4', 'Explorer II Polar', 980000, 7),
    watchMock('5', 'Datejust Jubilee', 1120000, 4),
    watchMock('6', 'Sea-Dweller Deepsea', 1650000, 1),
  ];

  const getWatchById = (id) => watches.find(w => w.id === id) || null;

  const validateStock = (itens) => {
    const errors = [];
    const watchesMap = new Map();
    for (const { id, quantity } of itens) {
      const watch = getWatchById(id);
      if (!watch) { errors.push(`Relógio "${id}" não encontrado no catálogo`); continue; }
      watchesMap.set(id, { watch, quantity: (watchesMap.get(id)?.quantity ?? 0) + quantity });
    }
    for (const { watch, quantity } of watchesMap.values()) {
      if (quantity > watch.stock) errors.push(`Estoque insuficiente para "${watch.name}" (disponível: ${watch.stock}, solicitado: ${quantity})`);
    }
    return { valid: errors.length === 0, errors, watchesMap };
  };

  // Mock orders state
  let orders = new Map();
  let orderCounter = 0;

  const createOrder = (payload) => {
    const { itens, cliente, endereco, pagamento } = payload;
    const { valid, errors, watchesMap } = validateStock(itens);
    if (!valid) return { success: false, errors };

    let subtotal = 0;
    const itensDetalhados = [];
    for (const { watch, quantity } of watchesMap.values()) {
      const precoUnitario = watch.price;
      const totalItem = precoUnitario * quantity;
      subtotal += totalItem;
      itensDetalhados.push({ id: watch.id, name: watch.name, quantity, precoUnitario, totalItem });
    }
    const { metodo, parcelas: parcelasCredito = 1 } = pagamento;
    const parcelas = metodo === 'credito' ? parcelasCredito : 1;
    const totalComJuros = metodo === 'credito' ? calculateTotalWithInstallments(subtotal, parcelas) : subtotal;
    const { valorParcela, valorUltimaParcela } = metodo === 'credito'
      ? splitInstallments(totalComJuros, parcelas)
      : { valorParcela: null, valorUltimaParcela: null };
    const pedidoId = `PED-${Date.now()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    const criadoEm = new Date().toISOString();

    const pedido = {
      pedidoId, status: 'confirmado', total: totalComJuros, itens: itensDetalhados,
      parcelamento: { metodo, parcelas, valorParcela, valorUltimaParcela, totalComJuros },
      cliente, endereco, criadoEm
    };
    orders.set(pedidoId, pedido);
    return { success: true, pedido };
  };

  const getOrder = (id, email) => {
    const pedido = orders.get(id);
    const confere = pedido && pedido.cliente.email.trim().toLowerCase() === String(email).trim().toLowerCase();
    if (!confere) return null;
    const { cliente, endereco, ...resto } = pedido;
    return { ...resto, cliente: { nome: cliente.nome }, endereco: { cidade: endereco.cidade, estado: endereco.estado } };
  };

  // POST /pedidos
  app.post('/pedidos', {
    config: { rateLimit: { max: 20, timeWindow: '1 minute' } },
    schema: { body: pedidoRequestSchema, response: { 201: pedidoResponseSchema, 400: erroSchema, 413: erroSchema, 429: erroSchema, 500: erroSchema } }
  }, async (request, reply) => {
    const result = createOrder(request.body);
    if (!result.success) return reply.code(400).send({ errors: result.errors, requestId: request.id });
    return reply.code(201).send(result.pedido);
  });

  // GET /pedidos/:id
  app.get('/pedidos/:id', {
    schema: {
      params: { type: 'object', required: ['id'], additionalProperties: false, properties: { id: { type: 'string', minLength: 1, maxLength: 64 } } },
      querystring: { type: 'object', required: ['email'], additionalProperties: false, properties: { email: { type: 'string', format: 'email', maxLength: 254 } } },
      response: { 200: pedidoPublicoSchema, 400: erroSchema, 404: erroSchema, 429: erroSchema, 500: erroSchema }
    }
  }, async (request, reply) => {
    const pedido = getOrder(request.params.id, request.query.email);
    if (!pedido) return reply.code(404).send({ error: 'Pedido não encontrado', requestId: request.id });
    return pedido;
  });

  app.get('/health', async () => ({ status: 'ok' }));

  app.setErrorHandler((error, request, reply) => {
    if (error.validation) {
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
      const descrever = v => TRADUCOES[v.keyword]?.(v) ?? `Requisição inválida: ${v.instancePath.slice(1) || 'body'}`;
      return reply.code(400).send({ errors: error.validation.map(descrever), requestId: request.id });
    }
    if (error.statusCode === 413) return reply.code(413).send({ error: 'Payload muito grande', requestId: request.id });
    if (error.statusCode === 429) return reply.code(429).send({ error: 'Muitas requisições. Tente novamente mais tarde.', requestId: request.id });
    return reply.code(500).send({ error: 'Erro interno do servidor', requestId: request.id });
  });

  return app;
}

const app = await buildTestApp();
test.after(() => app.close());

const body = (extra = {}) => ({
  itens: [{ id: '4', quantity: 1 }],
  cliente: { nome: 'Ana', email: 'Ana@Example.com', whatsapp: '11999999999' },
  endereco: { cep: '01001000', rua: 'Rua A', numero: '1', bairro: 'Centro', cidade: 'SP', estado: 'SP' },
  pagamento: { metodo: 'pix' }, ...extra
});

test('GET /pedidos/:id com e-mail correto devolve 200 sem dados pessoais', async () => {
  const resPost = await app.inject({ method: 'POST', url: '/pedidos', payload: body() });
  assert.equal(resPost.statusCode, 201);
  const { pedidoId } = resPost.json();
  const res = await app.inject({ method: 'GET', url: `/pedidos/${pedidoId}?email=ana@example.com` });
  assert.equal(res.statusCode, 200);
  const pedido = res.json();
  assert.equal(pedido.pedidoId, pedidoId);
  assert.deepEqual(Object.keys(pedido.cliente), ['nome']);
  assert.deepEqual(Object.keys(pedido.endereco), ['cidade', 'estado']);
  assert.equal(res.body.includes('ana@example.com'), false);
  assert.equal(res.body.includes('01001000'), false);
  assert.equal(res.body.includes('11999999999'), false);
});

test('e-mail errado e id inexistente devolvem o mesmo 404', async () => {
  const resPost = await app.inject({ method: 'POST', url: '/pedidos', payload: body() });
  const { pedidoId } = resPost.json();
  const errado = await app.inject({ method: 'GET', url: `/pedidos/${pedidoId}?email=outra@example.com` });
  const inexistente = await app.inject({ method: 'GET', url: '/pedidos/PED-000?email=ana@example.com' });
  assert.equal(errado.statusCode, 404);
  assert.equal(inexistente.statusCode, 404);
  assert.equal(errado.json().error, 'Pedido não encontrado');
  assert.equal(inexistente.json().error, 'Pedido não encontrado');
});

test('POST /pedidos com campo extra é 400 em pt-BR', async () => {
  const res = await app.inject({ method: 'POST', url: '/pedidos', payload: { ...body(), extra: 1 } });
  assert.equal(res.statusCode, 400);
  assert.match(res.json().errors[0], /Campo não permitido: extra/);
  assert.ok(res.json().requestId);
});

test('nome acima do maxLength é 400', async () => {
  const res = await app.inject({
    method: 'POST', url: '/pedidos',
    payload: body({ cliente: { nome: 'a'.repeat(121), email: 'ana@example.com', whatsapp: '11999999999' } })
  });
  assert.equal(res.statusCode, 400);
  assert.match(res.json().errors[0], /muito longo/);
});

test('pix com parcelas continua aceito (parcelas ignoradas, fator 1)', async () => {
  const res = await app.inject({ method: 'POST', url: '/pedidos', payload: body({ pagamento: { metodo: 'pix', parcelas: 3 } }) });
  assert.equal(res.statusCode, 201);
  assert.equal(res.json().parcelamento.parcelas, 1);
  assert.equal(res.json().parcelamento.totalComJuros, res.json().total);
});