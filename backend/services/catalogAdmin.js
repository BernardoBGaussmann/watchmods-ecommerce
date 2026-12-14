// services/catalogAdmin.js
// Catálogo do painel admin: CRUD com soft delete e ajuste de estoque auditado
import { randomUUID } from 'node:crypto';
import { query } from '../db/pool.js';
import { withTx } from './tx.js';
import { erro, motivoValido, writeAudit } from './admin.js';

const CAMPOS = {
  name: 'name', description: 'description', priceCents: 'price_cents',
  caseSize: 'case_size', imageUrl: 'image_url', stock: 'stock',
  featured: 'featured', movement: 'movement', active: 'active'
};

const mapRelogio = (r) => ({
  id: r.id, name: r.name, description: r.description, caseSize: r.case_size,
  priceCents: r.price_cents, imageUrl: r.image_url, stock: r.stock,
  featured: r.featured, movement: r.movement ?? null, active: r.active, updatedAt: r.updated_at
});

const mapMovimento = (r) => ({
  id: r.id, watchId: r.watch_id, delta: r.delta, motivo: r.motivo,
  adminUserId: r.admin_user_id, criadoEm: r.created_at
});

/** Movimento vazio/null vira null; senão o texto aparado. */
const normalizarMovement = (v) => (typeof v === 'string' && v.trim() ? v.trim() : null);

/** Validação compartilhada por create (completo) e update (parcial). */
export function validarRelogio(dados, parcial = false) {
  const erros = [];
  const tem = (k) => !parcial || k in dados;

  if (tem('name') && (typeof dados.name !== 'string' || dados.name.trim().length < 2))
    erros.push('Nome inválido');
  if (tem('priceCents') && (!Number.isInteger(dados.priceCents) || dados.priceCents <= 0))
    erros.push('Preço deve ser inteiro em centavos > 0');
  if (tem('stock') && (!Number.isInteger(dados.stock) || dados.stock < 0))
    erros.push('Estoque deve ser inteiro >= 0');
  if (tem('caseSize') && (typeof dados.caseSize !== 'string' || !dados.caseSize.trim()))
    erros.push('Caixa inválida');
  if (tem('imageUrl')) {
    try {
      const url = new URL(dados.imageUrl);
      if (!['https:', 'data:'].includes(url.protocol)) erros.push('imageUrl deve ser https:// ou data:image');
    } catch { erros.push('imageUrl inválida'); }
  }
  if (dados.movement !== undefined && dados.movement !== null &&
      (typeof dados.movement !== 'string' || dados.movement.trim().length > 60))
    erros.push('Movimento inválido (máx. 60 caracteres)');
  for (const k of ['featured', 'active'])
    if (k in dados && typeof dados[k] !== 'boolean') erros.push(`${k} deve ser boolean`);

  return erros;
}

const validarOuFalhar = (dados, parcial) => {
  const erros = validarRelogio(dados, parcial);
  if (erros.length) throw erro(400, erros.join('; '));
};

