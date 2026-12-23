import { describe, it, expect } from 'vitest';
import {
  parseCatalogParams, serializeCatalogParams, canonicalValues,
  filterWatches, countOptions, sortWatches, optionMatches,
  activeFilterCount, hasAnyFilter, matchesSearch, brandOptions,
  visibleFilterOptions, collapseButtonLabel
} from './catalogFilters';

const watch = (over = {}) => ({
  id: over.id ?? 'w1', name: over.name ?? 'Rolex Submariner', price: 500000,
  movement: 'Automático', caseSizeMm: 40, caseSizeMmAll: [40],
  featured: false, stock: 1, createdAt: '2026-01-01T00:00:00Z',
  brand: { slug: 'rolex', name: 'Rolex' }, model: 'Submariner', reference: '126610',
  ...over
});

const catalog = [
  watch({ id: 'a', name: 'Rolex Submariner', brand: { slug: 'rolex', name: 'Rolex' }, price: 1000000, caseSizeMm: 40, caseSizeMmAll: [40], movement: 'Automático', featured: true, createdAt: '2026-01-03T00:00:00Z' }),
  watch({ id: 'b', name: 'Seiko Águia', brand: { slug: 'seiko', name: 'Seiko' }, price: 300000, caseSizeMm: 38, caseSizeMmAll: [38], movement: 'Quartzo', createdAt: '2026-01-01T00:00:00Z' }),
  watch({ id: 'c', name: 'Orient Mergulhador', brand: { slug: 'orient', name: 'Orient' }, price: 600000, caseSizeMm: 39, caseSizeMmAll: [39, 42], movement: 'Automático', createdAt: '2026-01-02T00:00:00Z' })
];

const empty = { q: '', sort: 'destaque', brand: [], movement: [], size: [], price: [] };

describe('URL', () => {
  it('faz round-trip do estado e descarta valores inválidos', () => {
    const params = new URLSearchParams('q=gmt&ordem=preco-asc&marca=rolex,seiko&movimento=automatico,lixo&tamanho=37-39&preco=ate-5000');
    const state = parseCatalogParams(params);
    expect(state).toEqual({
      q: 'gmt', sort: 'preco-asc', brand: ['rolex', 'seiko'],
      movement: ['automatico'], size: ['37-39'], price: ['ate-5000'],
      style: [], function: []
    });
    expect(serializeCatalogParams(state).toString())
      .toBe('q=gmt&ordem=preco-asc&marca=rolex%2Cseiko&movimento=automatico&tamanho=37-39&preco=ate-5000');
  });

  it('usa ordem canônica independente da ordem digitada', () => {
    expect(canonicalValues('size', ['43-mais', 'ate-36'])).toEqual(['ate-36', '43-mais']);
    const a = serializeCatalogParams({ ...empty, size: ['43-mais', 'ate-36'] }).toString();
    const b = serializeCatalogParams({ ...empty, size: ['ate-36', '43-mais'] }).toString();
    expect(a).toBe(b);
  });

  it('omite valores padrão', () => {
    expect(serializeCatalogParams(empty).toString()).toBe('');
  });

  it('inclui função na URL quando o grupo está público e descarta fora do gate', () => {
    const params = new URLSearchParams('funcao=gmt,data,lixo');
    expect(parseCatalogParams(params).function).toEqual(['gmt', 'data']);
    expect(parseCatalogParams(params, { functionPublic: false }).function).toEqual([]);
    expect(serializeCatalogParams({ ...empty, function: ['data', 'gmt'] }).toString()).toBe('funcao=gmt%2Cdata');
  });
});

