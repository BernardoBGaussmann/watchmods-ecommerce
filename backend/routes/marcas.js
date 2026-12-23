// routes/marcas.js
// Rota pública GET /marcas (sem guard admin) para /marcas e /marca/:slug

import { listBrands as listarPadrao } from '../services/brands.js';
import { marcasListaSchema } from '../schemas/admin.js';

// deps injetáveis só para teste; em produção vale o service real
export async function marcasRoutes(fastify, { listBrands = listarPadrao } = {}) {
  fastify.get('/marcas', {
    schema: { response: { 200: marcasListaSchema } }
  }, async () => ({ marcas: await listBrands() }));
}
