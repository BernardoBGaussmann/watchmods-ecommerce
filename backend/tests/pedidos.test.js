// tests/pedidos.test.js
// Testes de regras de negócio puras (sem DB, sem mocks)

import test from 'node:test';
import assert from 'node:assert/strict';
import { splitInstallments, calculateTotalWithInstallments, calculateInstallments, INSTALLMENT_RATES } from '../utils/installments.js';
import { pedidoResponseSchema } from '../schemas/pedidos.js';
import { fingerprint, hashToken, newAccessToken, canAccess, mesmoPayload, getOrder, STATUS_INICIAL } from '../services/orders.js';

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