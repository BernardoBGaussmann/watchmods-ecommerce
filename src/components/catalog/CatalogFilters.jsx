import { useState } from 'react';
import FilterGroup from './FilterGroup';
import {
  brandOptions, MOVEMENT_FILTERS, SIZE_RANGES, PRICE_RANGES, STYLE_OPTIONS, FUNCTION_OPTIONS,
  FUNCTION_FILTER_PUBLIC, hasAnyFilter
} from '../../lib/catalogFilters';

/**
 * CatalogFilters - busca e os grupos estruturados (marca, movimento, tamanho,
 * preço, estilo, função). Usado na barra lateral do desktop e na gaveta mobile.
 * Na gaveta (`inDrawer`) o título fica só no cabeçalho dela e "Limpar" vai para
 * o lado da busca, com menos respiro vertical em volta do bloco.
 */
export default function CatalogFilters({ instanceId = 'catalogo', watches, state, counts, onChange, onClear, inDrawer = false }) {
  // Rascunho local da busca: a URL normaliza o termo (trim), mas o usuário não
  // pode perder o espaço que acabou de digitar entre duas palavras.
  const [search, setSearch] = useState(state.q);
  const [lastSearch, setLastSearch] = useState(state.q);
  if (state.q !== lastSearch) {
    setLastSearch(state.q);
    setSearch(state.q);
  }
  const changeSearch = (value) => {
    setSearch(value);
    onChange({ q: value });
  };

  const brands = brandOptions(watches);
  // Opção com 0 resultado no catálogo inteiro não aparece (Fase da lua, Alarme etc.).
  const presentes = (opcoes, campo) => opcoes.filter((o) => watches.some((w) => (w[campo] ?? []).includes(o.id)));
  const styles = presentes(STYLE_OPTIONS, 'styles');
  const functions = presentes(FUNCTION_OPTIONS, 'functions');
  const toggle = (group, id) => {
    const current = state[group] ?? [];
    const next = current.includes(id) ? current.filter((v) => v !== id) : [...current, id];
    onChange({ [group]: next });
  };

  return (
    <div className="space-y-8">
      {!inDrawer && (
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-fg">Filtros</h2>
          {hasAnyFilter(state) && (
            <button type="button" onClick={onClear} className="text-sm text-muted underline underline-offset-4 hover:text-gold-on-light dark:hover:text-gold transition-colors cursor-pointer">
              Limpar
            </button>
          )}
        </div>
      )}

      {/* Busca dentro dos filtros: mesmo termo do topo, fonte da verdade é a URL */}
      <div className={inDrawer ? '-mt-2 mb-4' : ''}>
        <label htmlFor={`${instanceId}-busca`} className="sr-only">Buscar modelo ou referência</label>
        <div className="flex items-center gap-3">
          <div className="relative flex-1 min-w-0">
            <svg className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-4.35-4.35M17 11a6 6 0 11-12 0 6 6 0 0112 0z" />
            </svg>
            <input
              id={`${instanceId}-busca`}
              type="search"
              value={search}
              onChange={(event) => changeSearch(event.target.value)}
              placeholder="Buscar modelo ou referência"
              className="w-full rounded-[var(--radius-md)] border border-border bg-card py-2.5 pl-9 pr-9 text-fg placeholder:text-muted transition-colors focus:border-transparent focus:ring-2 focus:ring-gold [&::-webkit-search-cancel-button]:hidden"
            />
            {search && (
              <button
                type="button"
                onClick={() => changeSearch('')}
                aria-label="Limpar busca"
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1 text-muted transition-colors hover:text-fg cursor-pointer"
              >
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            )}
          </div>
          {inDrawer && hasAnyFilter(state) && (
            <button type="button" onClick={onClear} className="shrink-0 text-sm text-muted underline underline-offset-4 hover:text-gold-on-light dark:hover:text-gold transition-colors cursor-pointer">
              Limpar
            </button>
          )}
        </div>
      </div>

      <FilterGroup idPrefix={`${instanceId}-marca`} legend="Marca" options={brands} selected={state.brand} counts={counts.brand} onToggle={(id) => toggle('brand', id)} />
      <FilterGroup idPrefix={`${instanceId}-movimento`} legend="Movimento" options={MOVEMENT_FILTERS} selected={state.movement} counts={counts.movement} onToggle={(id) => toggle('movement', id)} />
      <FilterGroup idPrefix={`${instanceId}-tamanho`} legend="Tamanho da caixa" options={SIZE_RANGES} selected={state.size} counts={counts.size} onToggle={(id) => toggle('size', id)} />
      <FilterGroup idPrefix={`${instanceId}-preco`} legend="Preço" options={PRICE_RANGES} selected={state.price} counts={counts.price} onToggle={(id) => toggle('price', id)} />
      {styles.length > 0 && (
        <FilterGroup idPrefix={`${instanceId}-estilo`} legend="Estilo" options={styles} selected={state.style} counts={counts.style} onToggle={(id) => toggle('style', id)} />
      )}
      {FUNCTION_FILTER_PUBLIC && functions.length > 0 && (
        <FilterGroup idPrefix={`${instanceId}-funcao`} legend="Função" options={functions} selected={state.function} counts={counts.function} onToggle={(id) => toggle('function', id)} />
      )}
    </div>
  );
}
