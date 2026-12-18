/** URLs de fotos: trim, sem vazias, sem duplicadas (primeira ocorrência vence). */
export function normalizarUrlsFotos(lista) {
  if (!Array.isArray(lista)) return [];
  const urls = lista.map((u) => String(u ?? '').trim()).filter(Boolean);
  return [...new Set(urls)];
}

/** Foto válida: URL pública https ou imagem embutida (data:image/). */
export function urlFotoValida(url) {
  const u = String(url ?? '').trim();
  return u.startsWith('https://') || u.startsWith('data:image/');
}

/** Miniatura sem foto ou com imagem que falhou deve mostrar o placeholder. */
export function deveMostrarPlaceholder(src, falhou) {
  return !src || falhou;
}

/** Miniaturas empilhadas: no máximo `max` fotos visíveis e o restante no contador +N. */
export function empilharFotos(lista, max = 2) {
  const fotos = normalizarUrlsFotos(lista);
  const limite = Math.max(0, max);
  return { visiveis: fotos.slice(0, limite), restantes: Math.max(0, fotos.length - limite) };
}
