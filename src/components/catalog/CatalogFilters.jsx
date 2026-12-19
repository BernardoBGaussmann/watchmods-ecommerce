import FilterGroup from './FilterGroup';
import {
  brandOptions, MOVEMENT_FILTERS, SIZE_RANGES, PRICE_RANGES, hasAnyFilter
} from '../../lib/catalogFilters';

/**
 * CatalogFilters - os 4 grupos estruturados (marca, movimento, tamanho, preço).
 * Usado na barra lateral do desktop e dentro da gaveta no celular.
 */
export default function CatalogFilters({ watches, state, counts, onChange, onClear }) {
  const brands = brandOptions(watches);
  const toggle = (group, id) => {
    const current = state[group] ?? [];
    const next = current.includes(id) ? current.filter((v) => v !== id) : [...current, id];
    onChange({ [group]: next });
  };

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-fg">Filtros</h2>
        {hasAnyFilter(state) && (
          <button type="button" onClick={onClear} className="text-sm text-muted underline underline-offset-4 hover:text-gold transition-colors cursor-pointer">
            Limpar
          </button>
        )}
      </div>

      <FilterGroup idPrefix="marca" legend="Marca" options={brands} selected={state.brand} counts={counts.brand} onToggle={(id) => toggle('brand', id)} />
      <FilterGroup idPrefix="movimento" legend="Movimento" options={MOVEMENT_FILTERS} selected={state.movement} counts={counts.movement} onToggle={(id) => toggle('movement', id)} />
      <FilterGroup idPrefix="tamanho" legend="Tamanho da caixa" options={SIZE_RANGES} selected={state.size} counts={counts.size} onToggle={(id) => toggle('size', id)} />
      <FilterGroup idPrefix="preco" legend="Preço" options={PRICE_RANGES} selected={state.price} counts={counts.price} onToggle={(id) => toggle('price', id)} />
    </div>
  );
}
