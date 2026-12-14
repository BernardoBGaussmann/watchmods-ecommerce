// O schema público precisa declarar brandId/model/brand, senão o Fastify
// (fast-json-stringify) remove os campos da resposta e a vitrine nunca vê a marca.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import Fastify from 'fastify';
import { relogiosResponseSchema, relogioResponseSchema } from '../schemas/relogios.js';

const relogio = {
  id: '1', name: 'Mido Commander', caseSize: '40mm', price: 100, imageUrl: 'https://x/img.png',
  stock: 1, featured: false, description: null, movement: null,
  brandId: 'b1', model: 'Commander',
  brand: { id: 'b1', name: 'Mido', slug: 'mido', logoUrl: 'data:image/svg+xml;base64,PHN2Zz4=' }
};

test('resposta pública mantém brandId, model e brand (com e sem logo)', async () => {
  const app = Fastify();
  app.get('/lista', { schema: { response: { 200: relogiosResponseSchema } } },
    async () => ({ relogios: [relogio, { ...relogio, id: '2', brandId: null, model: null, brand: null }] }));
  app.get('/um', { schema: { response: { 200: relogioResponseSchema } } }, async () => relogio);

  const lista = await app.inject('/lista');
  assert.equal(lista.statusCode, 200);
  const [comMarca, semMarca] = lista.json().relogios;
  assert.equal(comMarca.brand.name, 'Mido');
  assert.equal(comMarca.model, 'Commander');
  assert.equal(comMarca.brandId, 'b1');
  assert.equal(semMarca.brand, null);

  const um = await app.inject('/um');
  assert.equal(um.json().brand.slug, 'mido');
  await app.close();
});
