// tests/catalog.test.js
// Catálogo público: description/movement vêm do banco (mapWatch + schemas), sem DB real

import test from 'node:test';
import assert from 'node:assert/strict';
import Fastify from 'fastify';
import { mapWatch } from '../services/catalog.js';
import { relogiosResponseSchema, relogioResponseSchema } from '../schemas/relogios.js';

const row = (overrides = {}) => ({
  id: 'w1', name: 'Submariner', case_size: '40mm', price_cents: 1250000,
  image_url: 'https://example.com/w.jpg', stock: 5, featured: true,
  description: 'Caixa de aço, 300m', movement: 'Calibre 3235',
  ...overrides
});

const buildApp = (rows) => {
  const app = Fastify({ logger: false });
  app.get('/relogios', { schema: { response: { 200: relogiosResponseSchema } } },
    async () => ({ relogios: rows.map(mapWatch) }));
  app.get('/relogios/:id', { schema: { response: { 200: relogioResponseSchema } } },
    async () => mapWatch(rows[0]));
  return app;
};

test('GET /relogios retorna description e movement do banco', async () => {
  const app = buildApp([row()]);
  const res = await app.inject({ method: 'GET', url: '/relogios' });
  assert.equal(res.statusCode, 200);
  const [w] = res.json().relogios;
  assert.equal(w.description, 'Caixa de aço, 300m');
  assert.equal(w.movement, 'Calibre 3235');
  assert.equal(w.price, 1250000);
  await app.close();
});

test('relógio sem movement/description retorna null, nunca Automático', async () => {
  const sem = row();
  delete sem.movement; delete sem.description;
  const app = buildApp([sem]);
  for (const url of ['/relogios', '/relogios/w1']) {
    const res = await app.inject({ method: 'GET', url });
    assert.equal(res.statusCode, 200);
    const w = url === '/relogios' ? res.json().relogios[0] : res.json();
    assert.equal(w.movement, null);
    assert.equal(w.description, null);
  }
  await app.close();
});

test('schemas aceitam description e movement string ou null', () => {
  for (const s of [relogioResponseSchema, relogiosResponseSchema.properties.relogios.items]) {
    assert.deepEqual([...s.properties.description.type].sort(), ['null', 'string']);
    assert.deepEqual([...s.properties.movement.type].sort(), ['null', 'string']);
  }
});

test('relógio sem foto, foto vazia e sem caseSize não quebra as rotas públicas', async () => {
  for (const sem of [row({ image_url: null, case_size: null }), row({ image_url: '   ' })]) {
    const app = buildApp([sem]);
    for (const url of ['/relogios', '/relogios/w1']) {
      const res = await app.inject({ method: 'GET', url });
      assert.equal(res.statusCode, 200);
      const w = url === '/relogios' ? res.json().relogios[0] : res.json();
      assert.equal(w.imageUrl, null);
      assert.deepEqual(w.images, []);
      if (sem.case_size == null) assert.equal(w.caseSize, null);
    }
    await app.close();
  }
});

test('mapWatch ignora urls vazias nas fotos do banco', () => {
  const w = mapWatch(row({ image_url: null }), ['', '  ', 'https://example.com/1.png']);
  assert.deepEqual(w.images, ['https://example.com/1.png']);
  assert.equal(w.imageUrl, 'https://example.com/1.png');
});

test('schemas públicos aceitam imageUrl e caseSize nulos', () => {
  for (const s of [relogioResponseSchema, relogiosResponseSchema.properties.relogios.items]) {
    assert.deepEqual([...s.properties.imageUrl.type].sort(), ['null', 'string']);
    assert.deepEqual([...s.properties.caseSize.type].sort(), ['null', 'string']);
  }
});
