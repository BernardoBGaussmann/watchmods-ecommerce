// services/admin.js
// Pedidos do painel admin: transições atômicas, devolução de estoque e auditoria
import { query } from '../db/pool.js';
import { withTx } from './tx.js';
import { sendOrderPaid, sendOrderShipped, sendOrderDelivered, sendOrderCancelledOrReturned } from './email.js';

export const erro = (statusCode, message) => Object.assign(new Error(message), { statusCode });

/** Fotos únicas preservando a ordem de entrada (um pedido pode repetir o mesmo relógio). */
const uniq = (lista) => [...new Set((lista ?? []).filter(Boolean))];

const TRANSICOES = {
  pago:      { de: ['aguardando_pagamento', 'confirmado'],        campo: 'pago_em' },
  cancelado: { de: ['aguardando_pagamento', 'pago', 'confirmado'], campo: 'cancelado_em' },
  devolvido: { de: ['pago', 'confirmado', 'entregue'],            campo: 'devolvido_em' },
  enviado:   { de: ['pago', 'confirmado'],                        campo: 'enviado_em' },
  entregue:  { de: ['enviado'],                                    campo: 'entregue_em' }
};

/** Regra pura status atual -> status destino; pagar repetido é idempotente. */
export function transicao(status, para) {
  const t = TRANSICOES[para];
  if (!t) return { ok: false, erro: 'Status inválido' };
  if (para === 'pago' && (status === 'pago' || status === 'confirmado')) {
    return { ok: true, idempotente: true, para: 'pago' };
  }
  if (!t.de.includes(status)) return { ok: false, erro: `Não é possível mudar de "${status}" para "${para}"` };
  return { ok: true, para, campo: t.campo };
}

export const motivoValido = (motivo) => typeof motivo === 'string' && motivo.trim().length > 0;

