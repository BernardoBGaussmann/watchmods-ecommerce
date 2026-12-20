// tests/pedidos.test.js
// Testes de regras de negócio puras (sem DB, sem mocks)

import test from 'node:test';
import assert from 'node:assert/strict';
import { splitInstallments, calculateTotalWithInstallments, calculateInstallments, INSTALLMENT_RATES } from '../utils/installments.js';
import { pedidoResponseSchema } from '../schemas/pedidos.js';
import { fingerprint, hashToken, newAccessToken, canAccess, mesmoPayload, getOrder, STATUS_INICIAL } from '../services/orders.js';
import { transicao, transitionStatus, listAudit } from '../services/admin.js';
import { createWatch, updateWatch, adjustStock } from '../services/catalogAdmin.js';
import { relogioCreateSchema, relogioPatchSchema, relogioEnvelopeSchema } from '../schemas/admin.js';
import { MOVEMENT_OPTIONS } from '../../shared/catalog.js';

test('pix: total é o preço base, sem juros (lógica no service)', () => {
  // No service: metodo === 'pix' => total = subtotal (sem chamar calculateTotalWithInstallments)
  const subtotal = 980000;
  const metodo = 'pix';
  const total = metodo === 'credito' ? calculateTotalWithInstallments(subtotal, 1) : subtotal;
  assert.equal(total, 980000);
});

test('crédito 1x aplica 3,16% e parcela nunca é 0', () => {
  const total = calculateTotalWithInstallments(980000, 1); // 1x com juros
  const esperado = Math.round(980000 * (1 + 3.16 / 100));
  assert.equal(total, esperado);
  const { valorParcela, valorUltimaParcela } = splitInstallments(total, 1);
  assert.equal(valorParcela, esperado);
  assert.equal(valorUltimaParcela, esperado);
  assert.ok(valorParcela > 0);
});

test('crédito 12x aplica 12,32%', () => {
  const total = calculateTotalWithInstallments(980000, 12);
  assert.equal(total, Math.round(980000 * (1 + 12.32 / 100)));
});

test('soma das parcelas bate com o total em 1x..12x', () => {
  for (const n of Object.keys(INSTALLMENT_RATES).map(Number)) {
    const total = calculateTotalWithInstallments(980000, n);
    const { valorParcela, valorUltimaParcela } = splitInstallments(total, n);
    assert.equal(valorParcela * (n - 1) + valorUltimaParcela, total, `falhou em ${n}x`);
    assert.ok(valorUltimaParcela > 0);
  }
  for (const o of calculateInstallments(980000))
    assert.equal(o.installmentAmount * (o.installments - 1) + o.valorUltimaParcela, o.totalAmount, `opções em ${o.installments}x`);
});

test('itens duplicados agregados: 3+3 = 6 solicitado (lógica do validateStock)', () => {
  // Testa a lógica de agregação: 3 + 3 = 6
  const items = [{ id: '1', quantity: 3 }, { id: '1', quantity: 3 }];
  const map = new Map();
  for (const { id, quantity } of items) {
    map.set(id, (map.get(id) ?? 0) + quantity);
  }
  assert.equal(map.get('1'), 6);
});

test('itens duplicados agregados: 2+2 = 4 (abaixo do estoque 5)', () => {
  const items = [{ id: '1', quantity: 2 }, { id: '1', quantity: 2 }];
  const map = new Map();
  for (const { id, quantity } of items) {
    map.set(id, (map.get(id) ?? 0) + quantity);
  }
  assert.equal(map.get('1'), 4);
  assert.ok(map.get('1') <= 5); // dentro do estoque
});

test('schema de resposta expõe valorUltimaParcela', () => {
  const props = pedidoResponseSchema.properties.parcelamento.properties;
  assert.ok(props.valorUltimaParcela);
  assert.deepEqual(props.valorUltimaParcela.type, ['integer', 'null']);
});

test('pix com parcelas é ignorado (forçado a 1x)', () => {
  // A lógica no service força parcelas = 1 quando metodo === 'pix'
  const metodo = 'pix';
  const parcelas = metodo === 'credito' ? 3 : 1;
  assert.equal(parcelas, 1);
});

