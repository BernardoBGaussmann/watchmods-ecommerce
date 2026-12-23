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
          <p className="mb-6 flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.2em] text-gold-on-light dark:text-gold">
            <span className="h-px w-10 bg-gold" aria-hidden="true" />
            Catálogo
          </p>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h1 className="font-display text-5xl leading-none sm:text-6xl">Marcas</h1>
            {marcas && marcas.length > 0 && (
              <p className="text-sm text-muted">{marcas.length} marcas no catálogo</p>
            )}
          </div>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-muted">
            Cada marca tem uma história e um jeito próprio de entender o relógio.
            Escolha uma para conhecer os modelos disponíveis.
          </p>
        </div>
      </section>

      <section className="px-6 pb-20">
        <div className="mx-auto max-w-6xl">
          {error ? (
            <div role="alert" className="rounded-[var(--radius-2xl)] border border-border bg-card p-8 text-center">
              <p className="font-display text-2xl">Não foi possível carregar as marcas</p>
              <p className="mt-2 text-muted">Verifique sua conexão e tente novamente.</p>
              <button
                type="button"
                onClick={tentarNovamente}
                className="mt-6 inline-flex rounded-[var(--radius-lg)] bg-primary px-5 py-2.5 font-medium text-primary-foreground transition-colors hover:bg-primary-hover"
              >
                Tentar novamente
              </button>
            </div>
          ) : !marcas ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-label="Carregando marcas">
              {[0, 1, 2, 3, 4, 5].map((n) => (
                <div key={n} className="min-h-56 animate-pulse rounded-[var(--radius-2xl)] border border-border bg-card p-6">
                  <div className="h-8 w-32 rounded bg-accent-sand" />
                  <div className="mt-16 h-4 w-3/4 rounded bg-accent-sand" />
                  <div className="mt-2 h-4 w-1/2 rounded bg-accent-sand" />
                </div>
              ))}
            </div>
          ) : marcas.length === 0 ? (
            <p className="rounded-[var(--radius-2xl)] border border-border bg-card p-8 text-center text-muted">
              Nenhuma marca cadastrada no catálogo.
            </p>
          ) : (
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {marcas.map((brand) => (
                <li key={brand.id}>
                  <Link
                    to={`/marca/${brand.slug}`}
                    className="group flex h-full min-h-56 flex-col justify-between gap-6 rounded-[var(--radius-2xl)] border border-border bg-card p-6 transition-colors hover:border-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <BrandLogo brand={brand} className="h-8 w-32 max-w-[60%] text-fg" />
                      <span className="shrink-0 text-xs tabular-nums text-muted">
                        {brand.watchCount} {brand.watchCount === 1 ? 'relógio' : 'relógios'}
                      </span>
                    </div>

                    <div>
                      <h2 className="font-display text-2xl leading-tight text-fg group-hover:text-gold-on-light dark:group-hover:text-gold">
                        {brand.name}
                      </h2>
                      <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-muted">
                        {resumo(brand.description) ?? `Relógios ${brand.name} disponíveis no catálogo.`}
                      </p>
                    </div>

                    <span className="inline-flex items-center gap-2 text-sm font-medium text-gold-on-light dark:text-gold">
                      Ver relógios
                      <span className="h-px w-6 bg-current transition-all group-hover:w-10" aria-hidden="true" />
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