/** Auditoria append-only. */
export async function writeAudit(exec, {
  adminUserId, action, entityType, entityId, before, after, ip, userAgent
}) {
  await exec.query(
    `INSERT INTO admin_audit_log (admin_user_id, action, entity_type, entity_id, before, after, ip, user_agent)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
    [adminUserId ?? null, action, entityType, entityId ?? null,
      before === undefined ? null : JSON.stringify(before),
      after === undefined ? null : JSON.stringify(after),
      ip ?? null, userAgent ?? null]
  );
}

const jaDevolveu = async (exec, orderId) => {
  const { rows: [r] } = await exec.query(
    'SELECT EXISTS (SELECT 1 FROM order_status_history WHERE order_id = $1 AND estoque_devolvido) AS ja',
    [orderId]
  );
  return r.ja;
};

/** Devolve ao estoque só relógios ativos e registra a movimentação. */
export async function devolverEstoque(exec, orderId, motivo, adminUserId = null) {
  const { rows: itens } = await exec.query(
    'SELECT watch_id, quantity FROM order_items WHERE order_id = $1', [orderId]
  );

  let devolvidos = 0;
  for (const { watch_id, quantity } of itens) {
    const { rowCount } = await exec.query(
      'UPDATE watches SET stock = stock + $2, updated_at = now() WHERE id = $1',
      [watch_id, quantity]
    );
    if (!rowCount) continue;
    devolvidos++;
    await exec.query(
      'INSERT INTO stock_movements (watch_id, delta, motivo, admin_user_id) VALUES ($1,$2,$3,$4)',
      [watch_id, quantity, motivo, adminUserId ?? null]
    );
  }
  return itens.length > 0 && devolvidos === itens.length;
}

/**
 * Pagar/cancelar/devolver/enviar/entregar em transação.
 * `opts.devolverEstoque` vale para cancelar e devolver (a rota mapeia voltarAoEstoque).
 */
export async function transitionStatus(publicId, para, opts = {}, { db } = {}) {
  const { motivo, devolverEstoque: devolver, adminUserId, ip, userAgent, previsaoEntrega, observacao } = opts;

  if (para === 'enviado' && !motivoValido(previsaoEntrega)) throw erro(400, 'Previsão de entrega obrigatória');
  if (!['pago', 'enviado', 'entregue'].includes(para) && !motivoValido(motivo)) throw erro(400, 'Motivo obrigatório');

  const result = await withTx(async (exec) => {
    const { rows: [pedido] } = await exec.query(
      'SELECT * FROM orders WHERE public_id = $1 FOR UPDATE', [publicId]
    );
    if (!pedido) throw erro(404, 'Pedido não encontrado');

    if (para === 'cancelado' && devolver !== true) {
      const msg = (pedido.status === 'pago' || pedido.status === 'confirmado')
        ? 'Pedido já enviado: use "Registrar devolução"'
        : 'Cancelamento de pedido não pago requer devolução de estoque reservado';
      throw erro(409, msg);
    }

    const t = transicao(pedido.status, para);
    if (!t.ok) throw erro(409, t.erro);
    if (t.idempotente) {
      return { pedidoId: pedido.public_id, status: para, estoqueDevolvido: false };
    }

    if (devolver === true && await jaDevolveu(exec, pedido.id))
      throw erro(409, 'Estoque já devolvido para este pedido');

    const previsao = motivoValido(previsaoEntrega) ? previsaoEntrega.trim() : null;
    const obs = motivoValido(observacao) ? observacao.trim() : null;
    const motivoLimpo = motivoValido(motivo)
      ? motivo.trim()
      : (para === 'enviado' ? [previsao, obs].filter(Boolean).join(' — ') : null);

    if (para === 'enviado') {
      await exec.query(
        `UPDATE orders SET status = $2, ${t.campo} = now(), previsao_entrega = $3, observacao_envio = $4 WHERE id = $1`,
        [pedido.id, para, previsao, obs]
      );
    } else {
      await exec.query(
        `UPDATE orders SET status = $2, ${t.campo} = now() WHERE id = $1`,
        [pedido.id, para]
      );
    }

    const devolvido = devolver === true
      ? await devolverEstoque(exec, pedido.id, motivoLimpo, adminUserId)
      : false;

    await exec.query(
      `INSERT INTO order_status_history
         (order_id, de_status, para_status, motivo, estoque_devolvido, admin_user_id)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [pedido.id, pedido.status, para, motivoLimpo, devolvido, adminUserId ?? null]
    );

    // Buscar nome(s) do(s) relógio(s) do pedido para auditoria legível
    const { rows: itensPedido } = await exec.query(
      `SELECT w.name FROM order_items oi
       JOIN watches w ON w.id = oi.watch_id
       WHERE oi.order_id = $1`,
      [pedido.id]
    );
    const relogios = itensPedido.map(r => r.name).join(', ') || '—';

    // Buscar email do admin (se houver)
    let adminEmail = null;
    if (adminUserId) {
      const { rows: [adm] } = await exec.query(
        'SELECT email FROM auth.users WHERE id = $1', [adminUserId]
      );
      adminEmail = adm?.email ?? null;
    }

    await writeAudit(exec, {
      adminUserId, ip, userAgent, action: `pedido.${para}`, entityType: 'order',
      entityId: pedido.public_id,
      before: { status: pedido.status, relogios, adminEmail },
      after: { status: para, estoqueDevolvido: devolvido, relogios, adminEmail }
    });

    // Dados para e-mail transacional (fora da transação)
    const { rows: itensEmail } = await exec.query(
      `SELECT w.name, oi.quantity, oi.preco_unitario_cents AS "precoUnitario", oi.total_item_cents AS "totalItem"
       FROM order_items oi
       LEFT JOIN watches w ON w.id = oi.watch_id
       WHERE oi.order_id = $1`,
      [pedido.id]
    );

    return {
      pedidoId: pedido.public_id,
      status: para,
      estoqueDevolvido: devolvido,
      total: pedido.total_cents,
      // Para e-mails:
      clienteEmail: pedido.cliente_email,
      clienteNome: pedido.cliente_nome,
      itens: itensEmail,
      previsaoEntrega: pedido.previsao_entrega ?? null,
      observacaoEnvio: pedido.observacao_envio ?? null,
      motivo: motivoLimpo
    };
  }, db);

  // Aguarda o e-mail transacional (best effort, não derruba a transição):
  // em serverless, o fire-and-forget pode ser cortado ao fim da resposta
  if (result?.clienteEmail) {
    const orderForEmail = {
      pedidoId: result.pedidoId,
      total: result.total, // vem do retorno do withTx
      cliente: { nome: result.clienteNome },
      itens: result.itens
      // accessToken não disponível aqui; cliente usa link do e-mail de confirmação
    };

    if (para === 'pago') {
      await sendOrderPaid({ to: result.clienteEmail, order: orderForEmail }).catch(() => {});
    } else if (para === 'enviado') {
      await sendOrderShipped({
        to: result.clienteEmail,
        order: orderForEmail,
        previsaoEntrega: result.previsaoEntrega,
        observacao: result.observacaoEnvio
      }).catch(() => {});
    } else if (para === 'entregue') {
      await sendOrderDelivered({ to: result.clienteEmail, order: orderForEmail }).catch(() => {});
    } else if (para === 'cancelado' || para === 'devolvido') {
      await sendOrderCancelledOrReturned({
        to: result.clienteEmail,
        order: orderForEmail,
        tipo: para,
        motivo: result.motivo
      }).catch(() => {});
    }
  }

  return { pedidoId: result.pedidoId, status: result.status, estoqueDevolvido: result.estoqueDevolvido };
}