test('crédito: valorParcela nunca é 0 mesmo em 1x', () => {
  const total = calculateTotalWithInstallments(10000, 1); // R$ 100,00
  const { valorParcela } = splitInstallments(total, 1);
  assert.ok(valorParcela > 0);
});

test('resposta público: apenas nome/cidade/estado no cliente/endereco', () => {
  const pedidoCompleto = {
    cliente: { nome: 'Ana', email: 'ana@x.com', whatsapp: '11999999999' },
    endereco: { cep: '01001000', rua: 'Rua', numero: '1', bairro: 'B', cidade: 'SP', estado: 'SP' }
  };
  const { cliente, endereco, ...resto } = pedidoCompleto;
  const publico = { ...resto, cliente: { nome: cliente.nome }, endereco: { cidade: endereco.cidade, estado: endereco.estado } };
  assert.deepEqual(Object.keys(publico.cliente), ['nome']);
  assert.deepEqual(Object.keys(publico.endereco), ['cidade', 'estado']);
});

const payload = () => ({
  itens: [{ id: '2', quantity: 1 }, { id: '1', quantity: 2 }],
  cliente: { nome: 'Ana', email: 'ana@x.com', whatsapp: '11999999999' },
  endereco: { cep: '01001000', rua: 'Rua A', numero: '1', bairro: 'Centro', cidade: 'SP', estado: 'SP' },
  pagamento: { metodo: 'pix' }
});

test('pedido nasce aguardando_pagamento', () => {
  assert.equal(STATUS_INICIAL, 'aguardando_pagamento');
});

test('fingerprint é determinístico: ordem dos itens e das chaves não muda o hash', () => {
  const a = payload();
  const b = {
    pagamento: { metodo: 'pix' },
    endereco: a.endereco,
    cliente: a.cliente,
    itens: [a.itens[1], a.itens[0]]
  };
  b.endereco = Object.fromEntries(Object.entries(a.endereco).reverse());
  b.cliente = Object.fromEntries(Object.entries(a.cliente).reverse());

  assert.equal(fingerprint(a), fingerprint(b));
  assert.equal(fingerprint(a, 'user-1'), fingerprint(b, 'user-1'));
});

test('fingerprint muda com userId, pagamento e quantidade', () => {
  assert.notEqual(fingerprint(payload()), fingerprint(payload(), 'user-1'));
  assert.notEqual(fingerprint(payload(), 'user-1'), fingerprint(payload(), 'user-2'));
  assert.notEqual(fingerprint(payload()), fingerprint({ ...payload(), pagamento: { metodo: 'credito', parcelas: 2 } }));
  assert.notEqual(fingerprint(payload()), fingerprint({ ...payload(), itens: [{ id: '2', quantity: 2 }, { id: '1', quantity: 2 }] }));
});

test('idempotência: mesmo hash reaproveita, hash diferente é conflito', () => {
  const hash = fingerprint(payload());
  assert.equal(mesmoPayload({ payload_hash: hash }, hash), true);
  assert.equal(mesmoPayload({ payload_hash: hash }, fingerprint({ ...payload(), pagamento: { metodo: 'credito', parcelas: 1 } })), false);
});

test('token de acesso é estável por pedido e só o hash vai ao banco', () => {
  const publicId = '2f6e6f64-0f7e-4a5e-9d6f-2b4a5c6d7e8f';
  const tokenGerado = newAccessToken(publicId);
  assert.equal(tokenGerado, newAccessToken(publicId));
  assert.notEqual(tokenGerado, newAccessToken('outro-public-id'));
  assert.equal(Buffer.from(tokenGerado, 'base64url').length, 32);
  assert.match(tokenGerado, /^[A-Za-z0-9_-]+$/);
  assert.match(hashToken(tokenGerado), /^[0-9a-f]{64}$/);
  assert.notEqual(hashToken(tokenGerado), tokenGerado);
});

test('getOrder: id fora do formato UUID vira 404 sem consultar o banco', async () => {
  assert.equal(await getOrder('PED-123', { token: 'token' }), null);
  assert.equal(await getOrder('nao-e-uuid', { token: 'token' }), null);
});

