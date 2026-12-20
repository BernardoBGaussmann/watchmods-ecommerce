// tests/catalog-admin-images.test.js
// catalogAdmin com fotos múltiplas: images array, capa sincronizada, validação

import test from 'node:test';
import assert from 'node:assert/strict';
import { createWatch, updateWatch, listAdminWatches, adjustStock, validarRelogio } from '../services/catalogAdmin.js';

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
    if (s.startsWith('UPDATE watches SET stock = stock +')) {
      if (!state.relogio) return { rows: [] };
      state.relogio.stock += params[1];
      return { rows: [{ ...state.relogio }] };
    }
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
    if (s.startsWith('INSERT INTO admin_audit_log')) {
      state.auditoria.push({ action: params[1], after: params[5] && JSON.parse(params[5]) });
      return { rows: [], rowCount: 1 };
    }
    if (s.startsWith('SELECT watch_id, url FROM watch_images')) {
      const ids = Array.isArray(params[0]) ? params[0] : (params[0] ? [params[0]] : []);
      const rows = [];
      for (const id of ids) {
        const imgs = state.images.get(id) || (state.relogio?.image_url ? [{ url: state.relogio.image_url, position: 0 }] : []);
        for (const img of imgs) rows.push({ watch_id: id, url: img.url });
      }
      return { rows };
    }
    if (s.startsWith('DELETE FROM watch_images')) {
      // substituirImages faz DELETE + INSERT
      state.images.delete(params[0]);
      return { rows: [], rowCount: 1 };
    }
    if (s.startsWith('INSERT INTO watch_images')) {
      // params: [watch_id, url, position]...
      const watchId = params[0];
      const imgs = [];
      for (let i = 1; i < params.length; i += 3) {
        imgs.push({ url: params[i], position: params[i + 1] });
      }
      state.images.set(watchId, imgs);
      return { rows: [], rowCount: imgs.length };
    }
    if (s.startsWith('INSERT INTO stock_movements')) {
      return { rows: [{ watch_id: params[0], delta: params[1], motivo: params[2], admin_user_id: params[3], created_at: 'agora' }] };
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

test('createWatch com images grava primeira como capa e lista completa', async () => {
  const db = fakeDb();
  const r = await createWatch({
    ...base, brandId: 'marca-1', model: 'Submariner',
    images: ['https://a.com/1.png', 'https://b.com/2.png', 'data:image/png;base64,AAA']
  }, {}, { db });

  assert.equal(r.imageUrl, 'https://a.com/1.png');
  assert.deepEqual(r.images, ['https://a.com/1.png', 'https://b.com/2.png', 'data:image/png;base64,AAA']);
  const insert = db.state.queries.find(q => q.sql.startsWith('INSERT INTO watches'));
  assert.equal(insert.params[4], 'https://a.com/1.png');
  const insertImgs = db.state.queries.filter(q => q.sql.startsWith('INSERT INTO watch_images'));
  // substituirImages faz 1 INSERT por imagem
  assert.equal(insertImgs.length, 3);
  assert.equal(insertImgs[0].params[2], 0); // position 0
  assert.equal(insertImgs[1].params[2], 1); // position 1
  assert.equal(insertImgs[2].params[2], 2); // position 2
});

test('createWatch só com imageUrl legado grava lista de 1', async () => {
  const db = fakeDb();
  const r = await createWatch({ ...base, brandId: 'marca-1', model: 'Submariner' }, {}, { db });

  assert.equal(r.imageUrl, 'https://exemplo.com/relogio.png');
  assert.deepEqual(r.images, ['https://exemplo.com/relogio.png']);
});

test('createWatch sem foto rejeita 400', async () => {
  await rejeita(createWatch({ ...base, brandId: 'marca-1', model: 'Sub', imageUrl: undefined }, {}, { db: fakeDb() }), /Adicione pelo menos uma foto/);
});

test('createWatch com images vazia/só brancos rejeita 400', async () => {
  await rejeita(createWatch({ ...base, brandId: 'marca-1', model: 'Sub', images: ['', '  '] }, {}, { db: fakeDb() }), /Adicione pelo menos uma foto/);
});

test('updateWatch com images substitui e sincroniza capa', async () => {
  const db = fakeDb({ relogio: { id: 'w1', name: 'Rolex Submariner', price_cents: 100, stock: 2, brand_id: 'marca-1', model: 'Submariner', active: true, image_url: 'https://old.com/capa.png' } });
  // mockar imagens existentes
  db.state.images.set('w1', [{ url: 'https://old.com/capa.png', position: 0 }, { url: 'https://old.com/2.png', position: 1 }]);

  const r = await updateWatch('w1', {
    images: ['https://nova.com/1.png', 'https://nova.com/2.png']
  }, {}, { db });

  assert.equal(r.imageUrl, 'https://nova.com/1.png');
  assert.deepEqual(r.images, ['https://nova.com/1.png', 'https://nova.com/2.png']);
  const update = db.state.queries.find(q => q.sql.startsWith('UPDATE watches SET') && q.sql.includes('image_url'));
  assert.ok(update, 'UPDATE com image_url');
  assert.equal(update.params[update.params.length - 1], 'https://nova.com/1.png');
});

test('updateWatch com images vazia rejeita 400', async () => {
  const db = fakeDb({ relogio: { id: 'w1', name: 'Rolex Submariner', price_cents: 100, stock: 2, brand_id: 'marca-1', model: 'Submariner', active: true } });
  await rejeita(updateWatch('w1', { images: [] }, {}, { db }), /O relógio precisa de pelo menos uma foto/);
});

test('updateWatch sem images nem imageUrl mantém fotos (sem DELETE em watch_images)', async () => {
  const db = fakeDb({ relogio: { id: 'w1', name: 'Rolex Submariner', price_cents: 100, stock: 2, brand_id: 'marca-1', model: 'Submariner', active: true, image_url: 'https://old.com/capa.png' } });
  db.state.images.set('w1', [{ url: 'https://old.com/capa.png', position: 0 }, { url: 'https://old.com/2.png', position: 1 }]);

  const r = await updateWatch('w1', { priceCents: 25000 }, {}, { db });

  assert.equal(r.priceCents, 25000);
  assert.deepEqual(r.images, ['https://old.com/capa.png', 'https://old.com/2.png']);
  const deletes = db.state.queries.filter(q => q.sql.startsWith('DELETE FROM watch_images'));
  assert.equal(deletes.length, 0, 'não deve deletar imagens ao atualizar só preço');
});

test('updateWatch só imageUrl vira lista de 1', async () => {
  const db = fakeDb({ relogio: { id: 'w1', name: 'Rolex Submariner', price_cents: 100, stock: 2, brand_id: 'marca-1', model: 'Submariner', active: true, image_url: 'https://old.com/capa.png' } });
  db.state.images.set('w1', [{ url: 'https://old.com/capa.png', position: 0 }, { url: 'https://old.com/2.png', position: 1 }]);

  const r = await updateWatch('w1', { imageUrl: 'https://nova.com/unica.png' }, {}, { db });

  assert.equal(r.imageUrl, 'https://nova.com/unica.png');
  assert.deepEqual(r.images, ['https://nova.com/unica.png']);
});

test('updateWatch com images+imageUrl (payload do front) não duplica image_url no UPDATE', async () => {
  const db = fakeDb({ relogio: { id: 'w1', name: 'Rolex Submariner', price_cents: 100, stock: 2, brand_id: 'marca-1', model: 'Submariner', active: true, image_url: 'https://old.com/capa.png' } });
  db.state.images.set('w1', [{ url: 'https://old.com/capa.png', position: 0 }]);

  const r = await updateWatch('w1', {
    name: 'Rolex Submariner', priceCents: 100, caseSize: '40mm', stock: 2, featured: false,
    brandId: 'marca-1', model: 'Submariner',
    images: ['https://nova.com/1.png', 'https://nova.com/2.png'], imageUrl: 'https://nova.com/1.png'
  }, {}, { db });

  assert.equal(r.imageUrl, 'https://nova.com/1.png');
  assert.deepEqual(r.images, ['https://nova.com/1.png', 'https://nova.com/2.png']);
  const update = db.state.queries.find(q => q.sql.startsWith('UPDATE watches SET'));
  assert.ok(update, 'UPDATE emitido');
  assert.equal((update.sql.match(/image_url =/g) ?? []).length, 1, 'image_url uma só vez no SET (Postgres rejeita duplicado)');
});

test('validarRelogio rejeita ftp em images', () => {
  const erros = validarRelogio({ ...base, brandId: 'marca-1', model: 'Sub', images: ['ftp://invalido.com/img.png'] });
  assert.match(erros.join('; '), /Foto inválida/);
});

test('listAdminWatches expõe images da página (1 query via listarImages)', async () => {
  const db = fakeDb({ relogio: { id: 'w1', name: 'Rolex Submariner', price_cents: 100, stock: 2, brand_id: 'marca-1', model: 'Submariner', active: true, image_url: 'https://capa.com/1.png' } });
  db.state.images.set('w1', [{ url: 'https://capa.com/1.png', position: 0 }, { url: 'https://capa.com/2.png', position: 1 }]);

  const r = await listAdminWatches({}, { db });

  assert.deepEqual(r.relogios[0].images, ['https://capa.com/1.png', 'https://capa.com/2.png']);
  // conferir que listarImages foi chamado (SELECT watch_id, url FROM watch_images)
  const listar = db.state.queries.find(q => q.sql.startsWith('SELECT watch_id, url FROM watch_images'));
  assert.ok(listar, 'deve chamar listarImages');
});

test('adjustStock retorna relógio com images', async () => {
  const db = fakeDb({ relogio: { id: 'w1', name: 'Rolex Submariner', price_cents: 100, stock: 2, brand_id: 'marca-1', model: 'Submariner', active: true, image_url: 'https://capa.com/1.png' } });
  db.state.images.set('w1', [{ url: 'https://capa.com/1.png', position: 0 }, { url: 'https://capa.com/2.png', position: 1 }]);

  const r = await adjustStock('w1', { delta: 1, motivo: 'reposicao' }, { db });

  assert.equal(r.relogio.stock, 3);
  assert.deepEqual(r.relogio.images, ['https://capa.com/1.png', 'https://capa.com/2.png']);
});