describe('filtragem', () => {
  it('faz AND entre grupos e OR dentro do grupo', () => {
    const state = { ...empty, brand: ['rolex', 'orient'], movement: ['automatico'] };
    expect(filterWatches(catalog, state).map((w) => w.id)).toEqual(['a', 'c']);
    const soRolex = { ...state, brand: ['rolex'] };
    expect(filterWatches(catalog, soRolex).map((w) => w.id)).toEqual(['a']);
  });

  it('filtra multi-tamanho por qualquer tamanho listado', () => {
    const state = { ...empty, size: ['40-42'] };
    expect(filterWatches(catalog, state).map((w) => w.id)).toEqual(['a', 'c']);
    expect(optionMatches('size', catalog[2], '37-39')).toBe(true);
  });

  it('filtra estilo com OR dentro do grupo', () => {
    const comEstilo = [
      { ...catalog[0], styles: ['mergulho', 'esportivo'] },
      { ...catalog[1], styles: ['social'] },
      { ...catalog[2], styles: ['campo'] }
    ];
    expect(filterWatches(comEstilo, { ...empty, style: ['mergulho', 'campo'] }).map((w) => w.id)).toEqual(['a', 'c']);
    expect(optionMatches('style', comEstilo[0], 'esportivo')).toBe(true);
    expect(optionMatches('function', comEstilo[0], 'gmt')).toBe(false);
  });

  it('filtra função com OR dentro do grupo', () => {
    const comFuncao = [
      { ...catalog[0], functions: ['gmt', 'data'] },
      { ...catalog[1], functions: ['data'] },
      { ...catalog[2], functions: [] }
    ];
    expect(filterWatches(comFuncao, { ...empty, function: ['gmt'] }).map((w) => w.id)).toEqual(['a']);
    expect(filterWatches(comFuncao, { ...empty, function: ['gmt', 'data'] }).map((w) => w.id)).toEqual(['a', 'b']);
    expect(optionMatches('function', comFuncao[0], 'data')).toBe(true);
    expect(optionMatches('function', comFuncao[2], 'data')).toBe(false);
  });

  it('busca por modelo, referência e nome sem acento e sem caixa', () => {
    expect(matchesSearch(catalog[1], 'aguia')).toBe(true);
    expect(matchesSearch(catalog[0], '126610')).toBe(true);
    expect(matchesSearch(catalog[0], 'submariner')).toBe(true);
    expect(matchesSearch(catalog[0], 'seiko')).toBe(false);
  });

  it('combina busca com filtros', () => {
    const state = { ...empty, q: 'mergulhador', movement: ['quartzo'] };
    expect(filterWatches(catalog, state)).toEqual([]);
  });
});

describe('contagens', () => {
  it('reagem aos outros filtros, não ao próprio grupo', () => {
    const state = { ...empty, movement: ['automatico'] };
    const counts = countOptions(catalog, state);
    expect(counts.brand).toEqual({ orient: 1, rolex: 1, seiko: 0 });
    expect(counts.movement).toEqual({ automatico: 2, quartzo: 1, 'corda-manual': 0, 'meca-quartz': 0 });
    expect(counts.size['37-39']).toBe(1);
    expect(counts.size['40-42']).toBe(2);
  });

  it('a soma das opções de um grupo com OR bate com o total do grupo', () => {
    const state = { ...empty, brand: ['rolex'] };
    const counts = countOptions(catalog, state);
    const total = Object.values(counts.size).reduce((a, b) => a + b, 0);
    // Cada relógio pode cair em mais de uma faixa (multi-tamanho), então a soma é >= total filtrado.
    expect(total).toBeGreaterThanOrEqual(filterWatches(catalog, state).length);
    expect(counts.brand.rolex).toBe(1);
    expect(counts.brand.seiko).toBe(1);
    expect(counts.brand.orient).toBe(1);
  });

  it('conta função reagindo aos outros grupos e ignorando o próprio', () => {
    const comFuncao = [
      { ...catalog[0], functions: ['gmt', 'data'] },
      { ...catalog[1], functions: ['data'] },
      { ...catalog[2], functions: [] }
    ];
    const porMarca = countOptions(comFuncao, { ...empty, brand: ['seiko'] });
    expect(porMarca.function.data).toBe(1);
    expect(porMarca.function.gmt).toBe(0);

    const porFuncao = countOptions(comFuncao, { ...empty, function: ['gmt'] });
    expect(porFuncao.function.data).toBe(2);
    expect(porFuncao.function.gmt).toBe(1);
    expect(porFuncao.brand.seiko).toBe(0);
  });
});

describe('ordenação', () => {
  it('ordena por preço, novidade e A-Z', () => {
    expect(sortWatches(catalog, 'preco-asc').map((w) => w.id)).toEqual(['b', 'c', 'a']);
    expect(sortWatches(catalog, 'preco-desc').map((w) => w.id)).toEqual(['a', 'c', 'b']);
    expect(sortWatches(catalog, 'novidades').map((w) => w.id)).toEqual(['a', 'c', 'b']);
    expect(sortWatches(catalog, 'az').map((w) => w.id)).toEqual(['c', 'a', 'b']);
    expect(sortWatches(catalog, 'destaque').map((w) => w.id)).toEqual(['a', 'b', 'c']);
  });

  it('coloca fora de estoque no fim em qualquer ordenação, preservando a ordem interna', () => {
    const misturado = [
      watch({ id: 'a', price: 100, stock: 0 }),
      watch({ id: 'b', price: 300, stock: 2 }),
      watch({ id: 'c', price: 200, stock: 0 }),
      watch({ id: 'd', price: 50, stock: 1 })
    ];
    // preco-asc: d(50), a(100), c(200), b(300) → disponíveis d,b; indisponíveis a,c
    expect(sortWatches(misturado, 'preco-asc').map((w) => w.id)).toEqual(['d', 'b', 'a', 'c']);
    // destaque: ordem da API a,b,c,d → disponíveis b,d; indisponíveis a,c
    expect(sortWatches(misturado, 'destaque').map((w) => w.id)).toEqual(['b', 'd', 'a', 'c']);
  });
});