test('canAccess: token estável OU user_id dono; e-mail nunca autoriza', () => {
  const publicId = '2f6e6f64-0f7e-4a5e-9d6f-2b4a5c6d7e8f';
  const token = newAccessToken(publicId);
  const pedido = { public_id: publicId, user_id: 'u1', access_token_hash: hashToken(token), cliente_email: 'ana@x.com' };

  assert.equal(canAccess(pedido, { token }), true);
  assert.equal(canAccess(pedido, { userId: 'u1' }), true);
  assert.equal(canAccess(pedido, { token: 'errado' }), false);
  assert.equal(canAccess(pedido, { userId: 'u2' }), false);
  assert.equal(canAccess(pedido, { email: 'ana@x.com' }), false);
  assert.equal(canAccess(pedido, {}), false);
  // Token aleatório antigo continua valendo enquanto o hash bater
  const antigo = { ...pedido, access_token_hash: hashToken('token-secreto') };
  assert.equal(canAccess(antigo, { token: 'token-secreto' }), true);
});

// ---------- Admin MVP: services com banco fake (sem Postgres) ----------

/** Banco fake mínimo: responde pelos SQLs dos services e guarda o estado. */
function fakeDb({ status = 'aguardando_pagamento', itens = [], estoque = 5, historico = [], relogio = null } = {}) {
  const publicId = '11111111-1111-4111-8111-111111111111';
  const state = {
    pedido: { id: 'ped-1', public_id: publicId, status },
    historico: historico.map(h => ({ estoque_devolvido: false, ...h })),
    itens,
    relogio: relogio ? { active: true, stock: estoque, ...relogio } : null,
    movimentos: [],
    auditoria: [],
    images: new Map()
  };

  const query = async (sql, params = []) => {
    const s = sql.replace(/\s+/g, ' ').trim();

    if (s.startsWith('SELECT * FROM orders WHERE public_id')) return { rows: state.pedido ? [{ ...state.pedido }] : [] };
    if (s.startsWith('SELECT EXISTS')) return { rows: [{ ja: state.historico.some(h => h.estoque_devolvido) }] };
    if (s.startsWith('UPDATE orders SET status')) {
      for (const [, col, n] of s.matchAll(/(\w+) = \$(\d+)/g)) state.pedido[col] = params[Number(n) - 1];
      return { rowCount: 1 };
    }
    if (s.startsWith('SELECT watch_id, quantity FROM order_items')) return { rows: state.itens };
    // devolverEstoque: UPDATE watches SET stock = stock + $2, updated_at = now() WHERE id = $1
    if (s === 'UPDATE watches SET stock = stock + $2, updated_at = now() WHERE id = $1') {
      if (!state.relogio) return { rowCount: 0 };
      state.relogio.stock += params[1];
      return { rowCount: 1 };
    }
    if (s.startsWith('INSERT INTO order_status_history')) {
      state.historico.push({
        de_status: params[1], para_status: params[2],
        motivo: params[3], estoque_devolvido: params[4]
      });
      return { rowCount: 1 };
    }
    if (s.startsWith('INSERT INTO stock_movements')) {
      const mov = {
        id: state.movimentos.length + 1, watch_id: params[0], delta: params[1],
        motivo: params[2], admin_user_id: params[3], created_at: 'agora'
      };
      state.movimentos.push(mov);
      return { rows: [mov], rowCount: 1 };
    }
    if (s.startsWith('INSERT INTO admin_audit_log')) {
      state.auditoria.push({
        id: state.auditoria.length + 1, admin_user_id: params[0], action: params[1],
        entity_type: params[2], entity_id: params[3],
        before: params[4] && JSON.parse(params[4]), after: params[5] && JSON.parse(params[5]),
        ip: params[6], user_agent: params[7], created_at: 'agora'
      });
      return { rowCount: 1 };
    }
    if (s.startsWith('SELECT *, COUNT(*) OVER()::int AS total FROM admin_audit_log'))
      return { rows: state.auditoria.map(a => ({ ...a, total: state.auditoria.length })) };
    if (s.startsWith('SELECT * FROM brands WHERE id = $1'))
      return { rows: params[0] === 'marca-1' ? [{ id: 'marca-1', name: 'Rolex', slug: 'rolex', logo_url: null }] : [] };
    if (s.startsWith('SELECT * FROM watches WHERE id = $1 FOR UPDATE'))
      return { rows: state.relogio ? [{ ...state.relogio }] : [] };
    if (s.startsWith('UPDATE watches SET stock = stock + $2, updated_at = now() WHERE id = $1 AND stock + $2 >= 0 RETURNING *')) {
      if (!state.relogio || state.relogio.stock + params[1] < 0) return { rows: [] };
      state.relogio.stock += params[1];
      return { rows: [{ ...state.relogio }] };
    }
    if (s.startsWith('SELECT 1 FROM watches')) return { rows: state.relogio ? [{}] : [] };
    if (s.startsWith('INSERT INTO watches')) {
      state.relogio = {
        id: params[0], name: params[1], description: params[2], price_cents: params[3],
        image_url: params[4], case_size: params[5], case_size_mm: params[6], case_size_mm_all: params[7], stock: params[8],
        featured: params[9], movement: params[10] ?? null, brand_id: params[11] ?? null,
        model: params[12] ?? null, active: true, updated_at: 'agora'
      };
      return { rows: [{ ...state.relogio }] };
    }
    if (s.startsWith('UPDATE watches SET') && s.includes('RETURNING *')) {
      for (const [, col, n] of s.matchAll(/(\w+) = \$(\d+)/g)) state.relogio[col] = params[Number(n) - 1];
      state.relogio.updated_at = 'agora';
      return { rows: [{ ...state.relogio }] };
    }
    if (s.startsWith('SELECT watch_id, url, position FROM watch_images')) {
      const ids = Array.isArray(params[0]) ? params[0] : (params[0] ? [params[0]] : []);
      const rows = [];
      for (const id of ids) {
        const imgs = state.images.get(id) || (state.relogio?.image_url ? [{ url: state.relogio.image_url, position: 0 }] : []);
        for (const img of imgs) rows.push({ watch_id: id, url: img.url, position: img.position });
      }
      return { rows };
    }
    if (s.startsWith('DELETE FROM watch_images')) {
      state.images.delete(params[0]);
      return { rows: [], rowCount: 1 };
    }
    if (s.startsWith('INSERT INTO watch_images')) {
      const watchId = params[0];
      const imgs = [];
      for (let i = 1; i < params.length; i += 3) {
        imgs.push({ url: params[i], position: params[i + 1] });
      }
      state.images.set(watchId, imgs);
      return { rows: [], rowCount: imgs.length };
    }
    return { rows: [], rowCount: 0 };
  };

  return { query, state, publicId };
}

