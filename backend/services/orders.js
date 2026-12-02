// services/orders.js
// Pedidos via PostgreSQL (Supabase)

import { splitInstallments, calculateTotalWithInstallments } from '../utils/installments.js';
import { validateStock, decrementStock } from './catalog.js';
import { query, getClient } from '../db/pool.js';

/**
 * Cria pedido em transação
 * @returns {Object} { success: boolean, errors?: string[], pedido?: Object }
 */
export async function createOrder(payload) {
  const { itens, cliente, endereco, pagamento } = payload;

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
      id: watch.id,
      name: watch.name,
      quantity,
      precoUnitario,
      totalItem
    });
  }

  // 3. Parcelamento
  const { metodo, parcelas: parcelasCredito = 1 } = pagamento;
  const parcelas = metodo === 'credito' ? parcelasCredito : 1;
  const totalComJuros = metodo === 'credito' ? calculateTotalWithInstallments(subtotal, parcelas) : subtotal;
  const { valorParcela, valorUltimaParcela } = metodo === 'credito'
    ? splitInstallments(totalComJuros, parcelas)
    : { valorParcela: null, valorUltimaParcela: null };

  // 4. Gera ID
  const pedidoId = `PED-${Date.now()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
  const criadoEm = new Date().toISOString();

  // 5. Transação: baixa estoque + insere pedido + itens na mesma conexão
  const client = await getClient();
  try {
    await client.query('BEGIN');

    await decrementStock(watchesMap, client);

    // orders
    await client.query(
      `INSERT INTO orders (
        id, status, total_cents, metodo, parcelas,
        valor_parcela_cents, valor_ultima_parcela_cents, total_com_juros_cents,
        cliente_nome, cliente_email, cliente_whatsapp,
        endereco_cep, endereco_rua, endereco_numero, endereco_complemento,
        endereco_bairro, endereco_cidade, endereco_estado, criado_em
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19)`,
      [
        pedidoId, 'confirmado', totalComJuros, metodo, parcelas,
        valorParcela, valorUltimaParcela, totalComJuros,
        cliente.nome, cliente.email, cliente.whatsapp,
        endereco.cep, endereco.rua, endereco.numero, endereco.complemento || null,
        endereco.bairro, endereco.cidade, endereco.estado, criadoEm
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
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    client.release();
  }

  return {
    success: true,
    pedido: {
      pedidoId,
      status: 'confirmado',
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
      criadoEm
    }
  };
}

/**
 * Busca pedido por id + e-mail (case-insensitive)
 * @returns {Object|null} Pedido público (sem e-mail/WhatsApp/endereço completo)
 */
export async function getOrder(pedidoId, email) {
  const { rows } = await query(
    `SELECT * FROM orders WHERE id = $1 AND lower(cliente_email) = lower($2)`,
    [pedidoId, String(email).trim()]
  );
  if (!rows[0]) return null;

  const o = rows[0];
  const { rows: items } = await query(
    `SELECT watch_id as id, quantity, preco_unitario_cents as "precoUnitario", total_item_cents as "totalItem"
     FROM order_items WHERE order_id = $1`,
    [pedidoId]
  );

  // Nomes dos relógios para o response
  const { rows: watches } = await query(
    `SELECT id, name FROM watches WHERE id = ANY($1)`,
    [items.map(i => i.id)]
  );
  const nameMap = Object.fromEntries(watches.map(w => [w.id, w.name]));

  return {
    pedidoId: o.id,
    status: o.status,
    total: o.total_cents,
    itens: items.map(i => ({
      id: i.id,
      name: nameMap[i.id] || '',
      quantity: i.quantity,
      precoUnitario: i.precoUnitario,
      totalItem: i.totalItem
    })),
    parcelamento: {
      metodo: o.metodo,
      parcelas: o.parcelas,
      valorParcela: o.valor_parcela_cents,
      valorUltimaParcela: o.valor_ultima_parcela_cents,
      totalComJuros: o.total_com_juros_cents
    },
    cliente: { nome: o.cliente_nome },
    endereco: { cidade: o.endereco_cidade, estado: o.endereco_estado },
    criadoEm: o.criado_em
  };
}