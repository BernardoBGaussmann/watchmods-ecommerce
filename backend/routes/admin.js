// routes/admin.js
// Rotas /admin/* (registradas sob o prefixo /api) — guard JWT+admin_users e services injetáveis

import { requireAdmin as requireAdminPadrao, requireAdminAuth as requireAdminAuthPadrao, httpError } from '../lib/adminAuth.js';
import * as s from '../schemas/admin.js';
import { buildBackup, sendBackupEmail } from '../services/backup.js';
import { getMfaStatus, startMfaSetup, confirmMfaSetup, verifyMfa } from '../services/adminMfa.js';
import * as adminSvc from '../services/admin.js';
import * as catalogAdminSvc from '../services/catalogAdmin.js';
import * as brandsSvc from '../services/brands.js';

// Contrato dos services (CORE-2/3), importados estaticamente para o
// empacotador serverless incluir os arquivos no deploy:
// admin: listAdminOrders(query), getAdminOrder(id), transitionStatus(id,destino,opts), listAudit(query)
// catalogAdmin: listAdminWatches(query), createWatch(body,ctx), updateWatch(id,body,ctx), adjustStock(id,opts,ctx), deleteWatch(id,ctx)

const erros = {
  400: s.erroSchema, 401: s.erroSchema, 403: s.erroSchema,
  404: s.erroSchema, 409: s.erroSchema, 429: s.erroSchema, 500: s.erroSchema
};

const meta = (request) => ({
  adminUserId: request.admin.userId,
  ip: request.ip,
  userAgent: request.headers['user-agent']
});