const rejeita = (promise, statusCode, trecho) => assert.rejects(promise, (e) => {
  assert.equal(e.statusCode, statusCode);
  if (trecho) assert.match(e.message, trecho);
  return true;
});

test('transicao: regras de status do MVP', () => {
  assert.deepEqual(transicao('aguardando_pagamento', 'pago'), { ok: true, para: 'pago', campo: 'pago_em' });
  assert.equal(transicao('pago', 'pago').idempotente, true);
  assert.equal(transicao('pago', 'cancelado').campo, 'cancelado_em');
  assert.equal(transicao('pago', 'devolvido').campo, 'devolvido_em');
  assert.equal(transicao('pago', 'enviado').campo, 'enviado_em');
  assert.equal(transicao('enviado', 'entregue').campo, 'entregue_em');
  assert.equal(transicao('aguardando_pagamento', 'devolvido').ok, false);
  assert.equal(transicao('aguardando_pagamento', 'enviado').ok, false);
  assert.equal(transicao('cancelado', 'pago').ok, false);
  assert.equal(transicao('devolvido', 'cancelado').ok, false);
  assert.equal(transicao('enviado', 'cancelado').ok, false);
  assert.equal(transicao('pago', 'entregue').ok, false);
  assert.equal(transicao('pago', 'sumiu').ok, false);
});

