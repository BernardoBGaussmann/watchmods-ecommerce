/**
 * FilterGroup - um grupo de filtro com legenda e contadores.
 * Usa fieldset/legend para leitores de tela e checkbox nativo para teclado.
 */
export default function FilterGroup({ legend, options, selected, counts, onToggle, idPrefix }) {
  return (
    <fieldset className="border-0 p-0 m-0">
      <legend className="text-sm font-semibold text-fg mb-3">{legend}</legend>
      <ul className="space-y-1.5">
        {options.map((option) => {
          const checked = selected.includes(option.id);
          const count = counts[option.id] ?? 0;
          const disabled = count === 0 && !checked;
          return (
            <li key={option.id}>
              <label className={`flex items-center gap-2.5 text-sm cursor-pointer rounded-[var(--radius-sm)] px-1 py-1 transition-colors ${
                disabled ? 'text-muted/50 cursor-not-allowed' : 'text-fg hover:text-gold-on-light dark:hover:text-gold'
              }`}>
                <input
                  id={`${idPrefix}-${option.id}`}
                  type="checkbox"
                  checked={checked}
                  disabled={disabled}
                  onChange={() => onToggle(option.id)}
                  className="h-4 w-4 shrink-0 accent-[var(--color-gold)] cursor-pointer disabled:cursor-not-allowed"
                />
                <span className="flex-1">{option.label}</span>
                <span className="text-xs tabular-nums text-muted" aria-hidden="true">{count}</span>
              </label>
            </li>
          );
        })}
      </ul>
    </fieldset>
  );
}
