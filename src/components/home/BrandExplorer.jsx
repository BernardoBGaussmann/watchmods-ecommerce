import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { agruparMarcas } from '../../data/brands';
import BrandLogo from '../BrandLogo';

const MAX_MARCAS = 8;

/**
 * BrandExplorer — Grade com as marcas com mais modelos no catálogo.
 * Deriva as marcas do catálogo já carregado pela Home, sem requisição extra.
 */
export default function BrandExplorer({ watches = [] }) {
  // Ordena por volume de relógios para destacar as marcas com mais opções.
  const marcas = useMemo(
    () => agruparMarcas(watches).sort((a, b) => b.watchCount - a.watchCount).slice(0, MAX_MARCAS),
    [watches]
  );

  if (marcas.length === 0) return null;

  return (
    <section className="py-16 px-6 bg-accent-sand/40" aria-labelledby="marcas-home-title">
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-gold-on-light dark:text-gold mb-3">
              Catálogo
            </p>
            <h2 id="marcas-home-title" className="text-3xl sm:text-4xl font-bold text-fg leading-tight">
              Explore por marca
            </h2>
            <p className="mt-3 text-muted">
              Cada casa tem uma linguagem própria. Comece por uma delas.
            </p>
          </div>
          <Link
            to="/marcas"
            className="text-sm font-medium text-fg underline underline-offset-4 decoration-border hover:decoration-gold hover:text-gold-on-light dark:hover:text-gold transition-colors"
          >
            Ver todas as marcas <span aria-hidden="true">→</span>
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 md:gap-4">
          {marcas.map((brand) => (
            <Link
              key={brand.slug ?? brand.id}
              to={`/marca/${brand.slug ?? brand.id}`}
              className="group flex flex-col justify-between rounded-[var(--radius-2xl)] border border-border bg-card p-5 transition-colors hover:border-gold"
            >
              <BrandLogo brand={brand} className="h-7 w-28 max-w-full text-fg mb-4" />
              <div>
                <p className="text-base font-semibold text-fg group-hover:text-gold-on-light dark:group-hover:text-gold transition-colors">
                  {brand.name}
                </p>
                <p className="text-xs text-muted mt-1">
                  {brand.watchCount} {brand.watchCount === 1 ? 'relógio' : 'relógios'}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