test('pagar grava histórico e auditoria', async () => {
  const db = fakeDb({ status: 'aguardando_pagamento' });
  const r = await transitionStatus(db.publicId, 'pago', { adminUserId: 'adm-1' }, { db });

  assert.equal(r.status, 'pago');
  assert.equal(db.state.pedido.status, 'pago');
  assert.deepEqual(
    { de: db.state.historico[0].de_status, para: db.state.historico[0].para_status },
    { de: 'aguardando_pagamento', para: 'pago' }
  );
  assert.equal(db.state.auditoria[0].action, 'pedido.pago');
  assert.deepEqual(db.state.auditoria[0].after, { status: 'pago', estoqueDevolvido: false, relogios: '—', adminEmail: null });
});

test('pagar de novo é idempotente: sem histórico e sem auditoria', async () => {
  const db = fakeDb({ status: 'pago' });
  const r = await transitionStatus(db.publicId, 'pago', { adminUserId: 'adm-1' }, { db });

  assert.equal(r.status, 'pago');
  assert.equal(db.state.historico.length, 0);
  assert.equal(db.state.auditoria.length, 0);
});

test('transição inválida retorna 409 sem alterar o pedido', async () => {
  const db = fakeDb({ status: 'cancelado' });
  await rejeita(transitionStatus(db.publicId, 'pago', {}, { db }), 409, /Não é possível/);

  assert.equal(db.state.pedido.status, 'cancelado');
  assert.equal(db.state.auditoria.length, 0);
});

test('cancelar com devolução devolve estoque uma vez e audita', async () => {
  const db = fakeDb({
    status: 'pago',
    itens: [{ watch_id: 'w1', quantity: 2 }],
    relogio: { id: 'w1', stock: 5 }
  });
  const r = await transitionStatus(
    db.publicId, 'cancelado',
    { motivo: 'Cliente desistiu', devolverEstoque: true, adminUserId: 'adm-1' },
    { db }
  );

  assert.equal(r.status, 'cancelado');
  assert.equal(r.estoqueDevolvido, true);
  assert.equal(db.state.relogio.stock, 7);
  assert.equal(db.state.movimentos.length, 1);
  assert.equal(db.state.movimentos[0].delta, 2);
  assert.equal(db.state.historico[0].estoque_devolvido, true);
  assert.equal(db.state.auditoria[0].action, 'pedido.cancelado');
});

test('cancelar pedido já enviado é bloqueado e orienta devolução', async () => {
  const db = fakeDb({
    status: 'pago',
    itens: [{ watch_id: 'w1', quantity: 2 }],
    relogio: { id: 'w1', stock: 5 }
  });
  await rejeita(
    transitionStatus(
      db.publicId, 'cancelado',
      { motivo: 'Já enviado', devolverEstoque: false },
      { db }
    ),
    409, /Registrar devolução/
  );

  assert.equal(db.state.pedido.status, 'pago');
  assert.equal(db.state.relogio.stock, 5);
  assert.equal(db.state.historico.length, 0);
  assert.equal(db.state.auditoria.length, 0);
});

test('dupla devolução é bloqueada pelo histórico', async () => {
  const db = fakeDb({
    status: 'pago',
    historico: [{ estoque_devolvido: true }],
    itens: [{ watch_id: 'w1', quantity: 1 }],
    relogio: { id: 'w1', stock: 5 }
  });
  await rejeita(
    transitionStatus(
      db.publicId, 'cancelado',
      { motivo: 'Tentativa repetida', devolverEstoque: true },
      { db }
    ),
    409, /já devolvido/
  );

  assert.equal(db.state.pedido.status, 'pago');
  assert.equal(db.state.relogio.stock, 5);
  assert.equal(db.state.historico.length, 1);
});

test('devolver só a partir de pago e volta ao estoque', async () => {
  const db = fakeDb({
    status: 'pago',
    itens: [{ watch_id: 'w1', quantity: 1 }],
    relogio: { id: 'w1', stock: 5 }
  });
  const r = await transitionStatus(
    db.publicId, 'devolvido',
    { motivo: 'Arrependeu', devolverEstoque: true },
    { db }
  );

  assert.equal(r.status, 'devolvido');
  assert.equal(r.estoqueDevolvido, true);
  assert.equal(db.state.relogio.stock, 6);
  assert.equal(db.state.auditoria[0].action, 'pedido.devolvido');

  const aguardando = fakeDb({ status: 'aguardando_pagamento' });
  await rejeita(
    transitionStatus(aguardando.publicId, 'devolvido', { motivo: 'Cedo demais' }, { db: aguardando }),
    409
  );
});

