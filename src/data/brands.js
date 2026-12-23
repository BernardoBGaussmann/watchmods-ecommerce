/**
 * Data Module - Marcas do catálogo
 * A fonte da verdade é GET /api/marcas; se o endpoint ainda não existir,
 * a lista é derivada dos relógios do catálogo (sem descrições).
 */

import { fetchMarcas, fetchWatches } from '../api.js';

/** Normaliza uma marca vinda da API ou derivada de um relógio. */
const normalizarMarca = (brand, watchCount) => ({
  id: brand.id ?? brand.slug,
  name: brand.name,
  slug: brand.slug,
  logoUrl: brand.logoUrl ?? null,
  description: brand.description ?? null,
  watchCount: Number(brand.watchCount ?? watchCount ?? 0)
});

/** Agrupa relógios por marca, em ordem alfabética. */
export function agruparMarcas(watches) {
  const porSlug = new Map();
  for (const watch of watches) {
    const brand = watch.brand;
    if (!brand?.slug) continue;
    const atual = porSlug.get(brand.slug);
    if (atual) atual.watchCount += 1;
    else porSlug.set(brand.slug, normalizarMarca(brand, 1));
  }
  return [...porSlug.values()].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
}

/**
 * Lista as marcas do catálogo.
 * @returns {Promise<Array>} marcas com { id, name, slug, logoUrl, description, watchCount }
 */
export async function getMarcas() {
  try {
    const marcas = await fetchMarcas();
    return (Array.isArray(marcas) ? marcas : []).map((brand) => normalizarMarca(brand));
  } catch {
    // Enquanto o endpoint público não está disponível, monta a lista pelo catálogo.
    return agruparMarcas(await fetchWatches());
  }
}

/** Busca uma marca pelo slug, ou null se não existir. */
export async function getMarcaBySlug(slug) {
  const marcas = await getMarcas();
  return marcas.find((brand) => brand.slug === slug) ?? null;
}

/** Texto da marca em parágrafos, para exibir no site. */
export function paragrafosDaMarca(texto) {
  return String(texto ?? '')
    .split(/\n\s*\n/)
    .map((paragrafo) => paragrafo.trim())
    .filter(Boolean);
}
