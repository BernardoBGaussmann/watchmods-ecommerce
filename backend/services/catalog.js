// services/catalog.js
// Catálogo via PostgreSQL (Supabase)

import { query, getClient } from '../db/pool.js';
import { listarImages, resolverImages } from './watchImages.js';
import { listarSpecItems } from './specItems.js';

const WATCH_SELECT = `SELECT w.*, br.id AS b_id, br.name AS b_name, br.slug AS b_slug, br.logo_url AS b_logo_url
  FROM watches w LEFT JOIN brands br ON br.id = w.brand_id`;

/** Retorna todo o catálogo */
export async function getAllWatches() {
  const { rows } = await query(`${WATCH_SELECT} ORDER BY w.featured DESC, w.created_at`);
  const imagens = await listarImages(query, rows.map((r) => r.id));
  const specs = await listarSpecItems(query, rows.map((r) => r.id));
  return rows.map((r) => mapWatch(r, imagens.get(r.id), specs.get(r.id)));
}

/** Busca relógio por ID */
export async function getWatchById(id) {
  const { rows } = await query(`${WATCH_SELECT} WHERE w.id = $1`, [id]);
  if (!rows[0]) return null;
  const imagens = await listarImages(query, [rows[0].id]);
  const specs = await listarSpecItems(query, [rows[0].id]);
  return mapWatch(rows[0], imagens.get(rows[0].id), specs.get(rows[0].id));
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
export async function decrementStock(watchesMap, client = null) {
  // Um client dedicado mantém BEGIN/UPDATE/COMMIT na mesma conexão.
  const exec = client ?? await getClient();
  const ownsClient = !client;
  try {
    if (ownsClient) await exec.query('BEGIN');
    for (const [id, { quantity }] of watchesMap) {
      const { rowCount } = await exec.query(
        'UPDATE watches SET stock = stock - $2 WHERE id = $1 AND stock >= $2',
        [id, quantity]
      );
      if (rowCount === 0) {
        throw new Error(`Estoque insuficiente ou concorrência para id ${id}`);
      }
    }
    if (ownsClient) await exec.query('COMMIT');
  } catch (e) {
    if (ownsClient) await exec.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    if (ownsClient) exec.release();
  }
}

export function mapWatch(row, images, specItems) {
  const lista = resolverImages(row, images);
  return {
    id: row.id,
    name: row.name,
    caseSize: row.case_size,
    price: row.price_cents,
    imageUrl: lista[0] ?? row.image_url,
    images: lista,
    stock: row.stock,
    featured: row.featured,
    description: row.description ?? null,
    movement: row.movement ?? null,
    brandId: row.brand_id ?? null,
    model: row.model ?? null,
    internalCode: row.internal_code ?? null,
    reference: row.reference ?? null,
    size: row.size ?? null,
    line: row.line ?? null,
    brand: row.b_id ? { id: row.b_id, name: row.b_name, slug: row.b_slug, logoUrl: row.b_logo_url ?? null } : null,
    specItems: specItems ?? []
  };
}