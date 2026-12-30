import { useEffect, useState } from 'react';
import { getWatches } from '../data/watches';
import { Button } from '../components/ui';
import Hero from '../components/Hero';
import WatchGrid from '../components/WatchGrid';
import CatalogShortcuts from '../components/home/CatalogShortcuts';
import BrandExplorer from '../components/home/BrandExplorer';
import AffordableWatches from '../components/home/AffordableWatches';
import CollectorGuide from '../components/home/CollectorGuide';
import AboutSection from '../components/home/AboutSection';
import StoreHighlights from '../components/home/StoreHighlights';

/**
 * Home — Carrega o catálogo uma única vez e compõe as seções da página inicial:
 * destaque → navegação guiada → marcas → entrada acessível → guia → proposta → diferenciais.
 */
export default function Home() {
  const [watches, setWatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let ativo = true;
    setLoading(true);
    setError(false);
    getWatches()
      .then((lista) => { if (ativo) setWatches(lista); })
      .catch((err) => {
        console.error('Erro ao buscar relógios:', err);
        if (ativo) setError(true);
      })
      .finally(() => { if (ativo) setLoading(false); });
    return () => { ativo = false; };
  }, [reloadKey]);

  return (
    <>
      <Hero />
      {loading ? (
        <section className="py-16 px-6 bg-bg min-h-[40vh]">
          <div className="max-w-7xl mx-auto text-center">
            <div className="animate-spin text-primary text-4xl">⟳</div>
            <p className="mt-4 text-muted">Carregando relógios...</p>
          </div>
        </section>
      ) : error ? (
        <section className="py-16 px-6 bg-bg min-h-[40vh]">
          <div className="max-w-md mx-auto text-center" role="alert">
            <h2 className="text-2xl font-semibold text-fg mb-2">Não foi possível carregar os relógios</h2>
            <p className="text-muted mb-6">Verifique sua conexão e tente novamente.</p>
            <Button size="lg" onClick={() => setReloadKey((key) => key + 1)}>Tentar novamente</Button>
          </div>
        </section>
      ) : (
        <>
          <WatchGrid watches={watches} />
          <CatalogShortcuts />
          <BrandExplorer watches={watches} />
          <AffordableWatches watches={watches} />
          <CollectorGuide />
          <AboutSection />
          <StoreHighlights />
        </>
      )}
    </>
  );
}
