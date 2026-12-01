// services/catalog.js
// Catálogo via PostgreSQL (Supabase)

import { query } from '../db/pool.js';

/** Retorna todo o catálogo */
export async function getAllWatches() {
  const { rows } = await query('SELECT * FROM watches ORDER BY featured DESC, created_at');
  return rows.map(mapWatch);
}

/** Busca relógio por ID */
export async function getWatchById(id) {
  const { rows } = await query('SELECT * FROM watches WHERE id = $1', [id]);
  return rows[0] ? mapWatch(rows[0]) : null;
}

/**
 * Valida existência e agrega quantidades por id antes de checar estoque
 * @param {Array} itens - [{ id, quantity }]
 * @returns {Object} { valid: boolean, errors: string[], watchesMap: Map }
 */
export async function validateStock(itens) {
  const errors = [];
  const watchesMap = new Map();

  for (const { id, quantity } of itens) {
    const watch = await getWatchById(id);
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
 * Decrementa estoque dos itens em transação
 * @param {Map} watchesMap - { id: { watch, quantity } }
 */
export async function decrementStock(watchesMap) {
  const client = await query('BEGIN');
  try {
    for (const [id, { quantity }] of watchesMap) {
      const { rowCount } = await query(
        'UPDATE watches SET stock = stock - $2 WHERE id = $1 AND stock >= $2',
        [id, quantity]
      );
      if (rowCount === 0) {
        throw new Error(`Estoque insuficiente ou concorrência para id ${id}`);
      }
    }
    await query('COMMIT');
  } catch (e) {
    await query('ROLLBACK');
    throw e;
  }
}

function mapWatch(row) {
  return {
    id: row.id,
    name: row.name,
    caseSize: row.case_size,
    price: row.price_cents,
    imageUrl: row.image_url,
    stock: row.stock,
    featured: row.featured,
    movement: 'Automático'
  };
}