// services/catalog.js
// Catálogo via PostgreSQL (Supabase)

import { query, getClient } from '../db/pool.js';
import { listarImages, resolverImages } from './watchImages.js';
import { listarSpecItems } from './specItems.js';

const WATCH_SELECT = `SELECT w.*, br.id AS b_id, br.name AS b_name, br.slug AS b_slug, br.logo_url AS b_logo_url
  FROM watches w LEFT JOIN brands br ON br.id = w.brand_id`;

// db injetado só em teste; em produção usa o pool
const runDe = (db) => (db ? db.query.bind(db) : query);

/** Retorna o catálogo visível na loja (inativos ficam de fora) */
export async function getAllWatches({ db } = {}) {
  const run = runDe(db);
  const { rows } = await run(`${WATCH_SELECT} WHERE w.active = true ORDER BY w.featured DESC, w.created_at`);
  const imagens = await listarImages(run, rows.map((r) => r.id));
  const specs = await listarSpecItems(run, rows.map((r) => r.id));
  return rows.map((r) => mapWatch(r, imagens.get(r.id), specs.get(r.id)));
}

/** Busca relógio ativo por ID; inativo responde como inexistente na loja */
export async function getWatchById(id, { db } = {}) {
  const run = runDe(db);
  const { rows } = await run(`${WATCH_SELECT} WHERE w.id = $1 AND w.active = true`, [id]);
  if (!rows[0]) return null;
  const imagens = await listarImages(run, [rows[0].id]);
  const specs = await listarSpecItems(run, [rows[0].id]);
  return mapWatch(rows[0], imagens.get(rows[0].id), specs.get(rows[0].id));
}

/**
 * Valida existência e agrega quantidades por id antes de checar estoque
 * @param {Array} itens - [{ id, quantity }]
 * @returns {Object} { valid: boolean, errors: string[], watchesMap: Map }
 */
export async function validateStock(itens, { db } = {}) {
  const errors = [];
  const watchesMap = new Map();

  for (const { id, quantity } of itens) {
    const watch = await getWatchById(id, { db });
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
      // active = true fecha a corrida com uma desativação entre a validação e a baixa
      const { rowCount } = await exec.query(
        'UPDATE watches SET stock = stock - $2 WHERE id = $1 AND active = true AND stock >= $2',
        [id, quantity]
      );
      if (rowCount === 0) {
        const e = new Error(`Relógio indisponível ou estoque insuficiente para id ${id}`);
        e.statusCode = 400;
        throw e;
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
    caseSize: row.case_size ?? null,
    caseSizeMm: row.case_size_mm === null || row.case_size_mm === undefined ? null : Number(row.case_size_mm),
    caseSizeMmAll: Array.isArray(row.case_size_mm_all) ? row.case_size_mm_all.map(Number) : [],
    createdAt: row.created_at ?? null,
    price: row.price_cents,
    imageUrl: lista[0] ?? null,
    images: lista,
    stock: row.stock,
    featured: row.featured,
    description: row.description ?? null,
    movement: row.movement ?? null,
    brandId: row.brand_id ?? null,
    model: row.model ?? null,
    reference: row.reference ?? null,
    size: row.size ?? null,
    line: row.line ?? null,
    styles: row.styles ?? [],
    functions: row.functions ?? [],
    brand: row.b_id ? { id: row.b_id, name: row.b_name, slug: row.b_slug, logoUrl: row.b_logo_url ?? null } : null,
    specItems: specItems ?? []
  };
}