/**
 * Data Module - WatchModsBR
 * Funções para buscar catálogo do backend
 * O backend é a fonte da verdade para preços, estoque e parcelamento
 */

import { fetchWatches } from '../api.js';

/**
 * Busca catálogo do backend
 * @returns {Promise<Array>} Lista de relógios com price em centavos, stock, etc.
 */
export async function getWatches() {
  return fetchWatches();
}

/**
 * Busca um relógio específico por ID
 * @param {string} id
 * @returns {Promise<Object|null>} Relógio ou null
 */
export async function getWatchById(id) {
  const watches = await getWatches();
  return watches.find(w => w.id === id) || null;
}

/**
 * Formata preço de centavos para string BRL
 * @param {number} price - Preço em centavos
 * @returns {string} Preço formatado (ex: "R$ 12.500,00")
 */
export function formatPrice(price) {
  return price.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

/**
 * Reconcilia o carrinho com o catálogo do backend
 * Atualiza nome/preço/imagem/estoque, limita ao estoque e marca itens que saíram do catálogo
 * @param {Array} cart - Itens do carrinho
 * @param {Array} catalog - Catálogo atual (`getWatches()`)
 * @returns {Array} Novo carrinho
 */
export function reconcileCart(cart, catalog) {
  const byId = new Map(catalog.map((watch) => [watch.id, watch]));
  return cart.map((item) => {
    const watch = byId.get(item.id);
    if (!watch || !(watch.stock > 0)) return { ...item, unavailable: true };
    const { unavailable, ...rest } = item;
    // priceChangedFrom é mantido até o pedido para avisar o cliente antes de finalizar
    return {
      ...rest,
      name: watch.name,
      price: watch.price,
      imageUrl: watch.imageUrl,
      stock: watch.stock,
      quantity: Math.max(1, Math.min(item.quantity, watch.stock)),
      priceChangedFrom: item.price !== watch.price ? item.price : item.priceChangedFrom,
    };
  });
}

/**
 * Tabela fixa de taxas de parcelamento (apenas para exibição no frontend)
 * Cálculo canônico: backend/utils/installments.js — manter as duas em sincronia
 */
export const INSTALLMENT_RATES = {
  1: 3.16,
  2: 4.51,
  3: 5.29,
  4: 6.07,
  5: 6.85,
  6: 7.63,
  7: 8.41,
  8: 9.20,
  9: 9.98,
  10: 10.76,
  11: 11.54,
  12: 12.32,
};

/**
 * Calcula as 12 opções de parcelamento para um preço base (apenas exibição)
 * @param {number} pixPrice - Preço base (Pix) do produto em centavos
 * @returns {Array<{installments: number, totalAmount: number, installmentAmount: number, valorUltimaParcela: number}>}
 *   Array de 1x a 12x; a última parcela absorve o arredondamento (igual ao backend)
 */
export function calculateInstallments(pixPrice) {
  return Object.entries(INSTALLMENT_RATES).map(([n, rate]) => {
    const installments = Number(n);
    const totalAmount = Math.round(pixPrice * (1 + rate / 100));
    const installmentAmount = Math.round(totalAmount / installments);

    return {
      installments,
      totalAmount,
      installmentAmount,
      valorUltimaParcela: totalAmount - installmentAmount * (installments - 1),
    };
  });
}
