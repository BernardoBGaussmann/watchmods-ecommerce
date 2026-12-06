// tests/email.test.js
// Confirmação de pedido: fallback sem chave e payload enviado ao Resend (fetch mockado)

import test from 'node:test';
import assert from 'node:assert/strict';
import { sendOrderConfirmation } from '../services/email.js';

const pedido = {
  pedidoId: 'PED-1', total: 12345, cliente: { nome: 'Ana' },
  itens: [{ name: 'Relógio', quantity: 1, totalItem: 12345 }]
};

test('sem RESEND_API_KEY retorna missing_key sem lançar', async () => {
  const antes = process.env.RESEND_API_KEY;
  delete process.env.RESEND_API_KEY;
  const r = await sendOrderConfirmation({ to: 'ana@example.com', order: pedido, accessToken: 'tok' });
  if (antes !== undefined) process.env.RESEND_API_KEY = antes;
  assert.deepEqual(r, { sent: false, reason: 'missing_key' });
});

test('com chave envia HTML/texto com link e total', async () => {
  const antes = process.env.RESEND_API_KEY;
  process.env.RESEND_API_KEY = 'test-key';
  const fetchOriginal = globalThis.fetch;
  let enviado;
  globalThis.fetch = async (_url, opt) => {
    enviado = JSON.parse(opt.body);
    return { ok: true, status: 200 };
  };
  const r = await sendOrderConfirmation({
    to: 'ana@example.com', order: pedido, accessToken: 'tok', baseUrl: 'https://loja.test/'
  });
  globalThis.fetch = fetchOriginal;
  if (antes === undefined) delete process.env.RESEND_API_KEY; else process.env.RESEND_API_KEY = antes;

  assert.equal(r.sent, true);
  assert.equal(enviado.to[0], 'ana@example.com');
  assert.equal(enviado.from, 'WatchModsBR <contato@bernardogaussmann.com.br>');
  assert.match(enviado.html, /PED-1/);
  assert.match(enviado.html, /https:\/\/loja\.test\/pedido\/PED-1\?token=tok/);
  assert.match(enviado.text, /R\$\s*123,45/);
});
