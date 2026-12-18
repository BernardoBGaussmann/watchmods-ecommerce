import { useParams, Link, useNavigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { getWatchById, formatPrice, calculateInstallments } from '../data/watches';
import BrandLogo from '../components/BrandLogo';
import WatchGallery from '../components/WatchGallery';

// Mesmo número público usado em Contact.jsx; sem ele os canais de WhatsApp não aparecem
const WHATSAPP = (import.meta.env.VITE_WHATSAPP || '').replace(/\D/g, '');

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
  // Painel somente leitura com todas as opções de parcelamento
  const [parcelasAbertas, setParcelasAbertas] = useState(false);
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

  // Calcula opções de parcelamento (mesma tabela do checkout)
  const installmentOptions = calculateInstallments(watch.price);
  const opcao12 = installmentOptions.find((opt) => opt.installments === 12);

  // Tamanho com unidade: cadastros como "39" viram "39 mm"; valores com unidade ficam intactos
  const caseSizeLabel = watch.caseSize
    ? (/[a-zA-Z]/.test(watch.caseSize) ? watch.caseSize : `${watch.caseSize} mm`)
    : null;

  // Mensagem pré-preenchida do WhatsApp com marca, modelo e referência (quando existir)
  const whatsappMessage = [
    'Olá! Tenho interesse no relógio',
    watch.brand?.name,
    watch.model || watch.name,
    watch.reference ? `(Ref. ${watch.reference})` : null
  ].filter(Boolean).join(' ');
  const whatsappUrl = WHATSAPP
    ? `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(whatsappMessage)}`
    : '';

  // Estoque conhecido: considera o que já está no carrinho (backend é a autoridade final)
  const inCart = cart.find((item) => item.id === watch.id)?.quantity || 0;
  const atLimit = watch.stock != null && inCart >= watch.stock;

  // "Comprar": mantém o comportamento do antigo "Comprar Agora" (valida estoque/limite e vai ao carrinho)
  const handleBuy = () => {
    if (!watch.stock || watch.stock <= 0) return;
    if (atLimit) {
      setStockWarning(`Você já tem ${inCart} unidade(s) deste relógio no carrinho — limite de estoque.`);
      return;
    }
    onAddToCart(watch);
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
            {/* Marca + Nome + Referência/Tamanho */}
            <div>
              <BrandLogo brand={watch.brand} />
              <h1 className="mt-3 text-3xl sm:text-4xl font-bold text-fg">
                {watch.model || watch.name}
              </h1>
              {(watch.reference || watch.caseSize) && (
                <p className="mt-1 text-sm text-muted">
                  {[
                    watch.reference ? `Ref. ${watch.reference}` : null,
                    caseSizeLabel
                  ].filter(Boolean).join(' · ')}
                </p>
              )}
            </div>

            {/* Frete grátis com seguro */}
            <div className="inline-flex items-center gap-2 px-3 py-2 rounded-[var(--radius-lg)] bg-accent-sage/10 text-accent-sage">
              <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
              </svg>
              <span className="text-sm font-semibold uppercase tracking-wide">Frete grátis</span>
              <span className="text-sm">com seguro</span>
            </div>

            {/* Preço + parcelas */}
            <div>
              <p className="text-3xl sm:text-4xl font-bold text-fg">
                {formatPrice(watch.price)}{' '}
                <span className="text-lg font-normal text-muted">no Pix</span>
              </p>
              {opcao12 && (
                <p className="mt-1 text-sm text-muted">
                  ou 12x de {formatPrice(opcao12.installmentAmount)} no cartão
                </p>
              )}

              {/* Parcelas: painel somente leitura (a escolha acontece no checkout) */}
              <div className="mt-1">
                <button
                  type="button"
                  onClick={() => setParcelasAbertas((abertas) => !abertas)}
                  aria-expanded={parcelasAbertas}
                  aria-controls={parcelasAbertas ? 'installments-panel' : undefined}
                  className="inline-flex items-center gap-1 text-sm font-medium text-fg underline underline-offset-4 decoration-border hover:decoration-gold hover:text-gold transition-colors cursor-pointer"
                >
                  Ver todas as parcelas
                  <svg
                    className={`w-4 h-4 transition-transform ${parcelasAbertas ? 'rotate-180' : ''}`}
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </button>
                {parcelasAbertas && (
                  <div
                    id="installments-panel"
                    className="mt-3 grid grid-cols-3 gap-x-3 gap-y-2 p-4 bg-accent-sand rounded-[var(--radius-lg)]"
                  >
                    {installmentOptions.map((opt) => (
                      <div key={opt.installments} className="text-xs sm:text-sm">
                        <span className="font-semibold text-fg">
                          {opt.installments === 1 ? '1x no cartão' : `${opt.installments}x`}
                        </span>{' '}
                        <span className="text-muted">{formatPrice(opt.installmentAmount)}</span>
                        {opt.valorUltimaParcela !== opt.installmentAmount && (
                          <span className="block text-[11px] text-muted">
                            última de {formatPrice(opt.valorUltimaParcela)}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Ações */}
            <div className="space-y-3">
              <button
                onClick={handleBuy}
                className={`w-full py-4 px-6 text-lg font-semibold rounded-[var(--radius-xl)] transition-all ${
                  watch.stock && watch.stock > 0
                    ? 'button-shine bg-primary text-primary-foreground hover:text-gold-on-dark dark:hover:text-gold-on-light focus:ring-4 focus:ring-gold/30'
                    : 'bg-accent-sand text-muted cursor-not-allowed'
                }`}
                disabled={!watch.stock || watch.stock <= 0}
                aria-label={watch.stock && watch.stock > 0 ? `Comprar ${watch.name}` : `${watch.name} fora de estoque`}
              >
                {watch.stock && watch.stock > 0 ? 'COMPRAR' : 'INDISPONÍVEL'}
              </button>

              {whatsappUrl && (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group w-full py-4 px-6 text-lg font-semibold rounded-[var(--radius-xl)] border-2 border-primary text-primary hover:border-[#1E7E34] hover:text-[#1E7E34] dark:hover:border-[#25D366] dark:hover:text-[#25D366] focus:ring-4 focus:ring-gold/30 transition-all inline-flex items-center justify-center gap-2"
                >
                  <svg className="w-5 h-5 transition-colors group-hover:text-[#1E7E34] dark:group-hover:text-[#25D366]" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
                  </svg>
                  COMPRAR COM BERNARDO
                </a>
              )}
            </div>

            {whatsappUrl && (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="block text-sm text-muted text-center underline underline-offset-4 hover:text-fg transition-colors"
              >
                Tirar uma dúvida pelo WhatsApp
              </a>
            )}

            {/* Aviso de estoque */}
            {stockWarning && (
              <div className="p-3 bg-accent-sand border border-gold rounded-[var(--radius-lg)] text-fg text-sm">
                {stockWarning}
              </div>
            )}

            {/* Vantagens */}
            <ul className="space-y-2 border-t border-border pt-6">
              {[
                'Frete grátis, com seguro do valor do relógio',
                'Original, novo e completo',
                'Pix ou cartão em até 12x'
              ].map((vantagem) => (
                <li key={vantagem} className="flex items-start gap-2 text-sm text-fg">
                  <span className="text-accent-sage font-bold" aria-hidden="true">✓</span>
                  {vantagem}
                </li>
              ))}
            </ul>

            {/* Detalhes */}
            <div className="border-t border-border pt-6 divide-y divide-border">
              {watch.description?.trim() ? (
                <div className="py-4 first:pt-0 last:pb-0">
                  <p className="text-sm text-muted">Descrição</p>
                  <p className="mt-1 text-base leading-relaxed text-fg">{watch.description}</p>
                </div>
              ) : null}

              {/* Tamanho da caixa */}
              <div className="flex items-center gap-3 py-4 first:pt-0 last:pb-0">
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
                <div className="flex items-center gap-3 py-4 first:pt-0 last:pb-0">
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

              {/* Disponibilidade */}
              <div className="flex items-center gap-3 py-4 first:pt-0 last:pb-0">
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