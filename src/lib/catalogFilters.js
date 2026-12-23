// Filtragem, contagem e ordenação do catálogo no cliente.
// Fonte dos vocabulários: shared/catalog.js. Uma única função decide lista e contagens.

import {
  MOVEMENT_FILTERS, MOVEMENT_OPTIONS,
  STYLE_OPTIONS, FUNCTION_OPTIONS,
  PRICE_RANGES, SIZE_RANGES
} from '../../shared/catalog.js';

// "function" entra aqui para filtro, URL e contador funcionarem quando a flag abrir.
// Enquanto FUNCTION_FILTER_PUBLIC for false, o estado nunca recebe função (parse descarta).
export const FILTER_GROUPS = ['brand', 'movement', 'size', 'price', 'style', 'function'];

// Grupo FUNÇÃO liberado pelo PO depois da revisão dos 373 (F2).
export const FUNCTION_FILTER_PUBLIC = true;

export const GROUP_PARAMS = {
  brand: 'marca',
  movement: 'movimento',
  size: 'tamanho',
  price: 'preco',
  style: 'estilo',
  function: 'funcao'
};

export const SORT_OPTIONS = [
  { id: 'destaque', label: 'Destaque' },
  { id: 'preco-asc', label: 'Menor preço' },
  { id: 'preco-desc', label: 'Maior preço' },
  { id: 'novidades', label: 'Novidades' },
  { id: 'az', label: 'A-Z' }
];

export const EMPTY_FILTERS = Object.freeze({ brand: [], movement: [], size: [], price: [], style: [], function: [] });

// Grupos com mais de 5 opções colapsam: 4 visíveis no recolhido.
export const COLLAPSE_MIN_OPTIONS = 6;
export const COLLAPSED_OPTIONS = 4;

/** Opções visíveis no recolhido: até 4 com resultado > 0 e nenhuma ativa escondida. */
export function visibleFilterOptions(options, { selected = [], counts = {}, expanded = false } = {}) {
  if (expanded || options.length < COLLAPSE_MIN_OPTIONS) return options;
  const candidatas = options.filter((o) => (counts[o.id] ?? 0) > 0 || selected.includes(o.id));
  const escolhidos = new Set([
    ...candidatas.slice(0, COLLAPSED_OPTIONS),
    ...candidatas.slice(COLLAPSED_OPTIONS).filter((o) => selected.includes(o.id))
  ].map((o) => o.id));
  return options.filter((o) => escolhidos.has(o.id));
}

// Nome do grupo no plural para o botão de colapso.
const COLLAPSE_GROUP_NAMES = {
  Marca: 'marcas',
  Movimento: 'movimentos',
  'Tamanho da caixa': 'tamanhos',
  'Preço': 'preços',
  Estilo: 'estilos',
  'Função': 'funções'
};

// Plural aproximado para grupos fora do mapa (todos os atuais estão mapeados).
const pluralize = (nome) => {
  if (nome.endsWith('s')) return nome;
  if (/[rz]$/.test(nome)) return `${nome}es`;
  if (nome.endsWith('m')) return `${nome.slice(0, -1)}ns`;
  return `${nome}s`;
};

/** Nome acessível do botão de colapso: "Ver mais marcas" / "Ver menos marcas". */
export function collapseButtonLabel({ legend, expanded }) {
  const grupo = COLLAPSE_GROUP_NAMES[legend] ?? pluralize(legend.toLowerCase());
  return expanded ? `Ver menos ${grupo}` : `Ver mais ${grupo}`;
}

const splitValues = (raw) => (raw ? [...new Set(raw.split(',').map((v) => v.trim()).filter(Boolean))] : []);

