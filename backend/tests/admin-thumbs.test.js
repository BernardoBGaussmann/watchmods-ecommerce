// tests/admin-thumbs.test.js
// Miniaturas no painel: dashboard, pedidos (lista/detalhe) e auditoria em lote

import test from 'node:test';
import assert from 'node:assert/strict';
import { listAdminOrders, getAdminOrder, getAdminDashboard, listAudit } from '../services/admin.js';
import {
  dashboardSchema, pedidosListaSchema, pedidoDetalheSchema, auditListaSchema, relogioEnvelopeSchema
} from '../schemas/admin.js';

/** Banco fake mínimo para as queries de leitura do painel. */
function fakeDb(state = {}) {
  const calls = [];
  const query = async (sql, params = []) => {
    const s = sql.replace(/\s+/g, ' ').trim();
    calls.push(s);

    if (s.startsWith('SELECT o.public_id, o.status')) return { rows: state.pedidos ?? [] };
    if (s.startsWith('SELECT COUNT(*) FILTER')) {
      return { rows: [state.cards ?? { aguardandoPagamento: 0, pagos: 0, canceladosOuDevolvidos: 0 }] };
    }
    if (s.startsWith('SELECT COUNT(*)::int AS n FROM watches')) return { rows: [{ n: state.estoqueBaixo ?? 0 }] };
    if (s.startsWith('SELECT o.public_id AS "pedidoId"')) return { rows: state.pedidosAguardando ?? [] };
    if (s.startsWith('SELECT w.id, w.name, w.stock')) return { rows: state.relogiosBaixo ?? [] };
    if (s.startsWith('SELECT * FROM orders WHERE public_id')) return { rows: state.pedido ? [state.pedido] : [] };
    if (s.startsWith('SELECT oi.watch_id AS id')) return { rows: state.itens ?? [] };
    if (s.startsWith('SELECT de_status AS de')) return { rows: state.historico ?? [] };
    if (s.startsWith('SELECT *, COUNT(*) OVER()::int AS total FROM admin_audit_log'))
      return { rows: state.auditoria ?? [] };
    if (s.startsWith('SELECT w.id, ARRAY_AGG')) {
      const ids = params[0];
      return { rows: ids.filter(id => state.watchImages?.[id]).map(id => ({ id, images: state.watchImages[id] })) };
    }
    if (s.startsWith('SELECT o.public_id::text AS public_id')) {
      const ids = params[0];
      return { rows: ids.filter(id => state.orderImages?.[id]).map(id => ({ public_id: id, images: state.orderImages[id] })) };
    }
    return { rows: [], rowCount: 0 };
  };
  return { query, calls };
}

test('listAdminOrders expõe images únicas e [] quando o pedido não tem foto', async () => {
  const db = fakeDb({
    pedidos: [
      { public_id: 'p1', status: 'pago', total_cents: 100, criado_em: 'x', cliente_nome: 'Ana', itens: 2, relogios: 'A, B', images: ['a.png', 'b.png', 'a.png'], total: 2 },
      { public_id: 'p2', status: 'pago', total_cents: 100, criado_em: 'y', cliente_nome: null, itens: 0, relogios: null, images: null, total: 2 }
    ]
  });

  const r = await listAdminOrders({}, { db });
  assert.deepEqual(r.pedidos[0].images, ['a.png', 'b.png']);
  assert.deepEqual(r.pedidos[1].images, []);
  assert.equal(r.pedidos[1].relogios, '—');
  assert.equal(db.calls.length, 1); // uma query para a página inteira
});

test('getAdminOrder devolve imageUrl por item (null quando removido/sem foto)', async () => {
  const db = fakeDb({
    pedido: { id: 'ped-1', public_id: 'p1', status: 'pago', total_cents: 200 },
    itens: [
      { id: 'w1', name: 'A', quantity: 1, precoUnitario: 100, totalItem: 100, imageUrl: 'https://a/1.png' },
      { id: 'w2', name: null, quantity: 1, precoUnitario: 100, totalItem: 100, imageUrl: null }
    ]
  });

  const r = await getAdminOrder('p1', { db });
  assert.equal(r.itens[0].imageUrl, 'https://a/1.png');
  assert.equal(r.itens[1].imageUrl, null);
  assert.equal(db.calls.length, 3); // pedido + itens + histórico, sem N+1
});

test('getAdminDashboard inclui miniatura do relógio e images do pedido', async () => {
  const db = fakeDb({
    cards: { aguardandoPagamento: 1, pagos: 0, canceladosOuDevolvidos: 0 },
    estoqueBaixo: 1,
    pedidosAguardando: [{ pedidoId: 'p1', clienteNome: 'Ana', total: 100, criadoEm: 'x', images: ['a.png', 'b.png', 'a.png'] }],
    relogiosBaixo: [{ id: 'w1', name: 'A', stock: 1, imageUrl: null }]
  });

  const r = await getAdminDashboard({ db });
  assert.deepEqual(r.precisaAcao.pedidosAguardando[0].images, ['a.png', 'b.png']);
  assert.equal(r.precisaAcao.relogiosEstoqueBaixo[0].imageUrl, null);
  assert.equal(r.cards.estoqueBaixo, 1);
  assert.equal(db.calls.length, 4); // cards + estoque + pedidos + relógios
});

test('listAudit enriquece relógio/pedido em lote e zera entidade removida', async () => {
  const evento = (id, entity_type, entity_id) => ({
    id, admin_user_id: 'adm-1', action: `${entity_type}.x`, entity_type, entity_id,
    before: null, after: null, ip: null, user_agent: null, created_at: 'agora', total: 3
  });
  const db = fakeDb({
    auditoria: [
      evento(3, 'order', 'p1'),
      evento(2, 'watch', 'w1'),
      evento(1, 'watch', 'w-removido')
    ],
    watchImages: { w1: ['https://w1.png'] },
    orderImages: { p1: ['https://p1-a.png', 'https://p1-b.png'] }
  });

  const r = await listAudit({}, { db });
  assert.equal(r.eventos[0].imageUrl, 'https://p1-a.png');
  assert.deepEqual(r.eventos[0].images, ['https://p1-a.png', 'https://p1-b.png']);
  assert.equal(r.eventos[1].imageUrl, 'https://w1.png');
  assert.equal(r.eventos[2].imageUrl, null);
  assert.deepEqual(r.eventos[2].images, []);

  const enriquecimento = db.calls.filter(c => c.startsWith('SELECT w.id, ARRAY_AGG') || c.startsWith('SELECT o.public_id::text AS public_id'));
  assert.equal(enriquecimento.length, 2); // 2 queries por página, não uma por evento
});

test('schemas admin declaram miniaturas e imageUrl nullable', () => {
  assert.deepEqual([...relogioEnvelopeSchema.properties.relogio.properties.imageUrl.type].sort(), ['null', 'string']);

  const lista = pedidosListaSchema.properties.pedidos.items.properties;
  assert.equal(lista.images.type, 'array');

  const item = pedidoDetalheSchema.properties.itens.items.properties.imageUrl;
  assert.deepEqual([...item.type].sort(), ['null', 'string']);

  const acao = dashboardSchema.properties.precisaAcao.properties;
  assert.equal(acao.pedidosAguardando.items.properties.images.type, 'array');
  assert.deepEqual([...acao.relogiosEstoqueBaixo.items.properties.imageUrl.type].sort(), ['null', 'string']);

  assert.equal(auditListaSchema.properties.eventos.items.properties.images.type, 'array');
});
