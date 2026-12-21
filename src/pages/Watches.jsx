import { useMemo, useRef, useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { getWatches } from '../data/watches';
import WatchCard from '../components/WatchCard';
import { Button } from '../components/ui';
import CatalogFilters from '../components/catalog/CatalogFilters';
import FilterDrawer from '../components/catalog/FilterDrawer';
import {
  parseCatalogParams, serializeCatalogParams,
  filterWatches, sortWatches, countOptions, brandOptions,
  activeFilterCount, hasAnyFilter, SORT_OPTIONS
} from '../lib/catalogFilters';

/**
 * Watches - catálogo com filtros, busca e ordenação.
 * O estado vive na URL (compartilhável); a filtragem é local sobre o catálogo já carregado.
 */
function Watches() {
  const [watches, setWatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const filterButtonRef = useRef(null);
  const [searchParams, setSearchParams] = useSearchParams();

  const retry = () => {
    setLoading(true);
    setError(false);
    setReloadKey((key) => key + 1);
  };

  useEffect(() => {
    getWatches()
      .then(setWatches)
      .catch((err) => {
        console.error('Erro ao buscar relógios:', err);
        setError(true);
      })
      .finally(() => setLoading(false));
  }, [reloadKey]);

  const state = useMemo(() => {
    const parsed = parseCatalogParams(searchParams);
    // Link com marca inexistente não pode zerar o catálogo: ignora o valor.
    if (!watches.length) return parsed;
    const slugs = new Set(brandOptions(watches).map((b) => b.id));
    return { ...parsed, brand: parsed.brand.filter((slug) => slugs.has(slug)) };
  }, [searchParams, watches]);
  const counts = useMemo(() => countOptions(watches, state), [watches, state]);
  const results = useMemo(
    () => sortWatches(filterWatches(watches, state), state.sort),
    [watches, state]
  );
  const activeCount = activeFilterCount(state);

  const update = (patch, { replace = false } = {}) => {
    setSearchParams(serializeCatalogParams({ ...state, ...patch }), { replace });
  };
  const clear = () => setSearchParams(new URLSearchParams());
  const closeDrawer = useCallback(() => setDrawerOpen(false), []);

  if (loading) {
    return (
      <section className="py-16 px-6 bg-bg min-h-screen">
        <div className="max-w-7xl mx-auto text-center">
          <div className="animate-spin text-primary text-4xl">⟳</div>
          <p className="mt-4 text-muted">Carregando relógios...</p>
        </div>
      </section>
    );
  }

  // Falha de carregamento não é catálogo vazio
  if (error) {
    return (
      <section className="py-16 px-6 bg-bg min-h-screen">
        <div className="max-w-md mx-auto text-center" role="alert">
          <h1 className="text-2xl font-semibold text-fg mb-2">Não foi possível carregar os relógios</h1>
          <p className="text-muted mb-6">Verifique sua conexão e tente novamente.</p>
          <Button size="lg" onClick={retry}>Tentar novamente</Button>
        </div>
      </section>
    );
  }

  const filtros = (instanceId) => (
    <CatalogFilters
      instanceId={instanceId}
      watches={watches}
      state={state}
      counts={counts}
      onChange={(patch) => update(patch, { replace: true })}
      onClear={clear}
    />
  );

  return (
    <section className="py-16 px-6 bg-bg min-h-screen">
      <div className="max-w-7xl mx-auto">
        <header className="mb-10">
          <h1 className="text-4xl font-bold text-center text-fg mb-4">Todos os Relógios</h1>
          <p className="text-center text-muted max-w-2xl mx-auto">
            Explore nossa coleção completa de relógios mecânicos customizados sob medida.
          </p>
        </header>

        <div className="grid lg:grid-cols-[240px_1fr] gap-10">
          <aside className="hidden lg:block" aria-label="Filtros do catálogo">
            <div className="sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto overflow-x-hidden pr-2">
              {filtros('lateral')}
            </div>
          </aside>

          <div>
            <div className="flex flex-col sm:flex-row sm:items-center gap-3 mb-6">
              <div className="flex-1">
                <label htmlFor="busca-catalogo" className="sr-only">Buscar modelo ou referência</label>
                <input
                  id="busca-catalogo"
                  type="search"
                  value={state.q}
                  onChange={(event) => update({ q: event.target.value }, { replace: true })}
                  placeholder="Buscar modelo ou referência"
                  className="w-full px-4 py-2.5 rounded-[var(--radius-md)] border border-border bg-card text-fg placeholder:text-muted focus:ring-2 focus:ring-gold focus:border-transparent transition-colors"
                />
              </div>
              <div className="flex items-center gap-3">
                <label htmlFor="ordem-catalogo" className="sr-only">Ordenar por</label>
                <select
                  id="ordem-catalogo"
                  value={state.sort}
                  onChange={(event) => update({ sort: event.target.value })}
                  className="px-3 py-2.5 rounded-[var(--radius-md)] border border-border bg-card text-fg cursor-pointer focus:ring-2 focus:ring-gold focus:border-transparent transition-colors"
                >
                  {SORT_OPTIONS.map((option) => (
                    <option key={option.id} value={option.id}>{option.label}</option>
                  ))}
                </select>
                <button
                  ref={filterButtonRef}
                  type="button"
                  onClick={() => setDrawerOpen(true)}
                  aria-expanded={drawerOpen}
                  aria-controls="filtros-gaveta"
                  className="lg:hidden inline-flex items-center gap-2 px-4 py-2.5 rounded-[var(--radius-md)] border border-border bg-card text-fg font-medium hover:border-gold transition-colors cursor-pointer"
                >
                  Filtros
                  {activeCount > 0 && (
                    <span className="min-w-5 h-5 px-1.5 rounded-full bg-gold text-[var(--color-gold-foreground)] text-xs font-semibold inline-flex items-center justify-center">
                      {activeCount}
                    </span>
                  )}
                </button>
              </div>
            </div>

            <p aria-live="polite" className="text-sm text-muted mb-5">
              {results.length} {results.length === 1 ? 'relógio' : 'relógios'}
              {activeCount > 0 && ` · ${activeCount} ${activeCount === 1 ? 'filtro ativo' : 'filtros ativos'}`}
            </p>

            {results.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-3 2xl:grid-cols-4 gap-x-4 gap-y-6">
                {results.map((watch) => (
                  <WatchCard key={watch.id} watch={watch} />
                ))}
              </div>
            ) : (
              <div className="text-center py-16" role="status">
                <svg className="w-16 h-16 mx-auto text-fg mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <h2 className="text-2xl font-semibold text-fg mb-2">
                  {hasAnyFilter(state) ? 'Nenhum relógio com esses filtros' : 'Nenhum relógio disponível'}
                </h2>
                <p className="text-muted mb-6">
                  {hasAnyFilter(state) ? 'Tente remover um filtro ou limpar a busca.' : 'Volte em breve para conferir nossa coleção.'}
                </p>
                {hasAnyFilter(state) && <Button onClick={clear}>Limpar filtros</Button>}
              </div>
            )}
          </div>
        </div>
      </div>

      <div id="filtros-gaveta">
        <FilterDrawer
          open={drawerOpen}
          onClose={closeDrawer}
          triggerRef={filterButtonRef}
          resultCount={results.length}
        >
          {filtros('gaveta')}
        </FilterDrawer>
      </div>
    </section>
  );
}

export default Watches;
