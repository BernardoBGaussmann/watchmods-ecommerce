// services/catalogAdmin.js
// Catálogo do painel admin: CRUD com soft delete e ajuste de estoque auditado
import { randomUUID } from 'node:crypto';
import { query } from '../db/pool.js';
import { withTx } from './tx.js';
import { erro, motivoValido, writeAudit } from './admin.js';
import { getBrandById } from './brands.js';
import { normalizarImages, imagemValida, listarImages, substituirImages } from './watchImages.js';
import { normalizarSpecItems, listarSpecItems, substituirSpecItems } from './specItems.js';
import { removeStorageImages } from './imageStorage.js';
import { MOVEMENT_OPTIONS, STYLE_OPTIONS, FUNCTION_OPTIONS, normalizeMovement, parseCaseSizeMm, parseCaseSizeMmAll } from '../../shared/catalog.js';

const CAMPOS = {
  name: 'name', description: 'description', priceCents: 'price_cents',
  caseSize: 'case_size', imageUrl: 'image_url', stock: 'stock',
  featured: 'featured', movement: 'movement', active: 'active',
  brandId: 'brand_id', model: 'model',
  internalCode: 'internal_code', reference: 'reference', size: 'size', line: 'line',
  styles: 'styles', functions: 'functions'
};

const mapRelogio = (r, images, specItems) => ({
  id: r.id, name: r.name, description: r.description, caseSize: r.case_size,
  priceCents: r.price_cents, imageUrl: r.image_url ?? null, stock: r.stock,
  featured: r.featured, movement: r.movement ?? null, active: r.active, updatedAt: r.updated_at,
  brandId: r.brand_id ?? null, model: r.model ?? null,
  internalCode: r.internal_code ?? null, reference: r.reference ?? null,
  size: r.size ?? null, line: r.line ?? null,
  styles: r.styles ?? [], functions: r.functions ?? [],
  brand: r.b_id ? { id: r.b_id, name: r.b_name, slug: r.b_slug, logoUrl: r.b_logo_url ?? null } : null,
  images: images ?? (r.image_url ? [r.image_url] : []),
  specItems: specItems ?? [],
  // Só a listagem do admin calcula a elegibilidade (em lote, sem N+1)
  ...(typeof r.pode_excluir === 'boolean' ? { podeExcluir: r.pode_excluir } : {})
});

/** Enriquece a linha RETURNING (sem JOIN) com a marca já resolvida. */
const comMarca = (r, marca) => marca
  ? { ...r, b_id: marca.id, b_name: marca.name, b_slug: marca.slug, b_logo_url: marca.logoUrl ?? null }
  : r;

const mapMovimento = (r) => ({
  id: r.id, watchId: r.watch_id, delta: r.delta, motivo: r.motivo,
  adminUserId: r.admin_user_id, criadoEm: r.created_at
});

/** Movimento vazio/null vira null; senão normaliza para o enum fixo. */
const normalizarMovement = (v) => (typeof v === 'string' && v.trim() ? normalizeMovement(v) : null);

/** Medidas como "42 mm": apara e colapsa espaços internos. */
const normalizarMedida = (v) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ') : v);

/** Erros de constraint do Postgres viram 4xx claros em vez do 500 genérico. */
function mapearErroPg(e) {
  switch (e?.code) {
    case '23505':
      return erro(409, e.constraint === 'watches_internal_code_key'
        ? 'Código interno já cadastrado.'
        : 'Já existe um registro com estes dados.');
    case '23503': return erro(400, 'Marca inválida ou inexistente.');
    case '23514': return erro(400, 'Valor inválido para um campo do relógio.');
    case '22001': return erro(400, 'Campo muito longo.');
    default: return e;
  }
}

