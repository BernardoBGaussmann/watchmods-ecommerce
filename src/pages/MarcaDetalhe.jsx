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
          <div className="h-4 w-32 rounded bg-accent-sand" />
          <div className="mt-10 h-40 rounded-[var(--radius-2xl)] border border-border bg-card" />
        </div>
      </div>
    );
  }

  if (estado.error) {
    return (
      <div className="min-h-screen bg-bg px-6 py-16" role="alert">
        <div className="mx-auto max-w-md rounded-[var(--radius-2xl)] border border-border bg-card p-8 text-center">
          <p className="font-display text-2xl text-fg">Não foi possível carregar a marca</p>
          <p className="mt-2 text-muted">{estado.error}</p>
          <Link to="/marcas" className="mt-6 inline-flex rounded-[var(--radius-lg)] bg-primary px-5 py-2.5 font-medium text-primary-foreground hover:bg-primary-hover">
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
      <section className="px-6 pt-12 sm:pt-16">
        <div className="mx-auto max-w-6xl">
          <Link to="/marcas" className="text-sm text-muted transition-colors hover:text-gold-on-light dark:hover:text-gold">
            Todas as marcas
          </Link>

          <header className="mt-8 grid gap-8 border-b border-border pb-10 md:grid-cols-[auto_minmax(0,1fr)] md:items-start md:gap-12">
            <div className="flex h-28 w-44 items-center justify-center rounded-[var(--radius-2xl)] border border-border bg-card p-6 text-fg">
              <BrandLogo brand={marca} className="h-10 w-full" />
            </div>
            <div className="min-w-0">
              <h1 className="font-display text-4xl leading-tight sm:text-5xl">{marca.name}</h1>
              <div className="mt-5 max-w-[65ch] space-y-4 text-base leading-relaxed text-muted">
                {(paragrafos.length ? paragrafos : [`Conheça os relógios ${marca.name} disponíveis no catálogo.`]).map((paragrafo) => (
                  <p key={paragrafo.slice(0, 40)}>{paragrafo}</p>
                ))}
              </div>
              <p className="mt-5 text-sm text-muted">
                {relogios.length} {relogios.length === 1 ? 'relógio' : 'relógios'} desta marca
              </p>
            </div>
          </header>
        </div>
      </section>

      <section className="px-6 py-10 sm:py-12">
        <div className="mx-auto max-w-6xl">
          {relogios.length > 0 ? (
            <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 2xl:grid-cols-4">
              {relogios.map((watch) => <WatchCard key={watch.id} watch={watch} />)}
            </div>
          ) : (
            <div className="rounded-[var(--radius-2xl)] border border-border bg-card p-10 text-center">
              <p className="font-display text-2xl text-fg">Nenhum relógio dessa marca por enquanto</p>
              <p className="mt-2 text-muted">Volte em breve ou veja outras marcas do catálogo.</p>
              <Link to="/marcas" className="mt-6 inline-flex rounded-[var(--radius-lg)] border border-border px-5 py-2.5 font-medium text-fg transition-colors hover:border-gold hover:text-gold-on-light dark:hover:text-gold">
                Explorar marcas
              </Link>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