export async function listAdminOrders({ status, q, page = 1, limit = 20 } = {}, { db } = {}) {
  const p = Math.max(1, Number(page) || 1);
  const l = Math.min(100, Math.max(1, Number(limit) || 20));
  const where = [];
  const params = [];

  if (status) { params.push(status); where.push(`o.status = $${params.length}`); }
  if (q) {
    params.push(`%${q}%`);
    where.push(`(o.cliente_nome ILIKE $${params.length} OR o.public_id::text ILIKE $${params.length} OR o.id ILIKE $${params.length})`);
  }
  params.push(l, (p - 1) * l);

  const run = db ? (sql, args) => db.query(sql, args) : query;
  const { rows } = await run(
    `SELECT o.public_id, o.status, o.total_cents, o.criado_em, o.cliente_nome,
            COALESCE(SUM(oi.quantity), 0)::int AS itens,
            STRING_AGG(DISTINCT w.name, ', ') AS relogios,
            ARRAY_AGG(COALESCE(wi.url, NULLIF(trim(w.image_url), '')) ORDER BY oi.id)
              FILTER (WHERE COALESCE(wi.url, NULLIF(trim(w.image_url), '')) IS NOT NULL) AS images,
            COUNT(*) OVER()::int AS total
     FROM orders o
     LEFT JOIN order_items oi ON oi.order_id = o.id
     LEFT JOIN watches w ON w.id = oi.watch_id
     LEFT JOIN LATERAL (
       SELECT url FROM watch_images WHERE watch_id = oi.watch_id ORDER BY ordem LIMIT 1
     ) wi ON true
     ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
     GROUP BY o.id
     ORDER BY o.criado_em DESC
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );

  return {
    pedidos: rows.map(r => ({
      pedidoId: r.public_id, status: r.status, total: r.total_cents,
      criadoEm: r.criado_em, itens: r.itens, clienteNome: r.cliente_nome,
      relogios: r.relogios ?? '—', images: uniq(r.images)
    })),
    total: rows[0]?.total ?? 0, page: p, limit: l
  };
}

/** Detalhe com PII completo (só admin) + histórico de status. */
export async function getAdminOrder(publicId, { db } = {}) {
  const run = db ? (sql, args) => db.query(sql, args) : query;
  const { rows: [o] } = await run('SELECT * FROM orders WHERE public_id = $1', [publicId]);
  if (!o) return null;

  const { rows: itens } = await run(
    `SELECT oi.watch_id AS id, w.name, oi.quantity,
            oi.preco_unitario_cents AS "precoUnitario", oi.total_item_cents AS "totalItem",
            COALESCE(wi.url, NULLIF(trim(w.image_url), '')) AS "imageUrl"
     FROM order_items oi
     LEFT JOIN watches w ON w.id = oi.watch_id
     LEFT JOIN LATERAL (
       SELECT url FROM watch_images WHERE watch_id = oi.watch_id ORDER BY ordem LIMIT 1
     ) wi ON true
     WHERE oi.order_id = $1
     ORDER BY oi.id`,
    [o.id]
  );

  const { rows: historico } = await run(
    `SELECT de_status AS de, para_status AS para, motivo,
            estoque_devolvido AS "estoqueDevolvido", admin_user_id AS "adminUserId",
            created_at AS "criadoEm"
     FROM order_status_history
     WHERE order_id = $1
     ORDER BY id`,
    [o.id]
  );

  return {
    pedidoId: o.public_id,
    status: o.status,
    total: o.total_cents,
    itens,
    parcelamento: {
      metodo: o.metodo, parcelas: o.parcelas,
      valorParcela: o.valor_parcela_cents,
      valorUltimaParcela: o.valor_ultima_parcela_cents,
      totalComJuros: o.total_com_juros_cents
    },
    cliente: { nome: o.cliente_nome, email: o.cliente_email, whatsapp: o.cliente_whatsapp },
    endereco: {
      cep: o.endereco_cep, rua: o.endereco_rua, numero: o.endereco_numero,
      complemento: o.endereco_complemento, bairro: o.endereco_bairro,
      cidade: o.endereco_cidade, estado: o.endereco_estado
    },
    criadoEm: o.criado_em,
    pagoEm: o.pago_em,
    canceladoEm: o.cancelado_em,
    devolvidoEm: o.devolvido_em,
    enviadoEm: o.enviado_em,
    entregueEm: o.entregue_em,
    envio: {
      previsaoEntrega: o.previsao_entrega ?? null,
      observacao: o.observacao_envio ?? null
    },
    notaInterna: o.nota_interna,
    historico
  };
}

export async function listAudit({ action, entityType, page = 1, limit = 20 } = {}, { db } = {}) {
  const p = Math.max(1, Number(page) || 1);
  const l = Math.min(100, Math.max(1, Number(limit) || 20));
  const where = [];
  const params = [];

  if (action) { params.push(action); where.push(`action = $${params.length}`); }
  if (entityType) { params.push(entityType); where.push(`entity_type = $${params.length}`); }
  params.push(l, (p - 1) * l);

  const run = db ? (sql, args) => db.query(sql, args) : query;
  const { rows } = await run(
    `SELECT *, COUNT(*) OVER()::int AS total FROM admin_audit_log
     ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
     ORDER BY id DESC LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );

  // Miniaturas por entidade em lote (2 queries por página, nunca uma por evento).
  const ids = (tipo) => [...new Set(rows.filter(r => r.entity_type === tipo && r.entity_id).map(r => r.entity_id))];
  const watchIds = ids('watch'), orderIds = ids('order');
  const [relogios, pedidos] = await Promise.all([
    watchIds.length
      ? run(
        `SELECT w.id,
                ARRAY_AGG(COALESCE(wi.url, NULLIF(trim(w.image_url), '')))
                  FILTER (WHERE COALESCE(wi.url, NULLIF(trim(w.image_url), '')) IS NOT NULL) AS images
         FROM watches w
         LEFT JOIN LATERAL (
           SELECT url FROM watch_images WHERE watch_id = w.id ORDER BY ordem LIMIT 1
         ) wi ON true
         WHERE w.id = ANY($1) GROUP BY w.id`,
        [watchIds]
      )
      : { rows: [] },
    orderIds.length
      ? run(
        `SELECT o.public_id::text AS public_id,
                ARRAY_AGG(COALESCE(wi.url, NULLIF(trim(w.image_url), '')) ORDER BY oi.id)
                  FILTER (WHERE COALESCE(wi.url, NULLIF(trim(w.image_url), '')) IS NOT NULL) AS images
         FROM orders o
         LEFT JOIN order_items oi ON oi.order_id = o.id
         LEFT JOIN watches w ON w.id = oi.watch_id
         LEFT JOIN LATERAL (
           SELECT url FROM watch_images WHERE watch_id = oi.watch_id ORDER BY ordem LIMIT 1
         ) wi ON true
         WHERE o.public_id::text = ANY($1) GROUP BY o.id`,
        [orderIds]
      )
      : { rows: [] }
  ]);
  const fotos = new Map([
    ...relogios.rows.map(r => [`watch:${r.id}`, uniq(r.images)]),
    ...pedidos.rows.map(r => [`order:${r.public_id}`, uniq(r.images)])
  ]);

  return {
    eventos: rows.map((r) => {
      const images = fotos.get(`${r.entity_type}:${r.entity_id}`) ?? [];
      return {
        id: r.id, adminUserId: r.admin_user_id, action: r.action,
        entityType: r.entity_type, entityId: r.entity_id, before: r.before,
        after: r.after, ip: r.ip, userAgent: r.user_agent, criadoEm: r.created_at,
        imageUrl: images[0] ?? null, images
      };
    }),
    total: rows[0]?.total ?? 0, page: p, limit: l
  };
}