const comErrosPg = async (fn) => {
  try { return await fn(); } catch (e) { throw mapearErroPg(e); }
};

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
  if (dados.imageUrl !== undefined) {
    try {
      const url = new URL(dados.imageUrl);
      if (!['https:', 'data:'].includes(url.protocol)) erros.push('imageUrl deve ser https:// ou data:image');
    } catch { erros.push('imageUrl inválida'); }
  }
  if (dados.movement !== undefined && dados.movement !== null &&
      !(typeof dados.movement === 'string' && !dados.movement.trim()) &&
      !normalizeMovement(dados.movement))
    erros.push(`Movimento inválido (use ${MOVEMENT_OPTIONS.join(', ')})`);
  if ('brandId' in dados && (typeof dados.brandId !== 'string' || !dados.brandId.trim()))
    erros.push('Selecione a marca do relógio.');
  if ('model' in dados &&
      (typeof dados.model !== 'string' || dados.model.trim().length < 1 || dados.model.trim().length > 120))
    erros.push('Informe o modelo do relógio.');
  for (const k of ['featured', 'active'])
    if (k in dados && typeof dados[k] !== 'boolean') erros.push(`${k} deve ser boolean`);
  if ('images' in dados) {
    if (!Array.isArray(dados.images)) {
      erros.push('Foto inválida: use um link https:// ou uma imagem embutida válida.');
    } else {
      for (const img of dados.images) {
        if (typeof img === 'string') {
          const url = img.trim();
          if (url && !imagemValida(url)) {
            erros.push('Foto inválida: use um link https:// ou uma imagem embutida válida.');
            break;
          }
        }
      }
    }
  }
  if ('internalCode' in dados && dados.internalCode !== null &&
      (typeof dados.internalCode !== 'string' || dados.internalCode.trim().length > 60))
    erros.push('Código interno inválido (máx. 60 caracteres)');
  if ('reference' in dados && dados.reference !== null &&
      (typeof dados.reference !== 'string' || dados.reference.trim().length > 60))
    erros.push('Referência inválida (máx. 60 caracteres)');
  if ('size' in dados && dados.size !== null &&
      (typeof dados.size !== 'string' || dados.size.trim().length > 60))
    erros.push('Tamanho inválido (máx. 60 caracteres)');
  if ('line' in dados && dados.line !== null &&
      (typeof dados.line !== 'string' || dados.line.trim().length > 60))
    erros.push('Linha inválida (máx. 60 caracteres)');
  for (const [campo, opcoes] of [['styles', STYLE_OPTIONS], ['functions', FUNCTION_OPTIONS]]) {
    if (!(campo in dados)) continue;
    const validos = new Set(opcoes.map((o) => o.id));
    if (!Array.isArray(dados[campo]) || dados[campo].some((v) => typeof v !== 'string' || !validos.has(v)))
      erros.push(`${campo === 'styles' ? 'Estilos' : 'Funções'} inválidos`);
  }
  if ('specItems' in dados) {
    try { normalizarSpecItems(dados.specItems); }
    catch (e) { erros.push(e.message); }
  }

  return erros;
}

const validarOuFalhar = (dados, parcial) => {
  const erros = validarRelogio(dados, parcial);
  if (erros.length) throw erro(400, erros.join('; '));
};

export async function createWatch(dados, ctx = {}, { db } = {}) {
  validarOuFalhar(dados);
  if (!dados.brandId) throw erro(400, 'Selecione a marca do relógio.');
  if (typeof dados.model !== 'string' || !dados.model.trim())
    throw erro(400, 'Informe o modelo do relógio.');
  const id = randomUUID();
  const model = dados.model.trim();

  // images tem prioridade sobre imageUrl legado; fallback para [imageUrl]
  let fotos = dados.images ? normalizarImages(dados.images) : (dados.imageUrl ? [dados.imageUrl.trim()] : []);
  if (!fotos.length) throw erro(400, 'Adicione pelo menos uma foto.');

  const specs = dados.specItems ? normalizarSpecItems(dados.specItems) : [];

  return comErrosPg(() => withTx(async (exec) => {
    const marca = await getBrandById(dados.brandId, { db: exec });
    if (!marca) throw erro(400, 'Marca não encontrada.');
    const { rows: [relogio] } = await exec.query(
      `INSERT INTO watches (id, name, description, price_cents, image_url, case_size, case_size_mm, case_size_mm_all, stock, featured, movement, brand_id, model,
         internal_code, reference, size, line, styles, functions)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19) RETURNING *`,
      [id, `${marca.name} ${model}`, dados.description ?? null, dados.priceCents,
        fotos[0], normalizarMedida(dados.caseSize), parseCaseSizeMm(dados.caseSize), parseCaseSizeMmAll(dados.caseSize), dados.stock, dados.featured,
        normalizarMovement(dados.movement), dados.brandId, model,
        dados.internalCode?.trim() || null, dados.reference?.trim() || null,
        normalizarMedida(dados.size) || null, dados.line?.trim() || null,
        dados.styles ?? [], dados.functions ?? []]
    );
    await substituirImages(exec, id, fotos);
    if (specs.length) await substituirSpecItems(exec, id, specs);
    // Buscar email do admin
    let adminEmail = null;
    if (ctx.adminUserId) {
      const { rows: [adm] } = await exec.query('SELECT email FROM auth.users WHERE id = $1', [ctx.adminUserId]);
      adminEmail = adm?.email ?? null;
    }
    await writeAudit(exec, {
      ...ctx, action: 'relogio.criar', entityType: 'watch', entityId: id,
      after: { ...mapRelogio(comMarca(relogio, marca), fotos, specs), adminEmail }
    });
    return mapRelogio(comMarca(relogio, marca), fotos, specs);
  }, db));
}

