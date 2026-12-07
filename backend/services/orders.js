// services/orders.js
// Pedidos via PostgreSQL (Supabase)

import { createHash, createHmac, randomUUID } from 'node:crypto';
import { splitInstallments, calculateTotalWithInstallments } from '../utils/installments.js';
import { validateStock, decrementStock } from './catalog.js';
import { query, getClient } from '../db/pool.js';
import { env } from '../config/env.js';
import { sendOrderConfirmation } from './email.js';

export const STATUS_INICIAL = 'aguardando_pagamento';

// JSON com chaves ordenadas: o mesmo carrinho gera o mesmo hash
const estavel = (v) => JSON.stringify(v, (_, x) =>
  x && typeof x === 'object' && !Array.isArray(x)
    ? Object.fromEntries(Object.keys(x).sort().map(k => [k, x[k]]))
    : x);

/** Hash determinístico do payload relevante + userId */
export function fingerprint(payload, userId = null) {
  const { itens, cliente, endereco, pagamento } = payload;
  return createHash('sha256').update(estavel({
    itens: [...itens].map(({ id, quantity }) => ({ id, quantity })).sort((a, b) => a.id.localeCompare(b.id)),
    cliente, endereco, pagamento, userId
  })).digest('hex');
}

export const hashToken = (token) => createHash('sha256').update(token).digest('hex');
/** Token estável por pedido: o mesmo public_id sempre gera o mesmo token. */
export const newAccessToken = (publicId) => createHmac('sha256', env.orderTokenSecret)
  .update(`order:${publicId}`).digest('base64url');

/** Pedido completo a partir do banco; na versão pública só nome/cidade/estado */
async function pedidoDoBanco(exec, row, publico = false) {
  const run = (sql, params) => (exec.query ? exec.query(sql, params) : exec(sql, params));
  const { rows: items } = await run(
    `SELECT watch_id as id, quantity, preco_unitario_cents as "precoUnitario", total_item_cents as "totalItem"
     FROM order_items WHERE order_id = $1`,
    [row.id]
  );
  const { rows: watches } = await run('SELECT id, name FROM watches WHERE id = ANY($1)', [items.map(i => i.id)]);
  const nomes = Object.fromEntries(watches.map(w => [w.id, w.name]));

  const comun = {
    pedidoId: row.public_id ?? row.id,
    status: row.status,
    total: row.total_cents,
    itens: items.map(i => ({
      id: i.id, name: nomes[i.id] || '', quantity: i.quantity,
      precoUnitario: i.precoUnitario, totalItem: i.totalItem
    })),
    parcelamento: {
      metodo: row.metodo, parcelas: row.parcelas,
      valorParcela: row.valor_parcela_cents,
      valorUltimaParcela: row.valor_ultima_parcela_cents,
      totalComJuros: row.total_com_juros_cents
    },
    envio: {
      previsaoEntrega: row.previsao_entrega ?? null,
      observacao: row.observacao_envio ?? null,
      enviadoEm: row.enviado_em ?? null,
      entregueEm: row.entregue_em ?? null
    },
    criadoEm: row.criado_em
  };

  if (publico) return {
    ...comun,
    cliente: { nome: row.cliente_nome },
    endereco: { cidade: row.endereco_cidade, estado: row.endereco_estado }
  };

  return {
    ...comun,
    cliente: { nome: row.cliente_nome, email: row.cliente_email, whatsapp: row.cliente_whatsapp },
    endereco: {
      cep: row.endereco_cep, rua: row.endereco_rua, numero: row.endereco_numero,
      complemento: row.endereco_complemento, bairro: row.endereco_bairro,
      cidade: row.endereco_cidade, estado: row.endereco_estado
    }
  };
}

export const mesmoPayload = (row, hash) => row.payload_hash === hash;

