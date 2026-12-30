import { Link, useNavigate } from 'react-router-dom';
import { formatPrice } from '../data/watches';
import { Button, EmptyCartIcon } from '../components/ui';
import { triggerPressGlow } from '../lib/pressGlow';

/**
 * Cart - Página do carrinho de compras
 * @param {Object} props - Props do componente
 * @param {Array} props.cart - Array de itens no carrinho
 * @param {Function} props.onUpdateQuantity - Função para atualizar quantidade (id, amount)
 * @param {Function} props.onRemoveItem - Função para remover item (id)
 * @returns {JSX.Element} Página do carrinho
 */
function Cart({ cart, onUpdateQuantity, onRemoveItem }) {
  const navigate = useNavigate();
  // Item no limite do estoque conhecido (backend é a autoridade final)
  const atStockLimit = (item) => item.stock != null && item.quantity >= item.stock;
  const hasUnavailable = cart.some((item) => item.unavailable);

  // Preço do item (o backend recalcula com parcelamento no checkout)
  const getItemPrice = (item) => item.price;

  // Calcula subtotal (preço base, sem juros - juros aplicados no backend)
  const subtotal = cart.reduce((sum, item) => sum + getItemPrice(item) * item.quantity, 0);

  // Handler para finalizar pedido - navega para checkout
  const handleCheckout = () => {
    navigate('/checkout');
  };

  // Handler para atualizar quantidade com verificação de estoque
  const handleUpdateQuantity = (item, amount) => {
    if (atStockLimit(item) && amount > 0) return;
    onUpdateQuantity(item.id, amount);
  };

  // Carrinho vazio
  if (cart.length === 0) {
    return (
      <section className="min-h-screen bg-bg py-12 px-4 sm:py-16 sm:px-6 flex items-center justify-center">
        <div className="text-center max-w-md">
          <EmptyCartIcon />
          <h1 className="text-3xl font-bold text-fg mb-4">
            Seu carrinho está vazio
          </h1>
          <p className="text-muted mb-8">
            Adicione relógios incríveis ao seu carrinho para começar.
          </p>
          <Link
            to="/"
            className="inline-flex items-center gap-2 px-6 py-3 bg-primary text-primary-foreground font-medium rounded-[var(--radius-lg)] hover:bg-primary-hover transition-colors cursor-pointer hover:scale-[1.02] hover:shadow-md transition-transform duration-[var(--transition-fast)] ease-[var(--easing-out)]"
          >
            ← Voltar para a vitrine
          </Link>
        </div>
      </section>
    );
  }

  // Carrinho com itens
  return (
    <section className="min-h-screen bg-bg py-12 px-4 sm:py-16 sm:px-6">
      <div className="max-w-7xl mx-auto">
        {/* Breadcrumb / Voltar */}
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-sm text-muted hover:text-primary transition-colors mb-8 cursor-pointer"
        >
          ← Voltar para a vitrine
        </Link>

        {/* Título */}
        <h1 className="text-3xl font-bold text-fg mb-8">
          Carrinho de Compras
        </h1>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Lista de itens - 2/3 da largura */}
          <div className="min-w-0 lg:col-span-2 space-y-4">
            {cart.map((item) => (
              <article
                key={item.id}
                className="min-w-0 flex flex-wrap gap-3 sm:flex-nowrap sm:gap-4 bg-card rounded-[var(--radius-2xl)] border border-border p-3 sm:p-4"
              >
                {/* Imagem pequena: encolhe no mobile para liberar espaço para o nome */}
                <div className="w-20 h-20 sm:w-24 sm:h-24 flex-shrink-0 bg-accent-sand rounded-[var(--radius-xl)] overflow-hidden">
                  {item.imageUrl ? (
                    <img
                      src={item.imageUrl}
                      alt={item.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span role="img" aria-label={`${item.name}: foto indisponível`} className="flex h-full w-full items-center justify-center text-xs text-muted">
                      Sem foto
                    </span>
                  )}
                </div>

                {/* Info do item */}
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-fg truncate">
                    {item.name}
                  </h3>
                  <p className="text-sm text-muted mt-1">
                    {item.caseSize || 'Tamanho não informado'}
                  </p>
                  <p className="text-lg font-bold text-fg mt-2">
                    {formatPrice(getItemPrice(item))}
                    {item.installments && (
                      <span className="ml-2 text-sm font-normal text-primary">
                        ({item.installments}x)
                      </span>
                    )}
                  </p>

                  {/* Controles de quantidade: quebram linha em telas estreitas sem estourar o card */}
                  <div className="flex flex-wrap items-center gap-2 sm:gap-3 mt-3">
                    <button
                      onClick={() => handleUpdateQuantity(item, -1)}
                      disabled={item.quantity <= 1}
                      className="w-9 h-9 sm:w-10 sm:h-10 rounded-[var(--radius-lg)] border border-border text-fg hover:bg-accent-sand disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center"
                      aria-label={`Diminuir quantidade de ${item.name}`}
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 12H4" />
                      </svg>
                    </button>

                    <span className="w-8 sm:w-12 text-center text-lg font-medium text-fg">
                      {item.quantity}
                    </span>

                    <button
                      onClick={() => handleUpdateQuantity(item, 1)}
                      disabled={atStockLimit(item)}
                      className="w-9 h-9 sm:w-10 sm:h-10 rounded-[var(--radius-lg)] border border-border text-fg hover:bg-accent-sand disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center"
                      aria-label={`Aumentar quantidade de ${item.name}`}
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                      </svg>
                    </button>

                    <button
                      onClick={() => onRemoveItem(item.id)}
                      className="ml-auto w-9 h-9 sm:w-10 sm:h-10 rounded-[var(--radius-lg)] border border-destructive/40 text-destructive hover:bg-destructive/10 transition-colors flex items-center justify-center"
                      aria-label={`Remover ${item.name} do carrinho`}
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                    </button>
                  </div>

                  {/* Parcelamento será selecionado no checkout (aplicado ao total do pedido) */}
                  <p className="mt-3 text-xs text-muted">
                    Parcelamento será escolhido no checkout (aplicado ao total)
                  </p>
                  {/* Avisos persistentes de catálogo e estoque */}
                  {item.unavailable && (
                    <p className="mt-2 text-sm text-destructive bg-destructive/10 p-2 rounded-[var(--radius-lg)]" role="alert">
                      Indisponível no momento — remova este item para finalizar.
                    </p>
                  )}
                  {item.priceChangedFrom && (
                    <p className="mt-2 text-sm text-yellow-700 dark:text-yellow-300 bg-yellow-50 dark:bg-yellow-900/20 p-2 rounded-[var(--radius-lg)]">
                      Preço atualizado: era {formatPrice(item.priceChangedFrom)}, agora {formatPrice(getItemPrice(item))}.
                    </p>
                  )}
                  {atStockLimit(item) && (
                    <p className="mt-2 text-sm text-yellow-700 dark:text-yellow-300 bg-yellow-50 dark:bg-yellow-900/20 p-2 rounded-[var(--radius-lg)]">
                      Apenas {item.stock} unidade{item.stock !== 1 ? 's' : ''} em estoque — limite atingido.
                    </p>
                  )}
                </div>

                {/* Preço total do item: ocupa a linha inteira no mobile, coluna fixa a partir de sm */}
                <div className="flex w-full justify-end border-t border-border pt-3 sm:w-auto sm:items-center sm:border-0 sm:pt-0">
                  <p className="text-lg sm:text-xl font-bold text-fg sm:w-32 sm:text-right">
                    {formatPrice(getItemPrice(item) * item.quantity)}
                  </p>
                </div>
              </article>
            ))}
          </div>

          {/* Resumo do pedido - 1/3 da largura */}
          <div className="min-w-0 lg:col-span-1">
            <aside className="bg-card rounded-[var(--radius-2xl)] border border-border p-6 sticky top-24">
              <h2 className="text-xl font-bold text-fg mb-6">
                Resumo do Pedido
              </h2>

              <div className="space-y-4">
                <div className="flex justify-between text-fg">
                  <span>Subtotal ({cart.reduce((sum, item) => sum + item.quantity, 0)} itens)</span>
                  <span className="font-medium">{formatPrice(subtotal)}</span>
                </div>

                <div className="flex justify-between text-fg">
                  <span>Frete</span>
                  <span className="font-medium text-green-600 dark:text-green-400">Grátis</span>
                </div>

                <div className="border-t border-border pt-4">
                  <div className="flex justify-between text-lg font-bold text-fg">
                    <span>Total</span>
                    <span>{formatPrice(subtotal)}</span>
                  </div>
                </div>
              </div>

              <Button size="lg" className="w-full mt-6 hover:text-gold-bright dark:hover:text-gold-on-light" onClick={(event) => { triggerPressGlow(event.currentTarget); handleCheckout(); }} disabled={cart.length === 0 || hasUnavailable}>Finalizar Pedido</Button>

              {hasUnavailable && (
                <p className="text-center text-xs text-destructive mt-4" role="alert">
                  Remova os itens indisponíveis para continuar.
                </p>
              )}

              <p className="text-center text-xs text-muted mt-4">
                Pagamento seguro via Pix ou Cartão de Crédito
              </p>
            </aside>
          </div>
        </div>
      </div>
    </section>
  );
}

export default Cart;