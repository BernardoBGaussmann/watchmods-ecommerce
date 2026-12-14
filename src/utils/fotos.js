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