export async function updateWatch(id, dados, ctx = {}, { db } = {}) {
  validarOuFalhar(dados, true);

  // Com brandId/model o nome é remontado de marca + modelo; sem eles, update atual intacto.
  const comMarcaUpdate = 'brandId' in dados || 'model' in dados;
  const campos = Object.keys(CAMPOS).filter(k => k in dados && k !== 'imageUrl' &&
    !(comMarcaUpdate && ['name', 'brandId', 'model'].includes(k)));
  // images/imageUrl são tratados separadamente (substituem o conjunto inteiro)
  const temImages = 'images' in dados;
  const temImageUrl = 'imageUrl' in dados && !temImages;
  const temSpecItems = 'specItems' in dados;
  if (!campos.length && !comMarcaUpdate && !temImages && !temImageUrl && !temSpecItems) throw erro(400, 'Nenhum campo para atualizar');

  return comErrosPg(() => withTx(async (exec) => {
    const { rows: [antes] } = await exec.query('SELECT * FROM watches WHERE id = $1 FOR UPDATE', [id]);
    if (!antes) throw erro(404, 'Relógio não encontrado');

    // Carregar imagens atuais para auditoria before/after
    const imagensAntes = await listarImages(exec, [id]);
    const imagesAntes = imagensAntes.get(id) ?? (antes.image_url ? [antes.image_url] : []);
    // Carregar specItems atuais
    const specsAntesMap = await listarSpecItems(exec, [id]);
    const specsAntes = specsAntesMap.get(id) ?? [];

    let marcaFinal = null;
    const sets = campos.map((k, i) => `${CAMPOS[k]} = $${i + 2}`);
    const valores = campos.map(k => {
      if (k === 'movement') return normalizarMovement(dados[k]);
      if (typeof dados[k] !== 'string') return dados[k];
      const trimmed = normalizarMedida(dados[k]);
      // Blank optional fields become NULL (internal_code is UNIQUE: '' would collide).
      return ['internalCode', 'reference', 'size', 'line'].includes(k) ? (trimmed || null) : trimmed;
    });
    // case_size_mm é derivado do texto da caixa, nunca editado direto.
    if (campos.includes('caseSize')) {
      sets.push(`case_size_mm = $${valores.length + 2}`);
      valores.push(parseCaseSizeMm(dados.caseSize));
      sets.push(`case_size_mm_all = $${valores.length + 2}`);
      valores.push(parseCaseSizeMmAll(dados.caseSize));
    }
    if (comMarcaUpdate) {
      marcaFinal = await getBrandById(dados.brandId ?? antes.brand_id, { db: exec });
      if (!marcaFinal) throw erro(400, 'Selecione a marca do relógio.');
      const modelFinal = dados.model?.trim() || antes.model || antes.name;
      for (const [col, val] of [
        ['brand_id', marcaFinal.id], ['model', modelFinal], ['name', `${marcaFinal.name} ${modelFinal}`]
      ]) { sets.push(`${col} = $${valores.length + 2}`); valores.push(val); }
    }

    // Processar images/imageUrl: substituem todo o conjunto na mesma transação
    let fotosFinais = imagesAntes;
    if (temImages) {
      fotosFinais = normalizarImages(dados.images);
      if (!fotosFinais.length) throw erro(400, 'O relógio precisa de pelo menos uma foto.');
    } else if (temImageUrl) {
      fotosFinais = [dados.imageUrl.trim()];
    }
    if (temImages || temImageUrl) {
      sets.push(`image_url = $${valores.length + 2}`);
      valores.push(fotosFinais[0]);
    }

    // Processar specItems: substitui todo o conjunto
    let specsFinais = specsAntes;
    if (temSpecItems) {
      specsFinais = normalizarSpecItems(dados.specItems);
    }

    const setClause = sets.length ? `${sets.join(', ')}, ` : '';
    const { rows: [depois] } = await exec.query(
      `UPDATE watches SET ${setClause}updated_at = now() WHERE id = $1 RETURNING *`,
      [id, ...valores]
    );

    if (temImages || temImageUrl) {
      await substituirImages(exec, id, fotosFinais);
    }
    if (temSpecItems) {
      await substituirSpecItems(exec, id, specsFinais);
    }

    // Buscar email do admin
    let adminEmail = null;
    if (ctx.adminUserId) {
      const { rows: [adm] } = await exec.query('SELECT email FROM auth.users WHERE id = $1', [ctx.adminUserId]);
      adminEmail = adm?.email ?? null;
    }
    await writeAudit(exec, {
      ...ctx, action: 'relogio.atualizar', entityType: 'watch', entityId: id,
      before: { ...mapRelogio(antes, imagesAntes, specsAntes), adminEmail }, after: { ...mapRelogio(comMarca(depois, marcaFinal), fotosFinais, specsFinais), adminEmail }
    });
    return mapRelogio(comMarca(depois, marcaFinal), fotosFinais, specsFinais);
  }, db));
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
    const imgs = (await listarImages(exec, [id])).get(id) ?? (relogio.image_url ? [relogio.image_url] : []);
    const specsMap = await listarSpecItems(exec, [id]);
    const specs = specsMap.get(id) ?? [];
    return { relogio: mapRelogio(relogio, imgs, specs), movimento: mapMovimento(movimento) };
  }, db);
}

