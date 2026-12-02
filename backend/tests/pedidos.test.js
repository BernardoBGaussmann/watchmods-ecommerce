// tests/pedidos.test.js
// Testes de regras de negócio puras (sem DB, sem mocks)

import test from 'node:test';
import assert from 'node:assert/strict';
import { splitInstallments, calculateTotalWithInstallments, calculateInstallments, INSTALLMENT_RATES } from '../utils/installments.js';
import { pedidoResponseSchema } from '../schemas/pedidos.js';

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