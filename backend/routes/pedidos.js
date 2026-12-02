// routes/pedidos.js
// Rotas POST /pedidos e GET /pedidos/:id

import { createOrder, getOrder } from '../services/orders.js';
import { pedidoRequestSchema, pedidoResponseSchema, pedidoPublicoSchema } from '../schemas/pedidos.js';

const erroSchema = {
  type: 'object',
  properties: {
    errors: { type: 'array', items: { type: 'string' } },
    error: { type: 'string' },
    requestId: { type: 'string' }
  }
};

export async function pedidosRoutes(fastify) {
  fastify.post('/pedidos', {
    config: { rateLimit: { max: 20, timeWindow: '1 minute' } },
    schema: {
      body: pedidoRequestSchema,
      response: { 201: pedidoResponseSchema, 400: erroSchema, 413: erroSchema, 429: erroSchema, 500: erroSchema }
    }
  }, async (request, reply) => {
    const result = await createOrder(request.body);

    if (!result.success) {
      return reply.code(400).send({ errors: result.errors, requestId: request.id });
    }

    return reply.code(201).send(result.pedido);
  });

  fastify.get('/pedidos/:id', {
    schema: {
      params: {
        type: 'object',
        required: ['id'],
        additionalProperties: false,
        properties: { id: { type: 'string', minLength: 1, maxLength: 64 } }
      },
      querystring: {
        type: 'object',
        required: ['email'],
        additionalProperties: false,
        properties: { email: { type: 'string', format: 'email', maxLength: 254 } }
      },
      response: { 200: pedidoPublicoSchema, 400: erroSchema, 404: erroSchema, 429: erroSchema, 500: erroSchema }
    }
  }, async (request, reply) => {
    const pedido = await getOrder(request.params.id, request.query.email);
    if (!pedido) return reply.code(404).send({ error: 'Pedido não encontrado', requestId: request.id });
    return pedido;
  });
}
