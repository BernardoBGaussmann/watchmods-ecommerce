// services/orders.js
// Lógica de criação de pedido (validação + cálculo de totais + baixa de estoque)

import { splitInstallments, calculateTotalWithInstallments } from '../utils/installments.js';
import { validateStock, decrementStock } from './catalog.js';

// Pedidos em memória (shortcut: sem TTL/limite; persistência e LGPD são outro recorte)
const pedidos = new Map();

/**
 * Busca pedido por id + e-mail do cliente (case-insensitive, sem revelar existência)
 * @returns {Object|null} Pedido sem dados pessoais além de nome/cidade/estado
 */
export function getOrder(pedidoId, email) {
  const pedido = pedidos.get(pedidoId);
  const confere = pedido && pedido.cliente.email.trim().toLowerCase() === String(email).trim().toLowerCase();
  if (!confere) return null;
  const { cliente, endereco, ...resto } = pedido;
  return { ...resto, cliente: { nome: cliente.nome }, endereco: { cidade: endereco.cidade, estado: endereco.estado } };
}

/**
 * Cria um pedido válido a partir do payload
 * @param {Object} payload - Body validado do POST /pedidos
 * @returns {Object} { success: boolean, errors?: string[], pedido?: Object }
 */
export function createOrder(payload) {
  const { itens, cliente, endereco, pagamento } = payload;

  // 1. Valida estoque
  const { valid, errors, watchesMap } = validateStock(itens);
  if (!valid) return { success: false, errors };

  // 2. Calcula subtotal (soma de price * quantity) em centavos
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

  // 3. Parcelamento no TOTAL: crédito 1x-12x tem juros, Pix é à vista
  const { metodo, parcelas: parcelasCredito = 1 } = pagamento;
  const parcelas = metodo === 'credito' ? parcelasCredito : 1;
  const totalComJuros = metodo === 'credito' ? calculateTotalWithInstallments(subtotal, parcelas) : subtotal;
  const { valorParcela, valorUltimaParcela } = metodo === 'credito'
    ? splitInstallments(totalComJuros, parcelas)
    : { valorParcela: null, valorUltimaParcela: null };

  // 4. Gera ID do pedido (timestamp + random)
  const pedidoId = `PED-${Date.now()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;

  // 5. Dá baixa no estoque e guarda o pedido para consulta
  decrementStock(watchesMap);

  const pedido = {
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
    criadoEm: new Date().toISOString()
  };

  pedidos.set(pedidoId, pedido);
  return { success: true, pedido };
}