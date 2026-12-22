import { useState } from 'react';
import {
  visibleFilterOptions, collapseButtonLabel,
  COLLAPSE_MIN_OPTIONS
} from '../../lib/catalogFilters';

/**
 * FilterGroup - um grupo de filtro com legenda e contadores.
 * Usa fieldset/legend para leitores de tela e checkbox nativo para teclado.
 * Grupos com mais de 5 opções começam recolhidos, com estado local por instância.
 */
export default function FilterGroup({ legend, options, selected, counts, onToggle, idPrefix }) {
  const [expanded, setExpanded] = useState(false);
  const listId = `${idPrefix}-lista`;
  const visible = visibleFilterOptions(options, { selected, counts, expanded });
  const hidden = options.length - visible.length;
  const collapsible = options.length >= COLLAPSE_MIN_OPTIONS;

  // mx-0 (em vez de m-0) mantém as margens de bloco livres para o space-y do container.
  return (
    <fieldset className="border-0 p-0 mx-0">
      <legend className="text-[15px] font-semibold text-fg mb-3">{legend}</legend>
      <ul id={listId} className="space-y-1.5">
        {visible.map((option) => {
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
      {collapsible && (expanded || hidden > 0) && (
        <div className="relative mt-1">
          {!expanded && hidden > 0 && (
            <div aria-hidden="true" className="pointer-events-none absolute -top-7 left-0 right-0 h-6 bg-gradient-to-t from-bg to-transparent" />
          )}
          <button
            type="button"
            aria-expanded={expanded}
            aria-controls={listId}
            onClick={() => setExpanded((value) => !value)}
            className="mt-1 inline-flex items-center gap-1 text-sm font-medium text-gold-on-light dark:text-gold underline-offset-4 hover:underline cursor-pointer"
          >
            {collapseButtonLabel({ legend, hidden, expanded })}
            <svg
              className={`h-3.5 w-3.5 shrink-0 transition-transform ${expanded ? 'rotate-180' : ''}`}
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="m6 9 6 6 6-6" />
            </svg>
          </button>
        </div>
      )}
    </fieldset>
  );
}
