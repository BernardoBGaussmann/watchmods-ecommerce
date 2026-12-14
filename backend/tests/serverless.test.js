// tests/serverless.test.js
// Regressão: a Vercel injeta o catch-all como ?path=... na URL da function.
// O handler precisa remover esse parâmetro antes do Fastify, senão rotas com
// querystring validada (GET /pedidos/:id) respondem 400 "Campo não permitido: path".

import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import handler from '../../api/[...path].js';

const UUID = '00000000-0000-0000-0000-000000000000';

test('handler serverless ignora o ?path= do catch-all da Vercel', async () => {
  const srv = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    url.searchParams.set('path', url.pathname.replace('/api/', ''));
    req.url = `${url.pathname}${url.search}`;
    req.query = { path: url.searchParams.getAll('path') };
    handler(req, res);
  });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  try {
    const base = `http://127.0.0.1:${srv.address().port}`;
    // Sem token e sem sessão: com a validação passando, o service responde 404
    // sem tocar o banco. Com o path vazando, seria 400 de validação.
    const res = await fetch(`${base}/api/pedidos/${UUID}`);
    assert.equal(res.status, 404);
    assert.equal((await res.json()).error, 'Pedido não encontrado');
  } finally {
    srv.closeAllConnections?.();
    await new Promise((ok) => srv.close(ok));
  }
});
