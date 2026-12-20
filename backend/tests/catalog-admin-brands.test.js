// tests/catalog-admin-brands.test.js
// catalogAdmin com marcas: brandId+model no cadastro, nome "Marca Modelo" (mock de db espelhando pedidos.test.js)

import test from 'node:test';
import assert from 'node:assert/strict';
import { createWatch, updateWatch, listAdminWatches } from '../services/catalogAdmin.js';

function fakeDb({ relogio = null } = {}) {
  const marca = { id: 'marca-1', name: 'Rolex', slug: 'rolex', logo_url: 'data:image/svg+xml;base64,AAA' };
  const state = { relogio, auditoria: [], queries: [], images: new Map() };

  const query = async (sql, params = []) => {
    const s = sql.replace(/\s+/g, ' ').trim();
    state.queries.push({ sql: s, params });

    if (s.startsWith('SELECT * FROM brands WHERE id = $1'))
      return { rows: params[0] === marca.id ? [marca] : [] };
    if (s.startsWith('INSERT INTO watches')) {
      state.relogio = {
        id: params[0], name: params[1], description: params[2], price_cents: params[3],
        image_url: params[4], case_size: params[5], case_size_mm: params[6], case_size_mm_all: params[7], stock: params[8],
        featured: params[9], movement: params[10] ?? null, brand_id: params[11] ?? null,
        model: params[12] ?? null, active: true, updated_at: 'agora'
      };
      return { rows: [{ ...state.relogio }] };
    }
    if (s.startsWith('SELECT * FROM watches WHERE id = $1 FOR UPDATE'))
      return { rows: state.relogio ? [{ ...state.relogio }] : [] };
    if (s.startsWith('UPDATE watches SET') && s.includes('RETURNING *')) {
      for (const [, col, n] of s.matchAll(/(\w+) = \$(\d+)/g)) state.relogio[col] = params[Number(n) - 1];
      state.relogio.updated_at = 'agora';
      return { rows: [{ ...state.relogio }] };
    }
    if (s.startsWith('SELECT w.*')) {
      const r = state.relogio;
      return { rows: r ? [{ ...r, ...(r.brand_id === marca.id
        ? { b_id: marca.id, b_name: marca.name, b_slug: marca.slug, b_logo_url: marca.logo_url } : {}), total: 1 }] : [] };
    }
    if (s.startsWith('SELECT watch_id, url, position FROM watch_images')) {
      const ids = params[0] ? [params[0]] : [];
      const rows = [];
      for (const id of ids) {
        const imgs = state.images.get(id) || (state.relogio?.image_url ? [{ url: state.relogio.image_url, position: 0 }] : []);
        for (const img of imgs) rows.push({ watch_id: id, url: img.url, position: img.position });
      }
      return { rows };
    }
    if (s.startsWith('INSERT INTO admin_audit_log')) {
      state.auditoria.push({ action: params[1], after: params[5] && JSON.parse(params[5]) });
      return { rows: [], rowCount: 1 };
    }
    return { rows: [], rowCount: 0 };
  };
  return { query, state, marca };
}

const base = {
  name: 'Ignorado', priceCents: 10000, caseSize: '40mm',
  imageUrl: 'https://exemplo.com/relogio.png', stock: 2, featured: false
};
const rejeita = (promise, trecho) => assert.rejects(promise, (e) => {
  assert.equal(e.statusCode, 400);
  assert.match(e.message, trecho);
  return true;
});

test('createWatch sem brandId rejeita 400', async () => {
  await rejeita(createWatch({ ...base, model: 'Submariner' }, {}, { db: fakeDb() }), /Selecione a marca/);
});

test('createWatch sem model rejeita 400', async () => {
  await rejeita(createWatch({ ...base, brandId: 'marca-1' }, {}, { db: fakeDb() }), /Informe o modelo/);
});

test('createWatch com brandId+model grava "Marca Modelo" nas colunas brand_id/model', async () => {
  const db = fakeDb();
  const r = await createWatch({ ...base, brandId: 'marca-1', model: '  Submariner  ' }, {}, { db });

  assert.equal(r.name, 'Rolex Submariner');
  assert.equal(r.brandId, 'marca-1');
  assert.equal(r.model, 'Submariner');
  assert.equal(db.state.relogio.brand_id, 'marca-1');
  assert.equal(db.state.relogio.model, 'Submariner');
  assert.deepEqual(r.brand, { id: 'marca-1', name: 'Rolex', slug: 'rolex', logoUrl: 'data:image/svg+xml;base64,AAA' });
  const insert = db.state.queries.find(q => q.sql.startsWith('INSERT INTO watches'));
  assert.match(insert.sql, /brand_id, model/);
  assert.equal(insert.params[1], 'Rolex Submariner');
});

test('createWatch com marca inexistente rejeita 400 Marca não encontrada', async () => {
  await rejeita(createWatch({ ...base, brandId: 'marca-x', model: 'Submariner' }, {}, { db: fakeDb() }), /Marca não encontrada/);
});

test('updateWatch só de preço (sem brandId/model) não exige marca, nem em relógio legado', async () => {
  const db = fakeDb({ relogio: { id: 'w1', name: 'Legado Antigo', price_cents: 100, stock: 2, brand_id: null, model: null, active: true } });
  const r = await updateWatch('w1', { priceCents: 25000 }, {}, { db });

  assert.equal(r.priceCents, 25000);
  assert.equal(r.name, 'Legado Antigo');
  assert.equal(db.state.relogio.brand_id, null);
});

test('updateWatch só de model em legado sem marca rejeita 400', async () => {
  const db = fakeDb({ relogio: { id: 'w1', name: 'Legado Antigo', price_cents: 100, stock: 2, brand_id: null, model: null, active: true } });
  await rejeita(updateWatch('w1', { model: 'Novo' }, {}, { db }), /Selecione a marca/);
});

test('updateWatch de model com marca remonta o nome', async () => {
  const db = fakeDb({ relogio: { id: 'w1', name: 'Rolex Antigo', price_cents: 100, stock: 2, brand_id: 'marca-1', model: 'Antigo', active: true } });
  const r = await updateWatch('w1', { model: 'Novo Modelo' }, {}, { db });

  assert.equal(r.name, 'Rolex Novo Modelo');
  assert.equal(r.model, 'Novo Modelo');
  assert.equal(db.state.relogio.brand_id, 'marca-1');
});

test('listAdminWatches expõe brandId, model e brand via JOIN', async () => {
  const db = fakeDb({ relogio: { id: 'w1', name: 'Rolex Submariner', price_cents: 100, stock: 2, brand_id: 'marca-1', model: 'Submariner', active: true } });
  const r = await listAdminWatches({}, { db });

  assert.equal(r.relogios[0].brandId, 'marca-1');
  assert.equal(r.relogios[0].model, 'Submariner');
  assert.deepEqual(r.relogios[0].brand, { id: 'marca-1', name: 'Rolex', slug: 'rolex', logoUrl: 'data:image/svg+xml;base64,AAA' });
});