/**
 * Permanent deletion, only for inactive watches without orders or stock movements.
 * The audit keeps a full snapshot; Storage cleanup happens after the commit and
 * is best effort (a bucket failure never undoes the database deletion).
 */
export async function deleteWatch(id, ctx = {}, { db, removeImages = removeStorageImages } = {}) {
  const { images } = await withTx(async (exec) => {
    const { rows: [relogio] } = await exec.query('SELECT * FROM watches WHERE id = $1 FOR UPDATE', [id]);
    if (!relogio) throw erro(404, 'Relógio não encontrado');
    if (relogio.active !== false) {
      throw erro(409, 'Relógio ativo não pode ser excluído. Desative-o antes.');
    }

    const { rows: [vinculos] } = await exec.query(
      `SELECT EXISTS (SELECT 1 FROM order_items WHERE watch_id = $1) AS has_orders,
              EXISTS (SELECT 1 FROM stock_movements WHERE watch_id = $1) AS has_movements`,
      [id]
    );
    if (vinculos?.has_orders) throw erro(409, 'Relógio possui pedidos vinculados e não pode ser excluído.');
    if (vinculos?.has_movements) throw erro(409, 'Relógio possui movimentações de estoque e não pode ser excluído.');

    const fotosMap = await listarImages(exec, [id]);
    const fotos = fotosMap.get(id) ?? (relogio.image_url ? [relogio.image_url] : []);
    const specsMap = await listarSpecItems(exec, [id]);
    const specs = specsMap.get(id) ?? [];

    let adminEmail = null;
    if (ctx.adminUserId) {
      const { rows: [adm] } = await exec.query('SELECT email FROM auth.users WHERE id = $1', [ctx.adminUserId]);
      adminEmail = adm?.email ?? null;
    }

    // watch_images/spec_items saem por ON DELETE CASCADE
    await exec.query('DELETE FROM watches WHERE id = $1', [id]);
    await writeAudit(exec, {
      ...ctx, action: 'relogio.excluir', entityType: 'watch', entityId: String(id),
      before: { ...mapRelogio(relogio, fotos, specs), adminEmail }
    });
    return { images: fotos };
  }, db);

  let imagensRemovidas = 0;
  let imagensComFalha = 0;
  try {
    const r = await removeImages(images);
    imagensRemovidas = r?.removed ?? 0;
    imagensComFalha = r?.failed ?? 0;
  } catch {
    imagensComFalha = images.length;
  }

  return { id, excluido: true, imagensRemovidas, imagensComFalha };
}

export async function listAdminWatches({ includeInactive = false, page = 1, limit = 20 } = {}, { db } = {}) {
  const p = Math.max(1, Number(page) || 1);
  const l = Math.min(100, Math.max(1, Number(limit) || 20));
  const run = db ? (sql, args) => db.query(sql, args) : query;
  const { rows } = await run(
    `SELECT w.*, b.id AS b_id, b.name AS b_name, b.slug AS b_slug, b.logo_url AS b_logo_url,
            COUNT(*) OVER()::int AS total,
            (NOT w.active
              AND NOT EXISTS (SELECT 1 FROM order_items oi WHERE oi.watch_id = w.id)
              AND NOT EXISTS (SELECT 1 FROM stock_movements sm WHERE sm.watch_id = w.id)) AS pode_excluir
     FROM watches w LEFT JOIN brands b ON b.id = w.brand_id
     ${includeInactive ? '' : 'WHERE w.active = true'}
     ORDER BY w.created_at DESC LIMIT $1 OFFSET $2`,
    [l, (p - 1) * l]
  );
  const ids = rows.map(r => r.id);
  const imagesMap = ids.length ? await listarImages(db ?? query, ids) : new Map();
  const specsMap = ids.length ? await listarSpecItems(db ?? query, ids) : new Map();
  return {
    relogios: rows.map(r => mapRelogio(r, imagesMap.get(r.id), specsMap.get(r.id))),
    total: rows[0]?.total ?? 0, page: p, limit: l
  };
}