const SEM_ACENTO = (value) => String(value ?? '')
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Estado completo a partir da URL; valores inválidos são descartados. */
export function parseCatalogParams(params, { functionPublic = FUNCTION_FILTER_PUBLIC } = {}) {
  const sort = params.get('ordem');
  const validSort = SORT_OPTIONS.some((o) => o.id === sort) ? sort : 'destaque';
  const movementIds = new Set(MOVEMENT_FILTERS.map((o) => o.id));
  const sizeIds = new Set(SIZE_RANGES.map((o) => o.id));
  const priceIds = new Set(PRICE_RANGES.map((o) => o.id));
  const styleIds = new Set(STYLE_OPTIONS.map((o) => o.id));
  const functionIds = new Set(FUNCTION_OPTIONS.map((o) => o.id));
  return {
    q: (params.get('q') ?? '').trim(),
    sort: validSort,
    brand: splitValues(params.get(GROUP_PARAMS.brand)),
    movement: splitValues(params.get(GROUP_PARAMS.movement)).filter((v) => movementIds.has(v)),
    size: splitValues(params.get(GROUP_PARAMS.size)).filter((v) => sizeIds.has(v)),
    price: splitValues(params.get(GROUP_PARAMS.price)).filter((v) => priceIds.has(v)),
    style: splitValues(params.get(GROUP_PARAMS.style)).filter((v) => styleIds.has(v)),
    function: functionPublic ? splitValues(params.get(GROUP_PARAMS.function)).filter((v) => functionIds.has(v)) : []
  };
}

/** Ordem canônica dos valores de um grupo, para a URL ser estável. */
export function canonicalValues(group, values, brandOrder = []) {
  const order =
    group === 'brand' ? (brandOrder.length ? brandOrder : [...values].sort()) :
    group === 'movement' ? MOVEMENT_FILTERS.map((o) => o.id) :
    group === 'size' ? SIZE_RANGES.map((o) => o.id) :
    group === 'style' ? STYLE_OPTIONS.map((o) => o.id) :
    group === 'function' ? FUNCTION_OPTIONS.map((o) => o.id) :
    PRICE_RANGES.map((o) => o.id);
  const set = new Set(values);
  return order.filter((id) => set.has(id));
}

/** URL canônica: q, ordem e os grupos de FILTER_GROUPS (marca, movimento, tamanho, preço, estilo, função). */
export function serializeCatalogParams(state) {
  const params = new URLSearchParams();
  if (state.q?.trim()) params.set('q', state.q.trim());
  if (state.sort && state.sort !== 'destaque') params.set('ordem', state.sort);
  for (const group of FILTER_GROUPS) {
    const values = canonicalValues(group, state[group] ?? []);
    if (values.length) params.set(GROUP_PARAMS[group], values.join(','));
  }
  return params;
}

/** Marcas presentes no catálogo, em ordem alfabética, com o rótulo exibido. */
export function brandOptions(watches) {
  const map = new Map();
  for (const watch of watches) {
    const slug = watch.brand?.slug;
    if (!slug) continue;
    if (!map.has(slug)) map.set(slug, watch.brand.name ?? slug);
  }
  return [...map].map(([id, label]) => ({ id, label })).sort((a, b) => a.label.localeCompare(b.label, 'pt-BR'));
}

export function matchesSearch(watch, term) {
  const needle = SEM_ACENTO(term);
  if (!needle) return true;
  return [watch.model, watch.reference, watch.name].some((field) => SEM_ACENTO(field).includes(needle));
}

function watchSizes(watch) {
  if (Array.isArray(watch.caseSizeMmAll) && watch.caseSizeMmAll.length) return watch.caseSizeMmAll;
  return watch.caseSizeMm === null || watch.caseSizeMm === undefined ? [] : [watch.caseSizeMm];
}

/** Uma opção selecionada combina com o relógio? */
export function optionMatches(group, watch, id) {
  switch (group) {
    case 'brand':
      return watch.brand?.slug === id;
    case 'movement': {
      const opt = MOVEMENT_FILTERS.find((o) => o.id === id);
      return !!opt && watch.movement === opt.value;
    }
    case 'size': {
      const range = SIZE_RANGES.find((r) => r.id === id);
      if (!range) return false;
      return watchSizes(watch).some((mm) => mm >= range.min && (range.max === null || mm <= range.max));
    }
    case 'price': {
      const range = PRICE_RANGES.find((r) => r.id === id);
      return !!range && watch.price >= range.min && (range.max === null || watch.price <= range.max);
    }
    case 'style':
      return Array.isArray(watch.styles) && watch.styles.includes(id);
    case 'function':
      return Array.isArray(watch.functions) && watch.functions.includes(id);
    default:
      return false;
  }
}

