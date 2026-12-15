// services/specItems.js
// Itens da ficha técnica: validação, leitura em lote e troca do conjunto
// (usado pelo catálogo público e pelo admin, dentro da transação do chamador)

const erro = (status, msg) => Object.assign(new Error(msg), { status });

const BLOCOS_VALIDOS = new Set([
  'GERAL', 'CAIXA', 'PROCEDENCIA', 'MOVIMENTO', 'MOSTRADOR_E_PULSEIRA'
]);

export function blocoValido(block) {
  return BLOCOS_VALIDOS.has(block);
}

export function normalizarSpecItems(input) {
  if (!Array.isArray(input)) throw erro(400, 'specItems deve ser um array');
  const vistos = new Set(), itens = [];
  for (const item of input) {
    if (!item || typeof item !== 'object') continue;
    const block = (item.block ?? '').trim().toUpperCase();
    const label = (item.label ?? '').trim();
    const value = (item.value ?? '').trim();
    if (!block || !label || !value) continue;
    if (!blocoValido(block)) throw erro(400, `Bloco inválido: ${block}`);
    const key = `${block}|${label}|${value}`;
    if (vistos.has(key)) continue;
    vistos.add(key);
    // Positions are reassigned sequentially: the array order is the display
    // order, and duplicates would violate the (watch_id, position) index.
    itens.push({ block, label, value, position: itens.length });
  }
  return itens;
}

const q = (exec) => (typeof exec === 'function' ? exec : exec.query.bind(exec));

/** Busca os itens de vários relógios numa query só; retorna Map watchId -> [itens]. */
export async function listarSpecItems(exec, ids) {
  const mapa = new Map();
  if (!ids?.length) return mapa;
  const { rows } = await q(exec)(
    'SELECT watch_id, block, label, value, position FROM spec_items WHERE watch_id = ANY($1) ORDER BY watch_id, position',
    [ids]
  );
  for (const { watch_id, block, label, value, position } of rows) {
    if (!mapa.has(watch_id)) mapa.set(watch_id, []);
    mapa.get(watch_id).push({ block, label, value, position });
  }
  return mapa;
}

/** Substitui o conjunto inteiro de itens (DELETE + INSERTs), na transação do chamador. */
export async function substituirSpecItems(exec, watchId, items) {
  const itens = normalizarSpecItems(items);
  const run = q(exec);
  await run('DELETE FROM spec_items WHERE watch_id = $1', [watchId]);
  for (const [, { block, label, value, position }] of itens.entries()) {
    await run(
      'INSERT INTO spec_items (watch_id, block, label, value, position) VALUES ($1, $2, $3, $4, $5)',
      [watchId, block, label, value, position]
    );
  }
  return itens;
}