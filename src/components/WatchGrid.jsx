import { useState, useEffect } from 'react';
import { getWatches } from '../data/watches';
import WatchCard from './WatchCard';
import { Link } from 'react-router-dom';
import { Button } from './ui';

/**
 * WatchGrid - Grid de relógios em destaque (home page)
 * Busca catálogo do backend e mostra 4 relógios fixos + botão para ver todos
 */
function WatchGrid() {
  const [watches, setWatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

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

  // Itens marcados como destaque; se nenhum, usa os primeiros do catálogo
  const featured = watches.filter((watch) => watch.featured);
  const featuredWatches = (featured.length ? featured : watches).slice(0, 4);

  if (loading) {
    return (
      <section id="relogios" className="py-16 px-6 bg-bg">
        <div className="max-w-7xl mx-auto text-center">
          <div className="animate-spin text-primary text-4xl">⟳</div>
          <p className="mt-4 text-muted">Carregando relógios...</p>
        </div>
      </section>
    );
  }

  // Falha de carregamento não é vitrine vazia
  if (error) {
    return (
      <section id="relogios" className="py-16 px-6 bg-bg">
        <div className="max-w-md mx-auto text-center" role="alert">
          <h2 className="text-2xl font-semibold text-fg mb-2">Não foi possível carregar os destaques</h2>
          <p className="text-muted mb-6">Verifique sua conexão e tente novamente.</p>
          <Button size="lg" onClick={retry}>Tentar novamente</Button>
        </div>
      </section>
    );
  }

  return (
    <section id="relogios" className="py-16 px-6 bg-bg">
      <div className="max-w-7xl mx-auto">
        {/* Título da seção */}
        <h2 className="text-3xl font-bold text-center text-fg mb-12">
          Relógios em Destaque
        </h2>

        {/* Grid responsivo alinhado aos breakpoints da Hero:
            2 colunas até 767px (mínimo 2, nunca 1), 3 colunas de 768px a 1023px
            (janelas médias/desktop intermediário) e 4 colunas a partir de 1024px. */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-6">
          {featuredWatches.map((watch, index) => (
            /* 4º card: oculto apenas na faixa md (768–1023px), onde o grid tem 3 colunas —
               sem ele, o quarto relógio viraria item órfão na segunda linha */
            <WatchCard
              key={watch.id}
              watch={watch}
              className={index === 3 ? 'md:hidden lg:block' : ''}
            />
          ))}
        </div>

        {/* Botão Ver todos os relógios */}
        <div className="text-center mt-10">
          <Link
            to="/relogios"
            className="inline-flex items-center gap-2 px-8 py-3 bg-primary text-primary-foreground font-medium rounded-[var(--radius-lg)] hover:bg-primary-hover transition-colors cursor-pointer hover:scale-[1.02] hover:shadow-md transition-transform duration-[var(--transition-fast)] ease-[var(--easing-out)]"
          >
            Ver todos os relógios
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
            </svg>
          </Link>
        </div>
      </div>
    </section>
  );
}

export default WatchGrid;