// tests/pedidos.test.js
// Testes de regras de negócio do pedido (node:test, sem dependências)
// Rodar: cd backend && node --test tests/

import test from 'node:test';
import assert from 'node:assert/strict';
import { createOrder } from '../services/orders.js';
import { watches } from '../data/watches.js';
import { INSTALLMENT_RATES, calculateTotalWithInstallments, splitInstallments, calculateInstallments } from '../utils/installments.js';
import { pedidoResponseSchema } from '../schemas/pedidos.js';

const payload = (itens, pagamento = { metodo: 'pix' }) => ({
  itens,
  pagamento,
  cliente: { nome: 'Ana', email: 'ana@example.com', whatsapp: '11999999999' },
  endereco: { cep: '01001000', rua: 'Rua A', numero: '1', bairro: 'Centro', cidade: 'SP', estado: 'SP' }
});

// Cria o pedido e devolve o estoque ao estado original (testes não vazam estado)
function criar(itens, pagamento) {
  const antes = watches.map(w => w.stock);
  try {
    return createOrder(payload(itens, pagamento));
  } finally {
    watches.forEach((w, i) => { w.stock = antes[i]; });
  }
}

test('pix: total é o preço base, sem juros', () => {
  const { success, pedido } = criar([{ id: '4', quantity: 1 }]);
  assert.equal(success, true);
  assert.equal(pedido.total, 980000);
  assert.equal(pedido.parcelamento.parcelas, 1);
  assert.equal(pedido.parcelamento.valorParcela, null);
});

test('crédito 1x aplica 3,16% e nunca tem parcela 0', () => {
  const { pedido } = criar([{ id: '4', quantity: 1 }], { metodo: 'credito', parcelas: 1 });
  const esperado = Math.round(980000 * (1 + 3.16 / 100));
  assert.equal(pedido.total, esperado);
  assert.equal(pedido.parcelamento.valorParcela, esperado);
  assert.equal(pedido.parcelamento.valorUltimaParcela, esperado);
  assert.ok(pedido.parcelamento.valorParcela > 0);
});

test('crédito 12x aplica 12,32%', () => {
  const { pedido } = criar([{ id: '4', quantity: 1 }], { metodo: 'credito', parcelas: 12 });
  assert.equal(pedido.total, Math.round(980000 * (1 + 12.32 / 100)));
  assert.equal(pedido.parcelamento.parcelas, 12);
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

test('itens duplicados: 3+3 com estoque 5 retorna 400 e cita quantidade total', () => {
  const { success, errors } = criar([{ id: '1', quantity: 3 }, { id: '1', quantity: 3 }]);
  assert.equal(success, false);
  assert.match(errors[0], /solicitado: 6/);
});

test('itens duplicados: 2+2 com estoque 5 vira uma linha com quantidade 4', () => {
  const { success, pedido } = criar([{ id: '1', quantity: 2 }, { id: '1', quantity: 2 }]);
  assert.equal(success, true);
  assert.equal(pedido.itens.length, 1);
  assert.equal(pedido.itens[0].quantity, 4);
  assert.equal(pedido.total, 1250000 * 4);
});

test('schema de resposta expõe valorUltimaParcela', () => {
  const props = pedidoResponseSchema.properties.parcelamento.properties;
  assert.ok(props.valorUltimaParcela);
  assert.deepEqual(props.valorUltimaParcela.type, ['integer', 'null']);
});
