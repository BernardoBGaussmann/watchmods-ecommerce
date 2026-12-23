// tests/marcas-public.test.js
// GET /marcas público: contrato consumido por /marcas e /marca/:slug no front

import test from 'node:test';
import assert from 'node:assert/strict';
import Fastify from 'fastify';
import { marcasRoutes } from '../routes/marcas.js';

const appWith = async (listBrands) => {
  const app = Fastify({ logger: false });
  app.register(marcasRoutes, { listBrands });
  await app.ready();
  return app;
};

test('GET /marcas devolve { marcas: [{ id, name, slug, logoUrl, description, watchCount }] }', async () => {
  const marcas = [
    { id: 'b1', name: 'Brew', slug: 'brew', logoUrl: null, description: null, watchCount: 0 },
    { id: 'b2', name: 'Seiko', slug: 'seiko', logoUrl: 'https://x/logo.svg', description: 'Tradição japonesa', watchCount: 4 }
  ];
  const app = await appWith(async () => marcas);
  const res = await app.inject({ method: 'GET', url: '/marcas' });

  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.json(), { marcas });
  await app.close();
});

test('GET /marcas responde 500 quando a listagem falha (erro não vira 200 vazio)', async () => {
  const app = await appWith(async () => { throw new Error('db fora'); });
  const res = await app.inject({ method: 'GET', url: '/marcas' });

  assert.equal(res.statusCode, 500);
  await app.close();
});
