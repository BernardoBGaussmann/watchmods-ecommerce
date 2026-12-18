// services/watchImages.js
// Fotos múltiplas do relógio: validação, leitura em lote e troca do conjunto
// (usado pelo catálogo público e pelo admin, dentro da transação do chamador)

const erro = (status, msg) => Object.assign(new Error(msg), { status });

const MAX_URL = 4096;

export function imagemValida(url) {
  if (typeof url !== 'string') return false;
  const u = url.trim();
  return u.length > 0 && u.length <= MAX_URL && /^(https:\/\/|data:image\/)/.test(u);
}

/** Trim, ignora vazios/não-strings e duplicadas (preserva a primeira); valida https/data:image. */
export function normalizarImages(input) {
  if (!Array.isArray(input)) throw erro(400, 'Fotos inválidas');
  const vistos = new Set(), urls = [];
  for (const item of input) {
    if (typeof item !== 'string') continue;
    const url = item.trim();
    if (!url || vistos.has(url)) continue;
    if (!imagemValida(url))
      throw erro(400, 'Foto inválida: use um link https:// ou uma imagem embutida válida.');
    vistos.add(url);
    urls.push(url);
  }
  return urls;
}

const q = (exec) => (typeof exec === 'function' ? exec : exec.query.bind(exec));

/** Busca as fotos de vários relógios numa query só; retorna Map watchId -> [urls]. */
export async function listarImages(exec, ids) {
  const mapa = new Map();
  if (!ids?.length) return mapa;
  const { rows } = await q(exec)(
    'SELECT watch_id, url FROM watch_images WHERE watch_id = ANY($1) ORDER BY watch_id, ordem',
    [ids]
  );
  for (const { watch_id, url } of rows) {
    if (!mapa.has(watch_id)) mapa.set(watch_id, []);
    mapa.get(watch_id).push(url);
  }
  return mapa;
}

/** Substitui o conjunto inteiro de fotos (DELETE + INSERTs), na transação do chamador. */
export async function substituirImages(exec, watchId, images) {
  const urls = normalizarImages(images);
  const run = q(exec);
  await run('DELETE FROM watch_images WHERE watch_id = $1', [watchId]);
  for (const [ordem, url] of urls.entries())
    await run('INSERT INTO watch_images (watch_id, url, ordem) VALUES ($1, $2, $3)', [watchId, url, ordem]);
  return urls;
}

/** Lista do banco vence; sem ela, cai para a foto legada image_url (vazia vira nada). */
export function resolverImages(row, urlsDoBanco) {
  const lista = Array.isArray(urlsDoBanco)
    ? urlsDoBanco.filter((url) => typeof url === 'string' && url.trim())
    : [];
  if (lista.length) return lista;
  const legada = typeof row?.image_url === 'string' ? row.image_url.trim() : '';
  return legada ? [legada] : [];
}
