// tests/api.test.js
// Testes HTTP (fastify.inject) das rotas de pedido — node:test, sem servidor de rede

import test from 'node:test';
import assert from 'node:assert/strict';
import { buildApp } from '../server.js';

const app = buildApp({ logger: false });
test.after(() => app.close());

const body = (extra = {}) => ({
  itens: [{ id: '4', quantity: 1 }],
  cliente: { nome: 'Ana', email: 'Ana@Example.com', whatsapp: '11999999999' },
  endereco: { cep: '01001000', rua: 'Rua A', numero: '1', bairro: 'Centro', cidade: 'SP', estado: 'SP' },
  pagamento: { metodo: 'pix' },
  ...extra
});

const criar = async () => {
  const res = await app.inject({ method: 'POST', url: '/pedidos', payload: body() });
  assert.equal(res.statusCode, 201);
  return res.json();
};

test('GET /pedidos/:id com e-mail correto devolve 200 sem dados pessoais', async () => {
  const { pedidoId } = await criar();
  const res = await app.inject({ method: 'GET', url: `/pedidos/${pedidoId}?email=ana@example.com` });
  assert.equal(res.statusCode, 200);
  const pedido = res.json();
  assert.equal(pedido.pedidoId, pedidoId);
  assert.deepEqual(Object.keys(pedido.cliente), ['nome']);
  assert.deepEqual(Object.keys(pedido.endereco), ['cidade', 'estado']);
  assert.equal(res.body.includes('ana@example.com'), false);
  assert.equal(res.body.includes('01001000'), false);
  assert.equal(res.body.includes('11999999999'), false);
});

test('e-mail errado e id inexistente devolvem o mesmo 404', async () => {
  const { pedidoId } = await criar();
  const errado = await app.inject({ method: 'GET', url: `/pedidos/${pedidoId}?email=outra@example.com` });
  const inexistente = await app.inject({ method: 'GET', url: '/pedidos/PED-000?email=ana@example.com' });
  assert.equal(errado.statusCode, 404);
  assert.equal(inexistente.statusCode, 404);
  assert.equal(errado.json().error, 'Pedido não encontrado');
  assert.equal(inexistente.json().error, 'Pedido não encontrado');
});

test('POST /pedidos com campo extra é 400 em pt-BR', async () => {
  const res = await app.inject({ method: 'POST', url: '/pedidos', payload: { ...body(), extra: 1 } });
  assert.equal(res.statusCode, 400);
  assert.match(res.json().errors[0], /Campo não permitido: extra/);
  assert.ok(res.json().requestId);
});

test('nome acima do maxLength é 400', async () => {
  const res = await app.inject({
    method: 'POST',
    url: '/pedidos',
    payload: body({ cliente: { nome: 'a'.repeat(121), email: 'ana@example.com', whatsapp: '11999999999' } })
  });
  assert.equal(res.statusCode, 400);
  assert.match(res.json().errors[0], /muito longo/);
});

test('pix com parcelas continua aceito (parcelas ignoradas, fator 1)', async () => {
  const res = await app.inject({ method: 'POST', url: '/pedidos', payload: body({ pagamento: { metodo: 'pix', parcelas: 3 } }) });
  assert.equal(res.statusCode, 201);
  assert.equal(res.json().parcelamento.parcelas, 1);
  assert.equal(res.json().parcelamento.totalComJuros, res.json().total);
});
