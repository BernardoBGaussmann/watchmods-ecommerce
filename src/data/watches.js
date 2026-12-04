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
  return (price / 100).toLocaleString('pt-BR', {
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
    const { unavailable: _unavailable, ...rest } = item;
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

// Parcelamento: fonte única compartilhada com o backend (shared/installments.js)
export { INSTALLMENT_RATES, calculateInstallments } from '../../shared/installments.js';
