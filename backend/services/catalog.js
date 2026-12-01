// services/catalog.js
// Lógica de catálogo (busca, validação de existência, controle de estoque)

import { watches } from '../data/watches.js';

/**
 * Retorna todo o catálogo
 * @returns {Array} Lista de relógios
 */
export function getAllWatches() {
  return watches;
}

/**
 * Busca relógio por ID
 * @param {string} id
 * @returns {Object|null} Relógio ou null se não encontrado
 */
export function getWatchById(id) {
  return watches.find(w => w.id === id) || null;
}

/**
 * Valida existência e agrega quantidades por id antes de checar estoque
 * @param {Array} itens - [{ id, quantity }]
 * @returns {Object} { valid: boolean, errors: string[], watchesMap: Map }
 */
export function validateStock(itens) {
  const errors = [];
  const watchesMap = new Map();

  for (const { id, quantity } of itens) {
    const watch = getWatchById(id);
    if (!watch) {
      errors.push(`Relógio "${id}" não encontrado no catálogo`);
      continue;
    }
    watchesMap.set(id, { watch, quantity: (watchesMap.get(id)?.quantity ?? 0) + quantity });
  }

  for (const { watch, quantity } of watchesMap.values()) {
    if (quantity > watch.stock) {
      errors.push(`Estoque insuficiente para "${watch.name}" (disponível: ${watch.stock}, solicitado: ${quantity})`);
    }
  }

  return { valid: errors.length === 0, errors, watchesMap };
}

/**
 * Decrementa estoque dos itens após confirmação do pedido
 * @param {Map} watchesMap - Mapa de itens validados { id: { watch, quantity } }
 */
export function decrementStock(watchesMap) {
  for (const { watch, quantity } of watchesMap.values()) {
    watch.stock -= quantity;
  }
}