/**
 * AND entre grupos, OR dentro do grupo e busca.
 * `ignore` desliga um grupo (usado para a contagem daquele grupo).
 */
export function watchMatches(watch, state, { ignore = null } = {}) {
  if (!matchesSearch(watch, state.q ?? '')) return false;
  for (const group of FILTER_GROUPS) {
    if (group === ignore) continue;
    const selected = state[group] ?? [];
    if (selected.length && !selected.some((id) => optionMatches(group, watch, id))) return false;
  }
  return true;
}

export function filterWatches(watches, state) {
  return watches.filter((watch) => watchMatches(watch, state));
}

/** Contagem de cada opção mantendo os outros grupos (facets). */
export function countOptions(watches, state) {
  const countGroup = (group, ids) => Object.fromEntries(ids.map((id) => [
    id,
    watches.filter((watch) => watchMatches(watch, state, { ignore: group }) && optionMatches(group, watch, id)).length
  ]));
  return {
    brand: countGroup('brand', brandOptions(watches).map((o) => o.id)),
    movement: countGroup('movement', MOVEMENT_FILTERS.map((o) => o.id)),
    size: countGroup('size', SIZE_RANGES.map((o) => o.id)),
    price: countGroup('price', PRICE_RANGES.map((o) => o.id)),
    style: countGroup('style', STYLE_OPTIONS.map((o) => o.id)),
    function: countGroup('function', FUNCTION_OPTIONS.map((o) => o.id))
  };
}

export function sortWatches(watches, sort) {
  const list = [...watches];
  switch (sort) {
    case 'preco-asc':
      list.sort((a, b) => a.price - b.price);
      break;
    case 'preco-desc':
      list.sort((a, b) => b.price - a.price);
      break;
    case 'novidades':
      list.sort((a, b) => new Date(b.createdAt ?? 0) - new Date(a.createdAt ?? 0));
      break;
    case 'az':
      list.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
      break;
    default:
      // Destaque: mantém a ordem da API (já ordenada) com featured na frente.
      list.sort((a, b) => Number(b.featured) - Number(a.featured));
  }
  // Indisponíveis sempre no fim, preservando a ordem dentro de cada grupo.
  return [
    ...list.filter((w) => w.stock > 0),
    ...list.filter((w) => !(w.stock > 0))
  ];
}

export function activeFilterCount(state) {
  return FILTER_GROUPS.reduce((sum, group) => sum + (state[group]?.length ?? 0), 0);
}

export function hasAnyFilter(state) {
  return activeFilterCount(state) > 0 || !!state.q?.trim();
}

/** Rótulo de uma opção selecionada (para contador e acessibilidade). */
export function optionLabel(group, id, brands = []) {
  if (group === 'brand') return brands.find((b) => b.id === id)?.label ?? id;
  if (group === 'movement') return MOVEMENT_FILTERS.find((o) => o.id === id)?.label ?? id;
  if (group === 'size') return SIZE_RANGES.find((o) => o.id === id)?.label ?? id;
  if (group === 'style') return STYLE_OPTIONS.find((o) => o.id === id)?.label ?? id;
  if (group === 'function') return FUNCTION_OPTIONS.find((o) => o.id === id)?.label ?? id;
  return PRICE_RANGES.find((o) => o.id === id)?.label ?? id;
}

export { MOVEMENT_FILTERS, MOVEMENT_OPTIONS, PRICE_RANGES, SIZE_RANGES, STYLE_OPTIONS, FUNCTION_OPTIONS };
