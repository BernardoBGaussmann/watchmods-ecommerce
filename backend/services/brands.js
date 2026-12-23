// services/brands.js
// Marcas do catálogo: CRUD com logo SVG validado guardado como data URL
import { randomUUID } from 'node:crypto';
import { query } from '../db/pool.js';

export const MAX_SVG_BYTES = 512 * 1024;
export const MAX_DESCRICAO = 5000;

const erro = (status, msg) => Object.assign(new Error(msg), { status });

const run = ({ db } = {}) => (db ? (sql, args) => db.query(sql, args) : query);

export function slugify(name) {
  const slug = String(name ?? '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || 'marca';
}

export function assertSvg(svg) {
  if (typeof svg !== 'string' || !svg.trim())
    throw erro(400, 'Logo SVG inválido: envie um arquivo SVG.');
  if (Buffer.byteLength(svg, 'utf8') > MAX_SVG_BYTES)
    throw erro(400, 'Logo SVG inválido: arquivo maior que 512KB.');
  if (!/<svg[\s>]/i.test(svg))
    throw erro(400, 'Logo SVG inválido: o conteúdo não é um SVG.');
  if (/<script|foreignobject|javascript:|<iframe|<object/i.test(svg) || /\son[a-z]+\s*=/i.test(svg))
    throw erro(400, 'Logo SVG inválido: conteúdo não permitido no logo.');
  return svg.trim();
}

export function svgToLogoUrl(svg) {
  return 'data:image/svg+xml;base64,' + Buffer.from(assertSvg(svg), 'utf8').toString('base64');
}

export function mapBrand(row) {
  const brand = {
    id: row.id, name: row.name, slug: row.slug,
    logoUrl: row.logo_url ?? null, description: row.description ?? null
  };
  if (row.watch_count !== undefined) brand.watchCount = Number(row.watch_count);
  return brand;
}

// Texto da marca: '' ou null limpa; undefined mantém (update)
const normalizarDescricao = (description) => {
  if (description === undefined || description === null) return null;
  if (typeof description !== 'string') throw erro(400, 'Descrição da marca inválida.');
  const texto = description.trim();
  if (texto.length > MAX_DESCRICAO) throw erro(400, `Descrição da marca muito longa (máx. ${MAX_DESCRICAO} caracteres).`);
  return texto || null;
};

const nomeValido = (name) =>
  typeof name === 'string' && name.trim().length >= 2;

export async function listBrands({ db } = {}) {
  const { rows } = await run({ db })(
    'SELECT b.*, COUNT(w.id)::int AS watch_count FROM brands b LEFT JOIN watches w ON w.brand_id = b.id GROUP BY b.id ORDER BY b.name'
  );
  return rows.map(mapBrand);
}

export async function getBrandById(id, { db } = {}) {
  const { rows } = await run({ db })('SELECT * FROM brands WHERE id = $1', [id]);
  return rows[0] ? mapBrand(rows[0]) : null;
}

export async function createBrand({ name, logoSvg, description } = {}, { db } = {}) {
  if (!nomeValido(name)) throw erro(400, 'Nome da marca inválido (mín. 2 caracteres).');
  const nome = name.trim();
  const descricao = normalizarDescricao(description);
  try {
    const { rows } = await run({ db })(
      'INSERT INTO brands (id, name, slug, logo_url, description) VALUES ($1, $2, $3, $4, $5) RETURNING *',
      [randomUUID(), nome, slugify(nome), logoSvg ? svgToLogoUrl(logoSvg) : null, descricao]
    );
    return mapBrand(rows[0]);
  } catch (e) {
    if (e.code === '23505') throw erro(409, 'Já existe uma marca com esse nome.');
    throw e;
  }
}

export async function updateBrand(id, { name, logoSvg, description } = {}, { db } = {}) {
  if (!(await getBrandById(id, { db }))) throw erro(404, 'Marca não encontrada.');

  const sets = [], valores = [];
  if (name !== undefined) {
    if (!nomeValido(name)) throw erro(400, 'Nome da marca inválido (mín. 2 caracteres).');
    sets.push(`name = $${valores.length + 2}`, `slug = $${valores.length + 3}`);
    valores.push(name.trim(), slugify(name));
  }
  if (logoSvg !== undefined) {
    sets.push(`logo_url = $${valores.length + 2}`);
    valores.push(logoSvg === null || (typeof logoSvg === 'string' && !logoSvg.trim())
      ? null : svgToLogoUrl(logoSvg));
  }
  if (description !== undefined) {
    sets.push(`description = $${valores.length + 2}`);
    valores.push(normalizarDescricao(description));
  }
  if (!sets.length) throw erro(400, 'Nenhum campo para atualizar.');

  try {
    const { rows } = await run({ db })(
      `UPDATE brands SET ${sets.join(', ')} WHERE id = $1 RETURNING *`,
      [id, ...valores]
    );
    return mapBrand(rows[0]);
  } catch (e) {
    if (e.code === '23505') throw erro(409, 'Já existe uma marca com esse nome.');
    throw e;
  }
}

export async function deleteBrand(id, { db } = {}) {
  const runDb = run({ db });
  if (!(await getBrandById(id, { db }))) throw erro(404, 'Marca não encontrada.');
  const { rows } = await runDb('SELECT COUNT(*) AS total FROM watches WHERE brand_id = $1', [id]);
  if (Number(rows[0]?.total ?? 0) > 0)
    throw erro(409, 'Esta marca possui relógios vinculados e não pode ser apagada.');
  await runDb('DELETE FROM brands WHERE id = $1', [id]);
  return true;
}
