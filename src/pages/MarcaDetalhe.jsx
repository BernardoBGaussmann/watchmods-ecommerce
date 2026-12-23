import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import BrandLogo from '../components/BrandLogo';
import WatchCard from '../components/WatchCard';
import NotFound from './NotFound';
import { getMarcas, paragrafosDaMarca } from '../data/brands';
import { getWatches } from '../data/watches';

/**
 * MarcaDetalhe - página própria de uma marca com os seus relógios.
 * 404 quando o slug não existe; estado vazio quando a marca não tem relógios.
 */
export default function MarcaDetalhe() {
  const { slug } = useParams();
  // Resultado guardado com o slug que o gerou: troca de rota conta como carregando.
  const [dados, setDados] = useState(null);

  useEffect(() => {
    let alive = true;
    Promise.all([getMarcas(), getWatches()])
      .then(([marcas, relogios]) => {
        if (!alive) return;
        const marca = marcas.find((brand) => brand.slug === slug) ?? null;
        setDados({
          slug,
          marca,
          relogios: marca ? relogios.filter((watch) => watch.brand?.slug === marca.slug) : [],
          error: null
        });
      })
      .catch((err) => { if (alive) setDados({ slug, marca: null, relogios: [], error: err.message }); });
    return () => { alive = false; };
  }, [slug]);

  const estado = dados?.slug === slug ? dados : null;

  if (!estado) {
    return (
      <div className="min-h-screen bg-bg px-6 py-16" aria-busy="true" aria-label="Carregando marca">
        <div className="mx-auto max-w-6xl animate-pulse">
          <div className="h-4 w-24 rounded bg-accent-sand dark:bg-dark-card" />
          <div className="mt-10 h-52 rounded-[var(--radius-2xl)] bg-accent-sand/70 dark:bg-dark-card" />
        </div>
      </div>
    );
  }

  if (estado.error) {
    return (
      <div className="min-h-screen bg-bg px-6 py-16" role="alert">
        <div className="mx-auto max-w-md rounded-[var(--radius-2xl)] bg-accent-sand/70 p-8 text-center dark:bg-dark-card sm:p-10">
          <p className="font-display text-2xl text-fg">Não foi possível carregar a marca</p>
          <p className="mt-2 text-muted">{estado.error}</p>
          <Link to="/marcas" className="mt-6 inline-flex rounded-[var(--radius-lg)] bg-primary px-5 py-2.5 font-medium text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold">
            Ver todas as marcas
          </Link>
        </div>
      </div>
    );
  }

  if (!estado.marca) return <NotFound />;

  const { marca, relogios } = estado;
  const paragrafos = paragrafosDaMarca(marca.description);

  return (
    <div className="min-h-screen bg-bg text-fg">
      <section className="px-6 pt-10 sm:pt-14">
        <div className="mx-auto max-w-6xl">
          <Link
            to="/marcas"
            className="inline-flex items-center gap-2 text-sm text-muted transition-colors hover:text-gold-on-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold dark:hover:text-gold"
          >
            <span aria-hidden="true">←</span>
            Todas as marcas
          </Link>

          <header className="mt-8 rounded-[var(--radius-2xl)] bg-accent-sand/60 px-6 py-8 dark:bg-dark-card sm:px-10 sm:py-10">
            <div className="grid gap-8 md:grid-cols-[minmax(0,12rem)_minmax(0,1fr)] md:items-start md:gap-12">
              <div className="flex min-h-28 items-center justify-start rounded-[var(--radius-xl)] bg-bg/80 p-6 text-fg dark:bg-black/20 sm:min-h-36">
                <BrandLogo brand={marca} className="h-10 w-full max-w-[10rem]" />
              </div>
              <div className="min-w-0">
                <p className="mb-4 text-xs font-semibold uppercase tracking-[0.24em] text-gold-on-light dark:text-gold">
                  Marca
                </p>
                <h1 className="font-display text-4xl leading-[1.02] tracking-tight sm:text-5xl lg:text-6xl">{marca.name}</h1>
                <div className="mt-6 max-w-[65ch] space-y-4 text-base leading-relaxed text-muted sm:text-lg">
                  {(paragrafos.length ? paragrafos : [`Conheça os relógios ${marca.name} disponíveis no catálogo.`]).map((paragrafo) => (
                    <p key={paragrafo.slice(0, 40)}>{paragrafo}</p>
                  ))}
                </div>
                <p className="mt-6 inline-flex rounded-full bg-bg/80 px-4 py-2 text-sm text-muted dark:bg-black/20">
                  {relogios.length} {relogios.length === 1 ? 'relógio' : 'relógios'} desta marca
                </p>
              </div>
            </div>
          </header>
        </div>
      </section>

      <section className="px-6 py-12 sm:py-16">
        <div className="mx-auto max-w-6xl">
          {relogios.length > 0 ? (
            <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 2xl:grid-cols-4">
              {relogios.map((watch) => <WatchCard key={watch.id} watch={watch} />)}
            </div>
          ) : (
            <div className="rounded-[var(--radius-2xl)] bg-accent-sand/70 p-10 text-center dark:bg-dark-card sm:p-14">
              <p className="font-display text-3xl text-fg">Nenhum relógio dessa marca por enquanto</p>
              <p className="mt-3 text-muted">Volte em breve ou veja outras marcas do catálogo.</p>
              <Link
                to="/marcas"
                className="mt-7 inline-flex rounded-[var(--radius-lg)] bg-primary px-5 py-2.5 font-medium text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
              >
                Explorar marcas
              </Link>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
