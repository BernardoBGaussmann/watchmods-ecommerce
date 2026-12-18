import { useParams, Link, useNavigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { getWatchById, formatPrice, calculateInstallments } from '../data/watches';
import BrandLogo from '../components/BrandLogo';
import WatchGallery from '../components/WatchGallery';

/**
 * WatchDetails - Página de detalhes do relógio
 * Busca o relógio por ID via API do backend
 * @param {Object} props - Props do componente
 * @param {Function} props.onAddToCart - Função para adicionar item ao carrinho
 */
function WatchDetails({ onAddToCart, cart = [] }) {
  const { id } = useParams();
  const navigate = useNavigate();
  // Resultado da última busca; loading é derivado para não exibir relógio anterior durante a navegação
  const [result, setResult] = useState({ id: null, watch: null, error: false });
  const { watch, error } = result;
  const loading = result.id !== id;
  const [reloadKey, setReloadKey] = useState(0);
  // Estado local para feedback visual do botão "Adicionar ao Carrinho"
  const [addedFeedback, setAddedFeedback] = useState(false);
  // Estado para parcelamento selecionado (null = à vista/Pix, 1-12 = cartão)
  const [selectedInstallments, setSelectedInstallments] = useState(null);
  // Estado para aviso de estoque
  const [stockWarning, setStockWarning] = useState('');

  // Busca relógio do backend
  useEffect(() => {
    let active = true;
    getWatchById(id)
      .then((data) => {
        if (active) setResult({ id, watch: data, error: false });
      })
      .catch((err) => {
        console.error('Erro ao buscar relógio:', err);
        if (active) setResult({ id, watch: null, error: true });
      });
    return () => {
      active = false;
    };
  }, [id, reloadKey]);

  // Loading state
  if (loading) {
    return (
      <section className="min-h-screen flex items-center justify-center bg-bg px-6">
        <div className="text-center">
          <div className="animate-spin text-primary text-4xl">⟳</div>
          <p className="mt-4 text-muted">Carregando relógio...</p>
        </div>
      </section>
    );
  }

  // Falha de rede/API não é "não encontrado"
  if (error) {
    return (
      <section className="min-h-screen flex items-center justify-center bg-bg px-6">
        <div className="text-center max-w-md" role="alert">
          <h1 className="text-3xl font-bold text-fg mb-4">
            Não foi possível carregar o relógio
          </h1>
          <p className="text-muted mb-6">Verifique sua conexão e tente novamente.</p>
          <button
            onClick={() => setReloadKey((key) => key + 1)}
            className="inline-flex items-center gap-2 px-6 py-3 bg-primary text-primary-foreground font-medium rounded-[var(--radius-lg)] hover:bg-primary-hover transition-colors"
          >
            Tentar novamente
          </button>
        </div>
      </section>
    );
  }

  // Relógio não encontrado
  if (!watch) {
    return (
      <section className="min-h-screen flex items-center justify-center bg-bg px-6">
        <div className="text-center max-w-md">
          <h1 className="text-3xl font-bold text-fg mb-4">
            Relógio não encontrado
          </h1>
          <p className="text-muted mb-6">
            O relógio que você procura não existe ou foi removido.
          </p>
          <Link
            to="/"
            className="inline-flex items-center gap-2 px-6 py-3 bg-primary text-primary-foreground font-medium rounded-[var(--radius-lg)] hover:bg-primary-hover transition-colors cursor-pointer hover:scale-[1.02] hover:shadow-md transition-transform duration-[var(--transition-fast)] ease-[var(--easing-out)]"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
            Voltar para a vitrine
          </Link>
        </div>
      </section>
    );
  }

  // Calcula opções de parcelamento
  const installmentOptions = calculateInstallments(watch.price);

  // Opção selecionada atualmente
  const selectedOption = selectedInstallments
    ? installmentOptions.find((opt) => opt.installments === selectedInstallments)
    : null;

  // Estoque conhecido: considera o que já está no carrinho (backend é a autoridade final)
  const inCart = cart.find((item) => item.id === watch.id)?.quantity || 0;
  const atLimit = watch.stock != null && inCart >= watch.stock;

  // Handler para "Adicionar ao Carrinho"
  const handleAddToCart = () => {
    if (!watch.stock || watch.stock <= 0) return;
    if (atLimit) {
      setStockWarning(`Você já tem ${inCart} unidade(s) deste relógio no carrinho — limite de estoque.`);
      return;
    }
    onAddToCart(watch, selectedInstallments);
    setAddedFeedback(true);
    setTimeout(() => setAddedFeedback(false), 1500);
  };

  // Handler para "Comprar Agora"
  const handleBuyNow = () => {
    if (!watch.stock || watch.stock <= 0) return;
    if (atLimit) {
      setStockWarning(`Você já tem ${inCart} unidade(s) deste relógio no carrinho — limite de estoque.`);
      return;
    }
    onAddToCart(watch, selectedInstallments);
    navigate('/carrinho');
  };

  const BLOCK_LABELS = { PROCEDENCIA: 'PROCEDÊNCIA', MOSTRADOR_E_PULSEIRA: 'MOSTRADOR E PULSEIRA' };

  // GERAL is assembled from the watch fields (brand, line, reference, size);
  // a manual spec row with the same label wins over the assembled one.
  const allSpecs = watch.specItems ?? [];
  const geralLabels = new Set(
    allSpecs.filter(s => s.block === 'GERAL').map(s => s.label.trim().toLowerCase())
  );
  const injectedGeral = [
    watch.brand?.name ? { block: 'GERAL', label: 'Marca', value: watch.brand.name } : null,
    watch.line ? { block: 'GERAL', label: 'Linha', value: watch.line } : null,
    watch.reference ? { block: 'GERAL', label: 'Referência', value: watch.reference } : null,
    watch.size ? { block: 'GERAL', label: 'Tamanho', value: watch.size } : null
  ].filter(item => item && !geralLabels.has(item.label.toLowerCase()));
  const effectiveSpecItems = [...injectedGeral, ...allSpecs];

  // Helper para renderizar uma coluna da ficha técnica (desktop)
  const renderSpecColumn = (specItems, blocks) => {
    return blocks.map((block) => {
      const items = specItems.filter(s => s.block === block);
      if (!items.length) return null;
      const label = BLOCK_LABELS[block] ?? block;
      return (
        <div key={block} className="space-y-4">
          <h3 className="text-sm font-semibold text-fg uppercase tracking-wider text-primary pb-2 border-b border-border">
            {label}
          </h3>
          <dl className="space-y-3 divide-y divide-border">
            {items.map((item, idx) => (
              <div key={idx} className="flex flex-col sm:flex-row gap-2 py-1">
                <dt className="text-sm font-medium text-muted shrink-0 sm:w-48">{item.label}</dt>
                <dd className="text-sm text-fg break-words">{item.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      );
    });
  };

  return (
    <section className="min-h-screen bg-bg py-16 px-6">
      <div className="max-w-7xl mx-auto">
        {/* Breadcrumb / Voltar */}
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-sm text-muted hover:text-primary transition-colors mb-8 cursor-pointer"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          Voltar para a vitrine
        </Link>

        {/* Grid principal: imagem à esquerda, info à direita */}
        <div className="grid lg:grid-cols-2 gap-12 items-start">
          {/* Coluna da imagem - carrossel de fotos */}
          <WatchGallery key={watch.id} images={watch.images?.length ? watch.images : [watch.imageUrl]} name={watch.name}>
            {/* Badge fora de estoque */}
            {!watch.stock || watch.stock <= 0 ? (
              <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                <span className="px-4 py-2 bg-destructive text-destructive-foreground text-lg font-semibold rounded-[var(--radius-lg)]">
                  Fora de estoque
                </span>
              </div>
            ) : null}
            {/* Badge destaque */}
            {watch.featured && (
              <div className="absolute top-4 left-4">
                <span className="px-3 py-1 bg-primary text-primary-foreground text-sm font-bold rounded-[var(--radius-full)]">
                  Destaque
                </span>
              </div>
            )}
          </WatchGallery>

          {/* Coluna das informações */}
          <div className="space-y-6">
            {/* Marca + Nome */}
            <BrandLogo brand={watch.brand} />
            <h1 className="text-4xl font-bold text-fg">
              {watch.model || watch.name}
            </h1>
            {watch.reference && (
              <p className="text-sm text-muted font-mono">Ref. {watch.reference}</p>
            )}

            {/* Descrição */}
            {watch.description?.trim() ? (
              <div className="border-t border-border pt-6">
                <p className="text-sm text-muted">Descrição</p>
                <p className="mt-1 text-base leading-relaxed text-fg">{watch.description}</p>
              </div>
            ) : null}

            {/* Especificações */}
            <div className="space-y-4 border-t border-border pt-6">
              {/* Tamanho da caixa */}
              <div className="flex items-center gap-3">
                <div className="p-2 bg-accent-sand rounded-[var(--radius-lg)]">
                  <svg className="w-6 h-6 text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <div>
                  <p className="text-sm text-muted">Tamanho da caixa</p>
                  <p className="text-xl font-semibold text-fg">{watch.caseSize || 'Não informado'}</p>
                </div>
              </div>

              {/* Movimento */}
              {watch.movement ? (
                <div className="flex items-center gap-3 border-t border-border pt-4">
                  <div className="p-2 bg-accent-sand rounded-[var(--radius-lg)]">
                    <svg className="w-6 h-6 text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                  <div>
                    <p className="text-sm text-muted">Movimento</p>
                    <p className="text-xl font-semibold text-fg">{watch.movement}</p>
                  </div>
                </div>
              ) : null}

              {/* Preço com dropdown de parcelamento */}
              <div className="flex items-center gap-3 border-t border-border pt-4">
                <div className="p-2 bg-accent-sand rounded-[var(--radius-lg)]">
                  <svg className="w-6 h-6 text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <div className="flex-1">
                  <p className="text-sm text-muted">Preço</p>
                  {/* Preço original sempre visível */}
                  <p className="text-3xl font-bold text-fg">
                    {formatPrice(watch.price)} <span className="text-lg font-normal text-muted">à vista no Pix</span>
                  </p>

                  {/* Dropdown de parcelamento - fonte menor, sem total */}
                  <div className="mt-3">
                    <label htmlFor="installments" className="block text-sm font-medium text-fg mb-1">
                      Parcelamento
                    </label>
                    <select
                      id="installments"
                      value={selectedInstallments || ''}
                      onChange={(e) => setSelectedInstallments(e.target.value ? Number(e.target.value) : null)}
                      className="w-full max-w-xs px-3 py-2 rounded-[var(--radius-lg)] border border-border bg-card text-sm text-fg focus:ring-2 focus:ring-gold focus:border-transparent transition-colors"
                    >
                      <option value="">À vista no Pix</option>
                      {installmentOptions.map((opt) => (
                        <option key={opt.installments} value={opt.installments}>
                          {opt.installments}x de {formatPrice(opt.installmentAmount)}
                        </option>
                      ))}
                    </select>
                    <p className="mt-1 text-xs text-muted">
                      {selectedOption
                        ? `Total com juros: ${formatPrice(selectedOption.totalAmount)}`
                        : 'Sem juros no Pix'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Status de estoque */}
              <div className="flex items-center gap-3">
                <div className="p-2 bg-accent-sand rounded-[var(--radius-lg)]">
                  <svg className="w-6 h-6 text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                  </svg>
                </div>
                <div>
                  <p className="text-sm text-muted">Disponibilidade</p>
                  <p className="text-xl font-semibold text-fg">
                    {watch.stock && watch.stock > 0 ? `Em estoque (${watch.stock} un.)` : 'Fora de estoque'}
                  </p>
                </div>
              </div>
              {/* Aviso de estoque */}
              {stockWarning && (
                <div className="p-3 bg-accent-sand border border-gold rounded-[var(--radius-lg)] text-fg text-sm">
                  {stockWarning}
                </div>
              )}
            </div>

            {/* Botões de ação + Trust badges */}
            <div className="space-y-4 border-t border-border pt-6">
              {/* Botão principal: Comprar Agora */}
              <button
                onClick={handleBuyNow}
                className={`w-full py-4 px-6 text-lg font-semibold rounded-[var(--radius-xl)] transition-all ${
                  watch.stock && watch.stock > 0
                    ? 'bg-primary text-primary-foreground hover:bg-primary-hover focus:ring-4 focus:ring-gold/30'
                    : 'bg-accent-sand text-muted cursor-not-allowed'
                }`}
                disabled={!watch.stock || watch.stock <= 0}
                aria-label={watch.stock && watch.stock > 0 ? `Comprar ${watch.name} agora` : `${watch.name} fora de estoque`}
              >
                {watch.stock && watch.stock > 0 ? 'Comprar Agora' : 'Indisponível'}
              </button>

              {/* Botão secundário: Adicionar ao Carrinho */}
              <button
                onClick={handleAddToCart}
                className={`w-full py-4 px-6 text-lg font-semibold rounded-[var(--radius-xl)] transition-all ${
                  watch.stock && watch.stock > 0
                    ? 'border-2 border-primary text-primary hover:bg-accent-sand focus:ring-4 focus:ring-gold/30'
                    : 'border-2 border-border text-muted cursor-not-allowed'
                }`}
                disabled={!watch.stock || watch.stock <= 0}
                aria-label={watch.stock && watch.stock > 0 ? `Adicionar ${watch.name} ao carrinho` : `${watch.name} fora de estoque`}
              >
                {addedFeedback ? 'Adicionado!' : watch.stock && watch.stock > 0 ? 'Adicionar ao Carrinho' : 'Indisponível'}
              </button>

              {/* Trust badges */}
              <div className="grid grid-cols-3 gap-4 text-center">
                <div className="p-3 bg-accent-sand rounded-[var(--radius-lg)]">
                  <svg className="w-6 h-6 mx-auto text-muted mb-1" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                  </svg>
                  <p className="text-xs text-muted">Envio Segurado</p>
                </div>
                <div className="p-3 bg-accent-sand rounded-[var(--radius-lg)]">
                  <svg className="w-6 h-6 mx-auto text-muted mb-1" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                  </svg>
                  <p className="text-xs text-muted">Garantia 1 Ano</p>
                </div>
                <div className="p-3 bg-accent-sand rounded-[var(--radius-lg)]">
                  <svg className="w-6 h-6 mx-auto text-muted mb-1" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <p className="text-xs text-muted">Suporte 9h-18h</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Ficha Técnica — abaixo dos botões */}
      {effectiveSpecItems.length ? (
        <section className="mt-16 px-6" aria-labelledby="ficha-tecnica-title">
          <div className="max-w-7xl mx-auto">
            <h2 id="ficha-tecnica-title" className="text-2xl font-bold text-fg uppercase tracking-wider mb-8 text-center">
              Ficha Técnica
            </h2>
            <div className="hidden lg:grid lg:grid-cols-2 gap-12">
              {/* Coluna esquerda: GERAL, CAIXA, PROCEDENCIA */}
              <div className="space-y-8">
                {renderSpecColumn(effectiveSpecItems, ['GERAL', 'CAIXA', 'PROCEDENCIA'])}
              </div>
              {/* Coluna direita: MOVIMENTO, MOSTRADOR_E_PULSEIRA */}
              <div className="space-y-8">
                {renderSpecColumn(effectiveSpecItems, ['MOVIMENTO', 'MOSTRADOR_E_PULSEIRA'])}
              </div>
            </div>

            {/* Mobile: accordion por bloco */}
            <div className="lg:hidden mt-8 space-y-4">
              {['GERAL', 'CAIXA', 'PROCEDENCIA', 'MOVIMENTO', 'MOSTRADOR_E_PULSEIRA'].map((block) => {
                const items = effectiveSpecItems.filter(s => s.block === block);
                if (!items.length) return null;
                const label = BLOCK_LABELS[block] ?? block;
                return (
                  <details key={block} className="group border border-border rounded-[var(--radius-xl)] overflow-hidden bg-card">
                    <summary className="flex items-center justify-between p-4 bg-accent-sand cursor-pointer list-none select-none">
                      <span className="font-semibold text-fg uppercase tracking-wide">{label}</span>
                      <svg className="w-5 h-5 text-muted transition-transform group-open:rotate-180" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                      </svg>
                    </summary>
                    <div className="p-4 space-y-3">
                      <dl className="space-y-2 divide-y divide-border">
                        {items.map((item, idx) => (
                          <div key={idx} className="flex flex-col sm:flex-row gap-2">
                            <dt className="text-sm font-medium text-muted shrink-0 sm:w-48">{item.label}</dt>
                            <dd className="text-sm text-fg break-words">{item.value}</dd>
                          </div>
                        ))}
                      </dl>
                    </div>
                  </details>
                );
              })}
            </div>
          </div>
        </section>
      ) : null}
    </section>
  );
}

export default WatchDetails;