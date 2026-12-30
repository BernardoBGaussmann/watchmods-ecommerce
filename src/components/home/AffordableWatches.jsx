import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import WatchCard from '../WatchCard';

const MAX_CARDS = 4;

/**
 * AffordableWatches — Vitrine com os modelos disponíveis de menor preço.
 * Recebe o catálogo já carregado pela Home, sem requisição extra.
 */
export default function AffordableWatches({ watches = [] }) {
  // Disponíveis primeiro, do menor para o maior preço (não muta o catálogo original).
  const maisAcessiveis = useMemo(
    () => watches
      .filter((watch) => watch.stock > 0)
      .sort((a, b) => a.price - b.price)
      .slice(0, MAX_CARDS),
    [watches]
  );

  if (maisAcessiveis.length === 0) return null;

  return (
    <section className="py-20 px-6 bg-accent-sand dark:bg-[#252523]" aria-labelledby="acessiveis-home-title">
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-gold-on-light dark:text-gold mb-3">
              Para começar
            </p>
            <h2 id="acessiveis-home-title" className="text-3xl sm:text-4xl font-bold text-fg leading-tight">
              Portas de entrada para a coleção
            </h2>
            <p className="mt-3 text-muted">
              Modelos disponíveis com os menores preços do catálogo.
            </p>
          </div>
          <Link
            to="/relogios?ordem=preco-asc"
            className="text-sm font-medium text-fg underline underline-offset-4 decoration-border hover:decoration-gold hover:text-gold-on-light dark:hover:text-gold transition-colors"
          >
            Ver todos por menor preço <span aria-hidden="true">→</span>
          </Link>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-6">
          {maisAcessiveis.map((watch) => (
            <WatchCard key={watch.id} watch={watch} />
          ))}
        </div>
      </div>
    </section>
  );
}
