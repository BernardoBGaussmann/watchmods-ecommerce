// tests/catalog-active.test.js
// P1-1: inativos somem da loja, dão 404 no detalhe e não passam no checkout

import test from 'node:test';
import assert from 'node:assert/strict';
import Fastify from 'fastify';
import { getAllWatches, getWatchById, validateStock, decrementStock } from '../services/catalog.js';
import { relogiosRoutes } from '../routes/relogios.js';

const row = (id, active, overrides = {}) => ({
  id, name: `Relógio ${id}`, case_size: '40mm', price_cents: 10000,
  image_url: `https://img/${id}.png`, stock: 5, featured: false, active,
  description: null, movement: null, brand_id: null, model: null, ...overrides
});

/** Fake db que só devolve inativos se o SQL não filtrar por active. */
function fakeDb(watches) {
  const calls = [];
  const query = async (sql, params = []) => {
    const s = sql.replace(/\s+/g, ' ').trim();
    calls.push({ sql: s, params });

    if (s.startsWith('SELECT w.*')) {
      let rows = watches.filter((w) => (s.includes('w.active = true') ? w.active : true));
      if (s.includes('WHERE w.id = $1')) rows = rows.filter((w) => w.id === params[0]);
      return { rows };
    }
    if (s.startsWith('SELECT watch_id, url FROM watch_images')) return { rows: [] };
    if (s.startsWith('SELECT watch_id, block')) return { rows: [] };
    return { rows: [], rowCount: 0 };
  };
  return { query, calls };
}

const appWith = async (db) => {
  const app = Fastify({ logger: false });
  app.register(relogiosRoutes, {
    getAllWatches: () => getAllWatches({ db }),
    getWatchById: (id) => getWatchById(id, { db })
  });
  await app.ready();
  return app;
};

test('GET /relogios lista só ativos e a query filtra active', async () => {
  const db = fakeDb([row('w1', true), row('w2', false)]);
  const app = await appWith(db);
  const res = await app.inject({ method: 'GET', url: '/relogios' });

  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.json().relogios.map((w) => w.id), ['w1']);
  assert.match(db.calls[0].sql, /WHERE w\.active = true/);
  await app.close();
});

test('GET /relogios/:id de inativo responde 404 igual a inexistente', async () => {
  const db = fakeDb([row('w1', true), row('w2', false)]);
  const app = await appWith(db);

  const inativo = await app.inject({ method: 'GET', url: '/relogios/w2' });
  const inexistente = await app.inject({ method: 'GET', url: '/relogios/nao-existe' });

  assert.equal(inativo.statusCode, 404);
  assert.equal(inexistente.statusCode, 404);
  assert.deepEqual(inativo.json(), inexistente.json());
  assert.deepEqual(inativo.json(), { error: 'Relógio não encontrado' });
  await app.close();
});

test('GET /relogios/:id de ativo continua 200', async () => {
  const app = await appWith(fakeDb([row('w1', true)]));
  const res = await app.inject({ method: 'GET', url: '/relogios/w1' });
  assert.equal(res.statusCode, 200);
  assert.equal(res.json().id, 'w1');
  await app.close();
});

test('checkout rejeita item inativo sem baixar estoque nem gravar nada', async () => {
  const db = fakeDb([row('w1', true), row('w2', false)]);
  const r = await validateStock([{ id: 'w2', quantity: 1 }], { db });

  assert.equal(r.valid, false);
  assert.equal(r.watchesMap.size, 0);
  assert.match(r.errors[0], /w2/);
  assert.equal(db.calls.some((c) => /^(INSERT|UPDATE|DELETE)/.test(c.sql)), false);
});

test('baixa de estoque tem guarda active = true (corrida com desativação)', async () => {
  const sqls = [];
  const client = {
    query: async (sql) => { sqls.push(sql); return { rowCount: 0 }; },
    release() {}
  };
  const watches = new Map([['w2', { watch: { id: 'w2' }, quantity: 1 }]]);

  await assert.rejects(decrementStock(watches, client), (e) => {
    assert.equal(e.statusCode, 400);
    assert.match(e.message, /indisponível ou estoque insuficiente/);
    return true;
  });
  assert.match(sqls[0], /AND active = true/);
});