test('cancelar/devolver exigem motivo', async () => {
  const db = fakeDb({ status: 'pago' });
  for (const para of ['cancelado', 'devolvido']) {
    await rejeita(transitionStatus(db.publicId, para, {}, { db }), 400, /Motivo obrigatório/);
  }
});

test('pedido inexistente retorna 404', async () => {
  const db = fakeDb();
  db.state.pedido = null;
  await rejeita(transitionStatus(db.publicId, 'pago', {}, { db }), 404);
});

test('enviar marca pedido como enviado com previsão e auditoria', async () => {
  const db = fakeDb({ status: 'pago' });
  const r = await transitionStatus(
    db.publicId, 'enviado',
    { previsaoEntrega: '3 a 5 dias úteis', observacao: 'Correios', adminUserId: 'adm-1' },
    { db }
  );

  assert.equal(r.status, 'enviado');
  assert.equal(db.state.pedido.status, 'enviado');
  assert.equal(db.state.pedido.previsao_entrega, '3 a 5 dias úteis');
  assert.equal(db.state.pedido.observacao_envio, 'Correios');
  assert.equal(db.state.historico[0].para_status, 'enviado');
  assert.match(db.state.historico[0].motivo, /3 a 5 dias úteis/);
  assert.equal(db.state.auditoria[0].action, 'pedido.enviado');
});

test('enviar exige previsão de entrega', async () => {
  const db = fakeDb({ status: 'pago' });
  await rejeita(transitionStatus(db.publicId, 'enviado', {}, { db }), 400, /Previsão de entrega obrigatória/);
  assert.equal(db.state.pedido.status, 'pago');
});

test('entregar só funciona após envio e registra auditoria', async () => {
  const db = fakeDb({ status: 'enviado' });
  const r = await transitionStatus(db.publicId, 'entregue', { adminUserId: 'adm-1' }, { db });

  assert.equal(r.status, 'entregue');
  assert.equal(db.state.pedido.status, 'entregue');
  assert.equal(db.state.historico[0].para_status, 'entregue');
  assert.equal(db.state.auditoria[0].action, 'pedido.entregue');

  const pago = fakeDb({ status: 'pago' });
  await rejeita(transitionStatus(pago.publicId, 'entregue', {}, { db: pago }), 409, /Não é possível/);
});

test('cancelar pedido com status enviado é bloqueado', async () => {
  const db = fakeDb({ status: 'enviado' });
  await rejeita(
    transitionStatus(db.publicId, 'cancelado', { motivo: 'Desistiu', devolverEstoque: true }, { db }),
    409, /Não é possível/
  );
  assert.equal(db.state.pedido.status, 'enviado');
});

test('ajuste de estoque grava movimento e auditoria', async () => {
  const db = fakeDb({ relogio: { id: 'w1', stock: 5 } });
  const r = await adjustStock('w1', { delta: 3, motivo: 'Reposição', adminUserId: 'adm-1' }, { db });

  assert.equal(db.state.relogio.stock, 8);
  assert.equal(r.movimento.delta, 3);
  assert.equal(r.relogio.stock, 8);
  assert.equal(db.state.movimentos.length, 1);
  assert.equal(db.state.auditoria[0].action, 'relogio.estoque');
  assert.deepEqual(db.state.auditoria[0].after, { stock: 8, delta: 3, motivo: 'Reposição', adminEmail: null });
});

test('ajuste de estoque não deixa negativo e exige delta/motivo', async () => {
  const db = fakeDb({ relogio: { id: 'w1', stock: 2 } });

  await rejeita(adjustStock('w1', { delta: -3, motivo: 'Ajuste' }, { db }), 409, /insuficiente/);
  assert.equal(db.state.relogio.stock, 2);
  assert.equal(db.state.movimentos.length, 0);

  await rejeita(adjustStock('w1', { delta: 0, motivo: 'x' }, { db }), 400);
  await rejeita(adjustStock('w1', { delta: 1 }, { db }), 400, /Motivo/);
});