/** Cards + "precisa de ação" (10 itens por lista). */
export async function getAdminDashboard({ db } = {}) {
  const run = db ? (sql, args) => db.query(sql, args) : query;
  const { rows: [c] } = await run(
    `SELECT COUNT(*) FILTER (WHERE status = 'aguardando_pagamento')::int AS "aguardandoPagamento",
            COUNT(*) FILTER (WHERE status IN ('pago', 'confirmado', 'enviado', 'entregue'))::int AS "pagos",
            COUNT(*) FILTER (WHERE status IN ('cancelado', 'devolvido'))::int AS "canceladosOuDevolvidos"
     FROM orders`
  );
  const { rows: [baixo] } = await run(
    'SELECT COUNT(*)::int AS n FROM watches WHERE stock <= 2 AND active = true'
  );
  const { rows: pedidosAguardando } = await run(
    `SELECT o.public_id AS "pedidoId", o.cliente_nome AS "clienteNome",
            o.total_cents AS "total", o.criado_em AS "criadoEm",
            ARRAY_AGG(COALESCE(wi.url, NULLIF(trim(w.image_url), '')) ORDER BY oi.id)
              FILTER (WHERE COALESCE(wi.url, NULLIF(trim(w.image_url), '')) IS NOT NULL) AS images
     FROM orders o
     LEFT JOIN order_items oi ON oi.order_id = o.id
     LEFT JOIN watches w ON w.id = oi.watch_id
     LEFT JOIN LATERAL (
       SELECT url FROM watch_images WHERE watch_id = oi.watch_id ORDER BY ordem LIMIT 1
     ) wi ON true
     WHERE o.status = 'aguardando_pagamento'
     GROUP BY o.id
     ORDER BY o.criado_em ASC LIMIT 10`
  );
  const { rows: relogiosEstoqueBaixo } = await run(
    `SELECT w.id, w.name, w.stock,
            COALESCE((SELECT wi.url FROM watch_images wi WHERE wi.watch_id = w.id ORDER BY wi.ordem LIMIT 1),
                     NULLIF(trim(w.image_url), '')) AS "imageUrl"
     FROM watches w
     WHERE w.stock <= 2 AND w.active = true ORDER BY w.stock ASC, w.name ASC LIMIT 10`
  );
  return {
    cards: { ...c, estoqueBaixo: baixo.n },
    precisaAcao: {
      pedidosAguardando: pedidosAguardando.map(p => ({ ...p, images: uniq(p.images) })),
      relogiosEstoqueBaixo
    }
  };
}
