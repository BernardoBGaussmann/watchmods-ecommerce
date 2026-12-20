import FilterGroup from './FilterGroup';
import {
  brandOptions, MOVEMENT_FILTERS, SIZE_RANGES, PRICE_RANGES, STYLE_OPTIONS, FUNCTION_OPTIONS,
  FUNCTION_FILTER_PUBLIC, hasAnyFilter
} from '../../lib/catalogFilters';

/**
 * CatalogFilters - os 4 grupos estruturados (marca, movimento, tamanho, preço).
 * Usado na barra lateral do desktop e dentro da gaveta no celular.
 */
export default function CatalogFilters({ instanceId = 'catalogo', watches, state, counts, onChange, onClear }) {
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
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-fg">Filtros</h2>
        {hasAnyFilter(state) && (
          <button type="button" onClick={onClear} className="text-sm text-muted underline underline-offset-4 hover:text-gold-on-light dark:hover:text-gold transition-colors cursor-pointer">
            Limpar
          </button>
        )}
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
