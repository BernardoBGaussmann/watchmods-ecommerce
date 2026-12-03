// routes/pedidos.js
// Rotas POST /pedidos, GET /me/pedidos e GET /pedidos/:id

import * as orders from '../services/orders.js';
import * as auth from '../lib/auth.js';
import { pedidoRequestSchema, pedidoResponseSchema, pedidoPublicoSchema, pedidosListaSchema } from '../schemas/pedidos.js';

const erroSchema = {
  type: 'object',
  properties: {
    errors: { type: 'array', items: { type: 'string' } },
    error: { type: 'string' },
    requestId: { type: 'string' }
  }
};

const SESSAO_EXPIRADA = 'Sessão expirada. Entre novamente.';

// deps injetáveis só para teste; em produção valem os services reais
export async function pedidosRoutes(fastify, {
  createOrder = orders.createOrder,
  getOrder = orders.getOrder,
  listOrdersByUser = orders.listOrdersByUser,
  getAuthUserId = auth.getAuthUserId
} = {}) {
  const userIdDe = async (request) => {
    try { return await getAuthUserId(request); } catch { throw new Error(SESSAO_EXPIRADA); }
  };

  // Declarada antes da paramétrica /pedidos/:id
  fastify.get('/me/pedidos', {
    schema: { response: { 200: pedidosListaSchema, 401: erroSchema, 500: erroSchema } }
  }, async (request, reply) => {
    let userId;
    try { userId = await userIdDe(request); } catch { return reply.code(401).send({ error: SESSAO_EXPIRADA, requestId: request.id }); }
    if (!userId) return reply.code(401).send({ error: SESSAO_EXPIRADA, requestId: request.id });
    return { pedidos: await listOrdersByUser(userId) };
  });

  fastify.post('/pedidos', {
    config: { rateLimit: { max: 20, timeWindow: '1 minute' } },
    schema: {
      body: pedidoRequestSchema,
      headers: {
        type: 'object',
        required: ['idempotency-key'],
        properties: { 'idempotency-key': { type: 'string', minLength: 8, maxLength: 128 } }
      },
      response: {
        200: pedidoResponseSchema, 201: pedidoResponseSchema, 400: erroSchema, 401: erroSchema,
        409: erroSchema, 413: erroSchema, 429: erroSchema, 500: erroSchema
      }
    }
  }, async (request, reply) => {
    let userId;
    try { userId = await userIdDe(request); } catch { return reply.code(401).send({ error: SESSAO_EXPIRADA, requestId: request.id }); }

    const result = await createOrder(request.body, userId, request.headers['idempotency-key']);
    if (!result.success) {
      if (result.conflict) return reply.code(409).send({ error: result.error || 'Conflito de idempotência', requestId: request.id });
      return reply.code(400).send({ errors: result.errors, requestId: request.id });
    }
    return reply.code(result.reused ? 200 : 201).send(result.pedido);
  });

  fastify.get('/pedidos/:id', {
    schema: {
      params: {
        type: 'object', required: ['id'], additionalProperties: false,
        properties: { id: { type: 'string', minLength: 1, maxLength: 64 } }
      },
      headers: { type: 'object', properties: { 'x-order-access-token': { type: 'string', minLength: 1 } } },
      querystring: {
        type: 'object', additionalProperties: false,
        properties: { token: { type: 'string', minLength: 1 } }
      },
      response: { 200: pedidoPublicoSchema, 400: erroSchema, 404: erroSchema, 429: erroSchema, 500: erroSchema }
    }
  }, async (request, reply) => {
    let userId = null;
    try { userId = await userIdDe(request); } catch {} // token inválido equivale a não ter prova: 404 abaixo

    const token = request.headers['x-order-access-token'] || request.query.token;
    const pedido = await getOrder(request.params.id, { token, userId });
    if (!pedido) return reply.code(404).send({ error: 'Pedido não encontrado', requestId: request.id });
    return pedido;
  });
}
