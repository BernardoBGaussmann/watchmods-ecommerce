// tests/watch-delete.test.js
// Exclusão definitiva: só inativo, sem pedidos e sem movimentações; auditoria + storage

import test from 'node:test';
import assert from 'node:assert/strict';
import Fastify from 'fastify';
import { deleteWatch, listAdminWatches } from '../services/catalogAdmin.js';
import { adminRoutes } from '../routes/admin.js';
import { errorHandler } from '../server.js';

const relogio = (overrides = {}) => ({
  id: 'w1', name: 'Rolex Submariner', description: 'Aço', price_cents: 10000,
  image_url: 'https://proj.supabase.co/storage/v1/object/public/fotos/capa.png',
  case_size: '40mm', stock: 2, featured: false, active: false, updated_at: 'agora',
  brand_id: null, model: 'Submariner', ...overrides
});

function fakeDb({
  watch = relogio(), hasOrders = false, hasMovements = false,
  images = [], specs = [], listRows = []
} = {}) {
  const state = { watch, deleted: false, auditoria: [], calls: [] };

  const query = async (sql, params = []) => {
    const s = sql.replace(/\s+/g, ' ').trim();
    state.calls.push({ sql: s, params });

    if (s.startsWith('SELECT * FROM watches WHERE id = $1 FOR UPDATE'))
      return { rows: state.watch ? [{ ...state.watch }] : [] };
    if (s.startsWith('SELECT EXISTS'))
      return { rows: [{ has_orders: hasOrders, has_movements: hasMovements }] };
    if (s.startsWith('SELECT watch_id, url FROM watch_images')) {
      const id = Array.isArray(params[0]) ? params[0][0] : params[0];
      return { rows: images.map((url) => ({ watch_id: id, url })) };
    }
    if (s.startsWith('SELECT watch_id, block'))
      return { rows: specs };
    if (s.startsWith('SELECT email FROM auth.users'))
      return { rows: [{ email: 'admin@watchmods.test' }] };
    if (s.startsWith('DELETE FROM watches')) {
      state.deleted = true;
      state.watch = null;
      return { rowCount: 1 };
    }
    if (s.startsWith('INSERT INTO admin_audit_log')) {
      state.auditoria.push({
        adminUserId: params[0], action: params[1], entityType: params[2], entityId: params[3],
        before: params[4] && JSON.parse(params[4]), after: params[5] && JSON.parse(params[5])
      });
      return { rowCount: 1 };
    }
    if (s.startsWith('SELECT w.*')) return { rows: listRows };
    return { rows: [], rowCount: 0 };
  };

  return { query, state };
}

const rejeita = (promise, statusCode, trecho) => assert.rejects(promise, (e) => {
  assert.equal(e.statusCode, statusCode);
  if (trecho) assert.match(e.message, trecho);
  return true;
});

test('recusa excluir relógio ativo', async () => {
  const db = fakeDb({ watch: relogio({ active: true }) });
  const removeImages = async () => { throw new Error('não deveria chamar'); };

  await rejeita(deleteWatch('w1', {}, { db, removeImages }), 409, /ativo/);
  assert.equal(db.state.deleted, false);
  assert.equal(db.state.auditoria.length, 0);
});

test('recusa excluir relógio com pedidos vinculados', async () => {
  const db = fakeDb({ hasOrders: true });
  await rejeita(deleteWatch('w1', {}, { db, removeImages: async () => ({}) }), 409, /pedidos/);
  assert.equal(db.state.deleted, false);
});

test('recusa excluir relógio com movimentações de estoque', async () => {
  const db = fakeDb({ hasMovements: true });
  await rejeita(deleteWatch('w1', {}, { db, removeImages: async () => ({}) }), 409, /movimentações/);
  assert.equal(db.state.deleted, false);
});

test('relógio inexistente responde 404', async () => {
  const db = fakeDb({ watch: null });
  await rejeita(deleteWatch('sumiu', {}, { db, removeImages: async () => ({}) }), 404, /não encontrado/);
});

