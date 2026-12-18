// routes/relogios.js
// Rotas GET /relogios e GET /relogios/:id

import { getAllWatches as listarPadrao, getWatchById as buscarPadrao } from '../services/catalog.js';
import { relogiosResponseSchema, relogioResponseSchema } from '../schemas/relogios.js';

// deps injetáveis só para teste; em produção valem os services reais
export async function relogiosRoutes(fastify, {
  getAllWatches = listarPadrao,
  getWatchById = buscarPadrao
} = {}) {
  fastify.get('/relogios', {
    schema: {
      response: { 200: relogiosResponseSchema }
    }
  }, async () => {
    const relogios = await getAllWatches();
    return { relogios };
  });

  fastify.get('/relogios/:id', {
    schema: {
      response: { 200: relogioResponseSchema, 404: { type: 'object', properties: { error: { type: 'string' } } } }
    }
  }, async (request, reply) => {
    const { id } = request.params;
    const watch = await getWatchById(id);
    if (!watch) {
      return reply.code(404).send({ error: 'Relógio não encontrado' });
    }
    return watch;
  });
}
