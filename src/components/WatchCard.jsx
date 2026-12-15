/**
 * WatchCard Component - WatchModsBR
 * Card individual de relógio para exibição em grid
 * Recebe prop `watch` com: id, name, caseSize, price, imageUrl, stock (inteiro), featured
 */
import { formatPrice } from "../data/watches";
import { Link } from 'react-router-dom';

/**
 * WatchCard - Card de relógio
 * @param {Object} props - Props do componente
 * @param {Object} props.watch - Objeto do relógio
 * @returns {JSX.Element} Card do relógio
 */
function WatchCard({ watch }) {
  // Verifica estoque: stock > 0 significa disponível
  const inStock = watch.stock && watch.stock > 0;

  return (
    <Link to={`/relogio/${watch.id}`} className="block cursor-pointer">
      <article className="group bg-card rounded-[var(--radius-2xl)] border border-border overflow-hidden transition-all duration-300 hover:shadow-lg">
      {/* Imagem do relógio - aspect-square object-cover */}
      <div className="aspect-square relative bg-bg overflow-hidden">
        <img
          src={watch.imageUrl}
          alt={watch.name}
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
          loading="lazy"
        />
        {watch.images?.[1] && (
          <img
            src={watch.images[1]}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 h-full w-full object-cover opacity-0 transition-opacity duration-300 group-hover:opacity-100"
            loading="lazy"
          />
        )}
        {/* Badge fora de estoque */}
        {!inStock && (
          <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
            <span className="px-3 py-1 bg-destructive text-destructive-foreground text-sm font-semibold rounded-[var(--radius-lg)]">
              Fora de estoque
            </span>
          </div>
        )}
        {/* Badge destaque */}
        {watch.featured && (
          <div className="absolute top-2 left-2">
            <span className="px-2 py-1 bg-primary text-primary-foreground text-xs font-bold rounded-[var(--radius-full)]">
              Destaque
            </span>
          </div>
        )}
      </div>

      {/* Informações do relógio */}
      <div className="p-4 space-y-2">
        {/* Marca */}
        {watch.brand?.name && (
          <p className="text-xs font-bold uppercase tracking-wider text-muted">{watch.brand.name}</p>
        )}
        {/* Nome */}
        <h3 className="text-base font-semibold text-fg group-hover:text-primary transition-colors line-clamp-1">
          {watch.model || watch.name}
        </h3>
        {/* Referência */}
        {watch.reference && (
          <p className="text-xs font-mono text-muted">Ref. {watch.reference}</p>
        )}

        {/* Tamanho da caixa */}
        <div className="flex items-center gap-1.5 text-sm text-muted">
          <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <span>{watch.caseSize}</span>
        </div>

        {/* Preço formatado BRL + botão Ver Detalhes */}
        <div className="pt-2 border-t border-border flex items-center justify-between">
          <span className="text-lg font-bold text-fg">
            {formatPrice(watch.price)}
          </span>
          <span className="px-3 py-1.5 text-sm font-medium text-primary hover:text-primary transition-colors">
            Ver Detalhes
          </span>
        </div>
      </div>
    </article>
    </Link>
  );
}

export default WatchCard;