/** Reutiliza pedido existente da mesma chave; nunca baixa estoque de novo */
async function reaproveitar(anterior, hash, client = null) {
  if (!mesmoPayload(anterior, hash)) {
    return { success: false, conflict: true, error: 'Conflito de idempotência' };
  }
  const own = !client;
  const exec = client ?? await getClient();
  try {
    if (own) await exec.query('BEGIN');
    const { rows: [atual] } = await exec.query(
      'SELECT * FROM orders WHERE id = $1 FOR UPDATE', [anterior.id]
    );
    if (!atual || !mesmoPayload(atual, hash)) {
      if (own) await exec.query('ROLLBACK').catch(() => {});
      return { success: false, conflict: true, error: 'Conflito de idempotência' };
    }
    // Mesmo token em todo replay: não invalida o comprovante de quem já recebeu
    const accessToken = newAccessToken(atual.public_id ?? atual.id);
    await exec.query('UPDATE orders SET access_token_hash = $2 WHERE id = $1', [atual.id, hashToken(accessToken)]);
    const pedido = await pedidoDoBanco(exec, atual);
    if (own) await exec.query('COMMIT');
    return { success: true, reused: true, pedido: { ...pedido, accessToken } };
  } catch (e) {
    if (own) await exec.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    if (own) exec.release();
  }
}

/**
 * Cria pedido em transação
 * @param {Object} payload - itens, cliente, endereco, pagamento
 * @param {string|null} userId - sub do JWT quando o cliente está logado
 * @param {string|null} idempotencyKey - chave do checkout
 * @returns {Object} { success, pedido? (com accessToken na criação), reused?, conflict?, errors? }
 */
