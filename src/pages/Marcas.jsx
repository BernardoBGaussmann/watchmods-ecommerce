import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import BrandLogo from '../components/BrandLogo';
import { getMarcas } from '../data/brands';

/** Primeiro trecho do texto da marca, para caber no bloco. */
function resumo(texto, limite = 150) {
  const limpo = String(texto ?? '').trim();
  if (!limpo) return null;
  return limpo.length > limite ? `${limpo.slice(0, limite - 1).trimEnd()}…` : limpo;
}

/**
 * Marcas - grade de blocos clicáveis, um por marca, levando à página da marca.
 */
export default function Marcas() {
  const [marcas, setMarcas] = useState(null);
  const [error, setError] = useState(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let alive = true;
    getMarcas()
      .then((lista) => { if (alive) setMarcas(lista); })
      .catch((err) => { if (alive) setError(err.message); });
    return () => { alive = false; };
  }, [reload]);

  const tentarNovamente = () => {
    setMarcas(null);
    setError(null);
    setReload((n) => n + 1);
  };

  return (
    <div className="min-h-screen bg-bg text-fg">
      <section className="px-6 pb-10 pt-16 sm:pt-20">
        <div className="mx-auto max-w-6xl">
          <p className="mb-6 text-xs font-semibold uppercase tracking-[0.24em] text-gold-on-light dark:text-gold">
            Catálogo
          </p>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h1 className="font-display text-5xl leading-none tracking-tight sm:text-6xl lg:text-7xl">Marcas</h1>
            {marcas && marcas.length > 0 && (
              <p className="rounded-full bg-accent-sand px-4 py-2 text-sm text-muted dark:bg-dark-card">
                {marcas.length} marcas no catálogo
              </p>
            )}
          </div>
          <p className="mt-7 max-w-2xl text-lg leading-relaxed text-muted">
            Cada marca tem uma história e um jeito próprio de entender o relógio.
            Escolha uma para conhecer os modelos disponíveis.
          </p>
        </div>
      </section>

      <section className="px-6 pb-20">
        <div className="mx-auto max-w-6xl">
          {error ? (
            <div role="alert" className="rounded-[var(--radius-2xl)] bg-accent-sand/70 p-8 text-center dark:bg-dark-card sm:p-10">
              <p className="font-display text-2xl">Não foi possível carregar as marcas</p>
              <p className="mt-2 text-muted">Verifique sua conexão e tente novamente.</p>
              <button
                type="button"
                onClick={tentarNovamente}
                className="mt-6 inline-flex rounded-[var(--radius-lg)] bg-primary px-5 py-2.5 font-medium text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
              >
                Tentar novamente
              </button>
            </div>
          ) : !marcas ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-label="Carregando marcas">
              {[0, 1, 2, 3, 4, 5].map((n) => (
                <div key={n} className="min-h-60 animate-pulse rounded-[var(--radius-2xl)] bg-accent-sand/70 p-7 dark:bg-dark-card">
                  <div className="h-8 w-32 rounded bg-black/5 dark:bg-white/10" />
                  <div className="mt-20 h-4 w-3/4 rounded bg-black/5 dark:bg-white/10" />
                  <div className="mt-2 h-4 w-1/2 rounded bg-black/5 dark:bg-white/10" />
                </div>
              ))}
            </div>
          ) : marcas.length === 0 ? (
            <p className="rounded-[var(--radius-2xl)] bg-accent-sand/70 p-10 text-center text-muted dark:bg-dark-card">
              Nenhuma marca cadastrada no catálogo.
            </p>
          ) : (
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {marcas.map((brand) => (
                <li key={brand.id}>
                  <Link
                    to={`/marca/${brand.slug}`}
                    className="group flex h-full min-h-60 flex-col justify-between gap-8 rounded-[var(--radius-2xl)] bg-accent-sand/60 p-7 transition-all duration-200 hover:-translate-y-1 hover:bg-accent-sand hover:shadow-[var(--shadow-card-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold dark:bg-dark-card dark:hover:bg-[#252523]"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <BrandLogo brand={brand} className="h-8 w-32 max-w-[60%] text-fg" />
                      <span className="shrink-0 text-xs tabular-nums text-muted">
                        {brand.watchCount} {brand.watchCount === 1 ? 'relógio' : 'relógios'}
                      </span>
                    </div>

                    <div>
                      <h2 className="font-display text-3xl leading-tight text-fg transition-colors group-hover:text-gold-on-light dark:group-hover:text-gold">
                        {brand.name}
                      </h2>
                      <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-muted">
                        {resumo(brand.description) ?? `Relógios ${brand.name} disponíveis no catálogo.`}
                      </p>
                    </div>

                    <span className="inline-flex items-center gap-3 text-sm font-medium text-fg">
                      <span className="text-gold-on-light dark:text-gold">Ver relógios</span>
                      <svg
                        className="h-4 w-4 text-gold-on-light transition-transform duration-200 group-hover:translate-x-1 dark:text-gold"
                        viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14m-6-5 5 5-5 5" />
                      </svg>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