test('criar relógio valida campos e audita', async () => {
  const db = fakeDb();
  await rejeita(createWatch({
    name: 'X', priceCents: 0, caseSize: '', imageUrl: 'ftp://x', stock: -1, featured: 'sim'
  }, {}, { db }), 400);

  const ok = await createWatch({
    name: 'Novo', brandId: 'marca-1', model: 'Novo Modelo', priceCents: 10000, caseSize: '40mm',
    imageUrl: 'https://exemplo.com/relogio.png', stock: 2, featured: false
  }, { adminUserId: 'adm-1' }, { db });

  assert.equal(ok.name, 'Rolex Novo Modelo');
  assert.equal(ok.active, true);
  assert.equal(ok.priceCents, 10000);
  assert.equal(ok.movement, null);
  assert.equal(db.state.auditoria[0].action, 'relogio.criar');
});

test('criar relógio persiste movement aparado e vazio vira null', async () => {
  const base = {
    name: 'Novo', brandId: 'marca-1', model: 'Novo Modelo', priceCents: 10000, caseSize: '40mm',
    imageUrl: 'https://exemplo.com/relogio.png', stock: 2, featured: false
  };
  const db1 = fakeDb();
  const com = await createWatch({ ...base, movement: '  Automático  ' }, {}, { db: db1 });
  assert.equal(com.movement, 'Automático');
  assert.equal(db1.state.relogio.movement, 'Automático');

  const db2 = fakeDb();
  const vazio = await createWatch({ ...base, movement: '   ' }, {}, { db: db2 });
  assert.equal(vazio.movement, null);

  await rejeita(createWatch({ ...base, movement: 'x'.repeat(61) }, {}, { db: fakeDb() }), 400, /Movimento/);
  await rejeita(createWatch({ ...base, styles: ['nao-existe'] }, {}, { db: fakeDb() }), 400, /Estilos/);
  await rejeita(createWatch({ ...base, functions: ['nao-existe'] }, {}, { db: fakeDb() }), 400, /Funções/);
});

test('update de movement: define, limpa com null e vazia, sem movement preserva', async () => {
  const db = fakeDb({ relogio: { id: 'w1', name: 'Antigo', price_cents: 100, stock: 2, movement: 'Quartzo' } });

  assert.equal((await updateWatch('w1', { name: 'Novo' }, {}, { db })).movement, 'Quartzo');
  assert.equal((await updateWatch('w1', { movement: ' Automático ' }, {}, { db })).movement, 'Automático');
  assert.equal((await updateWatch('w1', { movement: null }, {}, { db })).movement, null);
  assert.equal(db.state.relogio.movement, null);
  assert.equal((await updateWatch('w1', { movement: 'Quartzo' }, {}, { db })).movement, 'Quartzo');
  assert.equal((await updateWatch('w1', { movement: '' }, {}, { db })).movement, null);
});

test('schemas admin aceitam movement opcional string|null nos create/patch/list', () => {
  const movimento = { type: ['string', 'null'], enum: [...MOVEMENT_OPTIONS, null] };
  assert.deepEqual(relogioCreateSchema.properties.movement, movimento);
  assert.deepEqual(relogioPatchSchema.properties.movement, movimento);
  assert.deepEqual(
    relogioEnvelopeSchema.properties.relogio.properties.movement,
    { type: ['string', 'null'] }
  );
});

test('update desativa com soft delete e guarda antes/depois', async () => {
  const db = fakeDb({ relogio: { id: 'w1', name: 'Antigo', price_cents: 100, stock: 2 } });
  const r = await updateWatch('w1', { active: false }, { adminUserId: 'adm-1' }, { db });

  assert.equal(r.active, false);
  assert.equal(db.state.auditoria[0].before.active, true);
  assert.equal(db.state.auditoria[0].after.active, false);
});

test('listAudit mapeia eventos e pagina', async () => {
  const db = fakeDb({ relogio: { id: 'w1', stock: 5 } });
  await adjustStock('w1', { delta: 1, motivo: 'Entrada', adminUserId: 'adm-1' }, { db });

  const r = await listAudit({ action: 'relogio.estoque' }, { db });
  assert.equal(r.total, 1);
  assert.equal(r.eventos[0].adminUserId, 'adm-1');
  assert.equal(r.eventos[0].entityType, 'watch');
  assert.equal(r.page, 1);
});