describe('colapso dos grupos', () => {
  const opcoes = (ids) => ids.map((id) => ({ id, label: id.toUpperCase() }));
  const ids = (list) => list.map((o) => o.id);

  it('não colapsa grupos com 5 ou menos opções', () => {
    const lista = opcoes(['a', 'b', 'c', 'd', 'e']);
    expect(visibleFilterOptions(lista, { counts: { a: 1 } })).toEqual(lista);
  });

  it('recolhido mostra até 4 opções com resultado, na ordem canônica', () => {
    const lista = opcoes(['a', 'b', 'c', 'd', 'e', 'f']);
    const counts = { a: 0, b: 2, c: 0, d: 1, e: 3, f: 1 };
    expect(ids(visibleFilterOptions(lista, { counts }))).toEqual(['b', 'd', 'e', 'f']);
  });

  it('opção ativa fora das 4 continua visível (pode dar 5 itens)', () => {
    const lista = opcoes(['a', 'b', 'c', 'd', 'e', 'f']);
    const counts = { a: 1, b: 1, c: 1, d: 1, e: 0, f: 0 };
    expect(ids(visibleFilterOptions(lista, { counts, selected: ['f'] }))).toEqual(['a', 'b', 'c', 'd', 'f']);
  });

  it('opção ativa dentro das 4 não duplica nem estoura o limite', () => {
    const lista = opcoes(['a', 'b', 'c', 'd', 'e', 'f']);
    const counts = { a: 1, b: 1, c: 1, d: 1, e: 1, f: 1 };
    expect(ids(visibleFilterOptions(lista, { counts, selected: ['b'] }))).toEqual(['a', 'b', 'c', 'd']);
  });

  it('não preenche posição com opção de 0 resultado', () => {
    const lista = opcoes(['a', 'b', 'c', 'd', 'e', 'f']);
    const counts = { a: 1, b: 0, c: 0, d: 0, e: 0, f: 0 };
    expect(ids(visibleFilterOptions(lista, { counts }))).toEqual(['a']);
  });

  it('expandido mostra todas, inclusive as de 0 resultado', () => {
    const lista = opcoes(['a', 'b', 'c', 'd', 'e', 'f']);
    const counts = { a: 1, b: 0, c: 0, d: 0, e: 0, f: 0 };
    expect(visibleFilterOptions(lista, { counts, expanded: true })).toEqual(lista);
  });

  it('nome acessível do botão usa o nome curto do grupo', () => {
    expect(collapseButtonLabel({ legend: 'Marca', hidden: 10, expanded: false })).toBe('Ver mais marcas');
    expect(collapseButtonLabel({ legend: 'Marca', hidden: 1, expanded: false })).toBe('Ver mais marcas');
    expect(collapseButtonLabel({ legend: 'Marca', hidden: 0, expanded: true })).toBe('Ver menos marcas');
    expect(collapseButtonLabel({ legend: 'Estilo', expanded: false })).toBe('Ver mais estilos');
    expect(collapseButtonLabel({ legend: 'Estilo', expanded: true })).toBe('Ver menos estilos');
    expect(collapseButtonLabel({ legend: 'Função', expanded: false })).toBe('Ver mais funções');
    expect(collapseButtonLabel({ legend: 'Movimento', expanded: false })).toBe('Ver mais movimentos');
    expect(collapseButtonLabel({ legend: 'Preço', expanded: false })).toBe('Ver mais preços');
    expect(collapseButtonLabel({ legend: 'Tamanho da caixa', expanded: false })).toBe('Ver mais tamanhos');
  });
});

describe('auxiliares', () => {
  it('conta filtros ativos e se há algum', () => {
    expect(activeFilterCount(empty)).toBe(0);
    expect(activeFilterCount({ ...empty, brand: ['rolex'], size: ['40-42'] })).toBe(2);
    expect(activeFilterCount({ ...empty, function: ['gmt', 'data'] })).toBe(2);
    expect(hasAnyFilter({ ...empty, q: 'gmt' })).toBe(true);
    expect(hasAnyFilter(empty)).toBe(false);
  });

  it('lista marcas únicas em ordem alfabética', () => {
    expect(brandOptions(catalog).map((b) => b.id)).toEqual(['orient', 'rolex', 'seiko']);
  });
});