test('sucesso: apaga, audita snapshot e limpa as fotos do storage', async () => {
  const fotos = [
    'https://proj.supabase.co/storage/v1/object/public/fotos/capa.png',
    'https://proj.supabase.co/storage/v1/object/public/fotos/2.png'
  ];
  const db = fakeDb({ images: fotos, specs: [{ watch_id: 'w1', block: 'GERAL', label: 'Ano', value: '2020', position: 0 }] });
  const chamadas = [];
  const removeImages = async (urls) => { chamadas.push(urls); return { removed: urls.length, failed: 0, skipped: 0 }; };

  const r = await deleteWatch('w1', { adminUserId: 'adm-1', ip: '127.0.0.1' }, { db, removeImages });

  assert.deepEqual(r, { id: 'w1', excluido: true, imagensRemovidas: 2, imagensComFalha: 0 });
  assert.equal(db.state.deleted, true);
  assert.deepEqual(chamadas, [fotos]);

  const evento = db.state.auditoria[0];
  assert.equal(evento.action, 'relogio.excluir');
  assert.equal(evento.entityType, 'watch');
  assert.equal(evento.entityId, 'w1'); // entity_id é texto
  assert.equal(evento.before.name, 'Rolex Submariner');
  assert.equal(evento.before.active, false);
  assert.deepEqual(evento.before.images, fotos);
  assert.equal(evento.before.adminEmail, 'admin@watchmods.test');
});

test('falha do storage não desfaz a exclusão nem a auditoria', async () => {
  const db = fakeDb({ images: ['https://proj.supabase.co/storage/v1/object/public/fotos/capa.png'] });
  const removeImages = async () => { throw new Error('bucket fora do ar'); };

  const r = await deleteWatch('w1', {}, { db, removeImages });

  assert.equal(r.excluido, true);
  assert.equal(r.imagensRemovidas, 0);
  assert.equal(r.imagensComFalha, 1);
  assert.equal(db.state.deleted, true);
  assert.equal(db.state.auditoria[0].action, 'relogio.excluir');
});

test('listAdminWatches expõe podeExcluir vindo da query única (sem N+1)', async () => {
  const db = fakeDb({
    listRows: [
      { ...relogio({ id: 'w1' }), pode_excluir: true, total: 2 },
      { ...relogio({ id: 'w2', active: true }), pode_excluir: false, total: 2 }
    ]
  });

  const r = await listAdminWatches({ includeInactive: true }, { db });

  assert.equal(r.relogios[0].podeExcluir, true);
  assert.equal(r.relogios[1].podeExcluir, false);
  const principal = db.state.calls.find((c) => c.sql.startsWith('SELECT w.*'));
  assert.match(principal.sql, /EXISTS \(SELECT 1 FROM order_items/);
  assert.match(principal.sql, /EXISTS \(SELECT 1 FROM stock_movements/);
});

test('DELETE /admin/relogios/:id responde 200 no sucesso e 409 quando bloqueado', async () => {
  const app = Fastify({ logger: false });
  app.register(adminRoutes, {
    requireAdmin: async () => ({ userId: 'adm-1', role: 'superadmin', active: true }),
    deleteWatch: async (id) => {
      if (id === 'ativo') {
        throw Object.assign(new Error('Relógio ativo não pode ser excluído. Desative-o antes.'), { statusCode: 409 });
      }
      return { id, excluido: true, imagensRemovidas: 1, imagensComFalha: 0 };
    }
  });
  app.setErrorHandler(errorHandler);
  await app.ready();

  const ok = await app.inject({ method: 'DELETE', url: '/admin/relogios/w1' });
  assert.equal(ok.statusCode, 200);
  assert.deepEqual(ok.json(), { id: 'w1', excluido: true, imagensRemovidas: 1, imagensComFalha: 0 });

  const bloqueado = await app.inject({ method: 'DELETE', url: '/admin/relogios/ativo' });
  assert.equal(bloqueado.statusCode, 409);
  assert.match(bloqueado.json().error, /ativo/);
  await app.close();
});