export async function createOrder(payload, userId = null, idempotencyKey = null) {
  const { itens, cliente, endereco, pagamento } = payload;
  const hash = fingerprint(payload, userId);

  // 0. Replay: devolve o pedido original antes de consultar estoque
  if (idempotencyKey) {
    const { rows: [anterior] } = await query('SELECT * FROM orders WHERE idempotency_key = $1', [idempotencyKey]);
    if (anterior) return await reaproveitar(anterior, hash);
  }

  // 1. Valida estoque
  const { valid, errors, watchesMap } = await validateStock(itens);
  if (!valid) return { success: false, errors };

  // 2. Calcula subtotal
  let subtotal = 0;
  const itensDetalhados = [];

  for (const { watch, quantity } of watchesMap.values()) {
    const precoUnitario = watch.price;
    const totalItem = precoUnitario * quantity;
    subtotal += totalItem;
    itensDetalhados.push({
      id: watch.id, name: watch.name, quantity,
      precoUnitario, totalItem
    });
  }

  // 3. Parcelamento
  const { metodo, parcelas: parcelasCredito = 1 } = pagamento;
  const parcelas = metodo === 'credito' ? parcelasCredito : 1;
  const totalComJuros = metodo === 'credito' ? calculateTotalWithInstallments(subtotal, parcelas) : subtotal;
  const { valorParcela, valorUltimaParcela } = metodo === 'credito'
    ? splitInstallments(totalComJuros, parcelas)
    : { valorParcela: null, valorUltimaParcela: null };

  // 4. Gera ID e token de acesso (o token em claro nunca vai para o banco)
  const pedidoId = `PED-${Date.now()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
  const publicId = randomUUID();
  const criadoEm = new Date().toISOString();
  const accessToken = newAccessToken(publicId);

  // 5. Transação: baixa estoque + insere pedido + itens na mesma conexão
  const client = await getClient();
  try {
    await client.query('BEGIN');

    if (idempotencyKey) {
      const { rows: [anterior] } = await client.query(
        'SELECT * FROM orders WHERE idempotency_key = $1 FOR UPDATE', [idempotencyKey]
      );
      if (anterior) {
        const replay = await reaproveitar(anterior, hash, client);
        await client.query('COMMIT');
        return replay;
      }
    }

    await decrementStock(watchesMap, client);

    // orders
    const { rows: [inserido] } = await client.query(
      `INSERT INTO orders (
        id, status, total_cents, metodo, parcelas,
        valor_parcela_cents, valor_ultima_parcela_cents, total_com_juros_cents,
        cliente_nome, cliente_email, cliente_whatsapp,
        endereco_cep, endereco_rua, endereco_numero, endereco_complemento,
        endereco_bairro, endereco_cidade, endereco_estado, criado_em, user_id, public_id,
        idempotency_key, payload_hash, access_token_hash
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24)
      RETURNING public_id`,
      [
        pedidoId, STATUS_INICIAL, totalComJuros, metodo, parcelas,
        valorParcela, valorUltimaParcela, totalComJuros,
        cliente.nome, cliente.email, cliente.whatsapp,
        endereco.cep, endereco.rua, endereco.numero, endereco.complemento || null,
        endereco.bairro, endereco.cidade, endereco.estado, criadoEm, userId,
        publicId, idempotencyKey, hash, hashToken(accessToken)
      ]
    );

    // order_items
    for (const item of itensDetalhados) {
      await client.query(
        `INSERT INTO order_items (order_id, watch_id, quantity, preco_unitario_cents, total_item_cents)
         VALUES ($1,$2,$3,$4,$5)`,
        [pedidoId, item.id, item.quantity, item.precoUnitario, item.totalItem]
      );
    }

    await client.query('COMMIT');

    const pedido = {
        pedidoId: inserido.public_id ?? publicId,
        status: STATUS_INICIAL,
        total: totalComJuros,
        itens: itensDetalhados,
        parcelamento: {
          metodo,
          parcelas: metodo === 'credito' ? parcelas : 1,
          valorParcela,
          valorUltimaParcela,
          totalComJuros
        },
        cliente,
        endereco,
        criadoEm,
        accessToken // único momento em que o token em claro é devolvido
    };
    // Best effort: não bloqueia a resposta nem falha o pedido
    // shortcut: fire-and-forget pode ser cortado se o processo encerrar antes do fetch; aguardar/fila se necessário
    sendOrderConfirmation({ to: cliente.email, order: pedido, accessToken })
      .catch((e) => console.warn('[email] confirmação não enviada:', e.message));
    return { success: true, pedido };
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    // Concorrência: outro request gravou a mesma chave entre o SELECT e o INSERT
    if (idempotencyKey && e.code === '23505') {
      const { rows: [anterior] } = await query('SELECT * FROM orders WHERE idempotency_key = $1', [idempotencyKey]);
      if (anterior) return await reaproveitar(anterior, hash);
    }
    throw e;
  } finally {
    client.release();
  }
}

/**
 * Autoriza pelo token de acesso OU pelo user_id dono. Nunca por e-mail.
 */
export function canAccess(order, { token, userId } = {}) {
  if (userId && order.user_id === userId) return true;
  // O hash guardado é do token; aceita o determinístico e os aleatórios antigos
  return Boolean(token) && order.access_token_hash === hashToken(token);
}

/**
 * Busca pedido pelo public_id com token OU user_id do dono.
 * @returns {Object|null} Pedido público (sem dados pessoais, token ou hash)
 */
export async function getOrder(publicId, { token, userId } = {}) {
  // public_id é uuid: id malformado nunca chega ao Postgres (evita 500 de cast)
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(publicId)) return null;
  if (!token && !userId) return null;

  const { rows } = await query('SELECT * FROM orders WHERE public_id = $1', [publicId]);
  if (!rows[0] || !canAccess(rows[0], { token, userId })) return null;

  const pedido = await pedidoDoBanco(query, rows[0], true);
  const { rows: historico } = await query(
    `SELECT para_status AS status, created_at AS "criadoEm", motivo
     FROM order_status_history WHERE order_id = $1 ORDER BY id ASC`,
    [rows[0].id]
  );
  return { ...pedido, timeline: historico };
}

/**
 * Histórico do cliente: últimos 50 pedidos, mais recentes primeiro.
 * itens = soma das quantidades do pedido.
 */
export async function listOrdersByUser(userId) {
  const { rows } = await query(
    `SELECT o.public_id, o.status, o.total_cents, o.criado_em, COALESCE(SUM(oi.quantity), 0)::int AS itens
     FROM orders o
     LEFT JOIN order_items oi ON oi.order_id = o.id
     WHERE o.user_id = $1
     GROUP BY o.id
     ORDER BY o.criado_em DESC
     LIMIT 50`,
    [userId]
  );

  return rows.map(r => ({
    pedidoId: r.public_id,
    status: r.status,
    total: r.total_cents,
    criadoEm: r.criado_em,
    itens: r.itens
  }));
}