export async function createWatch(dados, ctx = {}, { db } = {}) {
  validarOuFalhar(dados);
  const id = randomUUID();

  return withTx(async (exec) => {
    const { rows: [relogio] } = await exec.query(
      `INSERT INTO watches (id, name, description, price_cents, image_url, case_size, stock, featured, movement)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
      [id, dados.name.trim(), dados.description ?? null, dados.priceCents,
        dados.imageUrl.trim(), dados.caseSize.trim(), dados.stock, dados.featured,
        normalizarMovement(dados.movement)]
    );
    // Buscar email do admin
    let adminEmail = null;
    if (ctx.adminUserId) {
      const { rows: [adm] } = await exec.query('SELECT email FROM auth.users WHERE id = $1', [ctx.adminUserId]);
      adminEmail = adm?.email ?? null;
    }
    await writeAudit(exec, {
      ...ctx, action: 'relogio.criar', entityType: 'watch', entityId: id,
      after: { ...mapRelogio(relogio), adminEmail }
    });
    return mapRelogio(relogio);
  }, db);
}

export async function updateWatch(id, dados, ctx = {}, { db } = {}) {
  validarOuFalhar(dados, true);

  const campos = Object.keys(CAMPOS).filter(k => k in dados);
  if (!campos.length) throw erro(400, 'Nenhum campo para atualizar');

  return withTx(async (exec) => {
    const { rows: [antes] } = await exec.query('SELECT * FROM watches WHERE id = $1 FOR UPDATE', [id]);
    if (!antes) throw erro(404, 'Relógio não encontrado');

    const sets = campos.map((k, i) => `${CAMPOS[k]} = $${i + 2}`);
    const valores = campos.map(k => k === 'movement' ? normalizarMovement(dados[k])
      : typeof dados[k] === 'string' ? dados[k].trim() : dados[k]);
    const { rows: [depois] } = await exec.query(
      `UPDATE watches SET ${sets.join(', ')}, updated_at = now() WHERE id = $1 RETURNING *`,
      [id, ...valores]
    );
    // Buscar email do admin
    let adminEmail = null;
    if (ctx.adminUserId) {
      const { rows: [adm] } = await exec.query('SELECT email FROM auth.users WHERE id = $1', [ctx.adminUserId]);
      adminEmail = adm?.email ?? null;
    }
    await writeAudit(exec, {
      ...ctx, action: 'relogio.atualizar', entityType: 'watch', entityId: id,
      before: { ...mapRelogio(antes), adminEmail }, after: { ...mapRelogio(depois), adminEmail }
    });
    return mapRelogio(depois);
  }, db);
}

export async function adjustStock(id, opts = {}, { db } = {}) {
  const { delta, motivo, ...ctx } = opts;
  if (!Number.isInteger(delta) || delta === 0) throw erro(400, 'delta deve ser inteiro diferente de 0');
  if (!motivoValido(motivo)) throw erro(400, 'Motivo obrigatório');

  return withTx(async (exec) => {
    const { rows: [relogio] } = await exec.query(
      `UPDATE watches SET stock = stock + $2, updated_at = now()
       WHERE id = $1 AND stock + $2 >= 0 RETURNING *`,
      [id, delta]
    );
    if (!relogio) {
      const { rows: [existe] } = await exec.query('SELECT 1 FROM watches WHERE id = $1', [id]);
      throw erro(existe ? 409 : 404, existe ? 'Estoque insuficiente' : 'Relógio não encontrado');
    }

    const { rows: [movimento] } = await exec.query(
      `INSERT INTO stock_movements (watch_id, delta, motivo, admin_user_id)
       VALUES ($1,$2,$3,$4) RETURNING *`,
      [id, delta, motivo.trim(), ctx.adminUserId ?? null]
    );
    // Buscar email do admin
    let adminEmail = null;
    if (ctx.adminUserId) {
      const { rows: [adm] } = await exec.query('SELECT email FROM auth.users WHERE id = $1', [ctx.adminUserId]);
      adminEmail = adm?.email ?? null;
    }
    await writeAudit(exec, {
      ...ctx, action: 'relogio.estoque', entityType: 'watch', entityId: id,
      before: { name: relogio.name, stock: relogio.stock - delta, adminEmail },
      after: { name: relogio.name, stock: relogio.stock, delta, motivo, adminEmail }
    });
    return { relogio: mapRelogio(relogio), movimento: mapMovimento(movimento) };
  }, db);
}

export async function listAdminWatches({ includeInactive = false, page = 1, limit = 20 } = {}, { db } = {}) {
  const p = Math.max(1, Number(page) || 1);
  const l = Math.min(100, Math.max(1, Number(limit) || 20));
  const run = db ? (sql, args) => db.query(sql, args) : query;
  const { rows } = await run(
    `SELECT *, COUNT(*) OVER()::int AS total
     FROM watches ${includeInactive ? '' : 'WHERE active = true'}
     ORDER BY created_at DESC LIMIT $1 OFFSET $2`,
    [l, (p - 1) * l]
  );
  return {
    relogios: rows.map(mapRelogio),
    total: rows[0]?.total ?? 0, page: p, limit: l
  };
}