export async function adminRoutes(fastify, {
  requireAdmin = requireAdminPadrao,
  requireAdminAuth = requireAdminAuthPadrao,
  listAdminOrders = adminSvc.listAdminOrders,
  getAdminOrder = adminSvc.getAdminOrder,
  transitionStatus = adminSvc.transitionStatus,
  listAudit = adminSvc.listAudit,
  getAdminDashboard = adminSvc.getAdminDashboard,
  listAdminWatches = catalogAdminSvc.listAdminWatches,
  createWatch = catalogAdminSvc.createWatch,
  updateWatch = catalogAdminSvc.updateWatch,
  adjustStock = catalogAdminSvc.adjustStock,
  deleteWatch = catalogAdminSvc.deleteWatch,
  listBrands = brandsSvc.listBrands,
  createBrand = brandsSvc.createBrand,
  updateBrand = brandsSvc.updateBrand,
  deleteBrand = brandsSvc.deleteBrand
} = {}) {
  if (requireAdmin !== requireAdminPadrao && requireAdminAuth === requireAdminAuthPadrao) {
    requireAdminAuth = requireAdmin;
  }
  const rota = (method, url, schema, handler) => fastify.route({
    method,
    url,
    config: { rateLimit: { max: 60, timeWindow: '1 minute' } },
    preHandler: async (request) => { request.admin = await requireAdmin(request); },
    schema,
    handler
  });
  const rotaAuth = (method, url, schema, handler) => fastify.route({
    method,
    url,
    config: { rateLimit: { max: 20, timeWindow: '1 minute' } },
    preHandler: async (request) => { request.admin = await requireAdminAuth(request); },
    schema,
    handler
  });
  // brands.js sinaliza erro com .status; o handler global lê .statusCode.
  const comStatus = async (fn) => {
    try { return await fn(); } catch (e) {
      throw httpError(e.statusCode ?? e.status ?? 500, e.message);
    }
  };

  rotaAuth('GET', '/admin/me', { response: { 200: s.adminMeSchema, ...erros } }, async (request) =>
    ({ role: request.admin.role, active: request.admin.active })
  );

  rotaAuth('GET', '/admin/mfa/status', { response: { 200: s.mfaStatusSchema, ...erros } },
    async (request) => getMfaStatus(request.admin.userId)
  );
  rotaAuth('POST', '/admin/mfa/setup/start', { response: { 200: s.mfaSetupStartSchema, ...erros } },
    async (request) => startMfaSetup(request.admin.userId, request.admin.email)
  );
  rotaAuth('POST', '/admin/mfa/setup/confirm', { body: s.mfaCodeBodySchema, response: { 200: s.mfaConfirmSchema, ...erros } },
    async (request) => confirmMfaSetup(request.admin.userId, request.body.code)
  );
  rotaAuth('POST', '/admin/mfa/verify', { body: s.mfaCodeBodySchema, response: { 200: s.mfaVerifySchema, ...erros } },
    async (request) => verifyMfa(request.admin.userId, request.body.code)
  );

  rota('GET', '/admin/dashboard', {
    response: { 200: s.dashboardSchema, ...erros }
  }, async () => getAdminDashboard());

  rota('GET', '/admin/pedidos', {
    querystring: s.pedidosQuerySchema,
    response: { 200: s.pedidosListaSchema, ...erros }
  }, async (request) => listAdminOrders(request.query));

  rota('GET', '/admin/pedidos/:publicId', {
    params: s.pedidoParamsSchema,
    response: { 200: s.pedidoDetalheSchema, ...erros }
  }, async (request) => {
    const pedido = await getAdminOrder(request.params.publicId);
    if (!pedido) throw httpError(404, 'Pedido não encontrado');
    return pedido;
  });

  rota('POST', '/admin/pedidos/:publicId/pagar', {
    params: s.pedidoParamsSchema,
    response: { 200: s.statusPedidoSchema, ...erros }
  }, async (request) => transitionStatus(request.params.publicId, 'pago', meta(request)));

  rota('POST', '/admin/pedidos/:publicId/cancelar', {
    params: s.pedidoParamsSchema,
    body: s.cancelarBodySchema,
    response: { 200: s.statusPedidoSchema, ...erros }
  }, async (request) => {
    const { motivo, devolverEstoque } = request.body;
    return transitionStatus(
      request.params.publicId, 'cancelado', { motivo, devolverEstoque, ...meta(request) }
    );
  });

  rota('POST', '/admin/pedidos/:publicId/devolver', {
    params: s.pedidoParamsSchema,
    body: s.devolverBodySchema,
    response: { 200: s.statusPedidoSchema, ...erros }
  }, async (request) => {
    const { motivo, voltarAoEstoque } = request.body;
    return transitionStatus(
      request.params.publicId, 'devolvido', { motivo, devolverEstoque: voltarAoEstoque, ...meta(request) }
    );
  });

  rota('POST', '/admin/pedidos/:publicId/enviar', {
    params: s.pedidoParamsSchema,
    body: s.enviarBodySchema,
    response: { 200: s.statusPedidoSchema, ...erros }
  }, async (request) => {
    const { previsaoEntrega, observacao } = request.body;
    return transitionStatus(request.params.publicId, 'enviado', { previsaoEntrega, observacao, ...meta(request) });
  });

  rota('POST', '/admin/pedidos/:publicId/entregar', {
    params: s.pedidoParamsSchema,
    response: { 200: s.statusPedidoSchema, ...erros }
  }, async (request) => transitionStatus(request.params.publicId, 'entregue', meta(request)));

  rota('GET', '/admin/relogios', {
    querystring: s.relogiosQuerySchema,
    response: { 200: s.relogiosListaSchema, ...erros }
  }, async (request) => listAdminWatches(request.query));

  rota('POST', '/admin/relogios', {
    body: s.relogioCreateSchema,
    response: { 201: s.relogioEnvelopeSchema, ...erros }
  }, async (request, reply) =>
    reply.code(201).send({ relogio: await createWatch(request.body, meta(request)) })
  );

  rota('PATCH', '/admin/relogios/:id', {
    params: s.relogioParamsSchema,
    body: s.relogioPatchSchema,
    response: { 200: s.relogioEnvelopeSchema, ...erros }
  }, async (request) => ({
    relogio: await updateWatch(request.params.id, request.body, meta(request))
  }));

  rota('POST', '/admin/relogios/:id/estoque', {
    params: s.relogioParamsSchema,
    body: s.estoqueBodySchema,
    response: { 200: s.estoqueResponseSchema, ...erros }
  }, async (request) =>
    adjustStock(request.params.id, { ...request.body, ...meta(request) })
  );

  // Exclusão definitiva: 200 no sucesso; 404 inexistente; 409 ativo/com pedidos/com movimentações
  rota('DELETE', '/admin/relogios/:id', {
    params: s.relogioParamsSchema,
    response: { 200: s.relogioExclusaoSchema, ...erros }
  }, async (request) =>
    comStatus(() => deleteWatch(request.params.id, meta(request)))
  );

  rota('GET', '/admin/marcas', {
    response: { 200: s.marcasListaSchema, ...erros }
  }, async () => ({ marcas: await comStatus(() => listBrands()) }));

  rota('POST', '/admin/marcas', {
    body: s.marcaCreateSchema,
    response: { 201: s.marcaEnvelopeSchema, ...erros }
  }, async (request, reply) =>
    reply.code(201).send({ marca: await comStatus(() => createBrand(request.body)) })
  );

  rota('PUT', '/admin/marcas/:id', {
    params: s.marcaParamsSchema,
    body: s.marcaUpdateSchema,
    response: { 200: s.marcaEnvelopeSchema, ...erros }
  }, async (request) =>
    ({ marca: await comStatus(() => updateBrand(request.params.id, request.body)) })
  );

  rota('DELETE', '/admin/marcas/:id', {
    params: s.marcaParamsSchema,
    response: { ...erros }
  }, async (request, reply) => {
    await comStatus(() => deleteBrand(request.params.id));
    return reply.code(204).send();
  });

  rota('POST', '/admin/backup', {
    response: { 200: { type: 'object', properties: { sent: { type: 'boolean' }, generatedAt: { type: 'string' }, counts: { type: 'object', additionalProperties: true } } }, ...erros }
  }, async () => {
    const to = process.env.BACKUP_TO;
    if (!to) throw httpError(400, 'BACKUP_TO não configurado');
    const backup = await buildBackup();
    const result = await sendBackupEmail({ to, backup });
    if (!result.sent) throw httpError(500, 'Falha ao enviar backup');
    return { sent: true, generatedAt: backup.generatedAt, counts: backup.counts };
  });

  rota('GET', '/admin/audit', {
    querystring: s.auditQuerySchema,
    response: { 200: s.auditListaSchema, ...erros }
  }, async (request) => listAudit(request.query));
}
