/**
 * WatchCard Component - WatchModsBR
 * Card individual de relógio para exibição em grid
 * Recebe prop `watch` com: id, name, caseSize, price, imageUrl, stock (inteiro), featured
 */
import { useState } from "react";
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
  const [fotoFalhou, setFotoFalhou] = useState(false);
  const [segundaFalhou, setSegundaFalhou] = useState(false);
  const foto = watch.imageUrl ?? watch.images?.[0] ?? null;
  // Segunda foto no hover: a primeira precisa sumir, senão imagens com fundo
  // transparente deixam as duas visíveis ao mesmo tempo.
  const temSegundaFoto = Boolean(watch.images?.[1]) && !segundaFalhou;
  const grayscale = inStock ? '' : ' grayscale';

  return (
    <Link to={`/relogio/${watch.id}`} className="block h-full cursor-pointer">
      <article className="group flex h-full flex-col bg-card rounded-[var(--radius-2xl)] border border-border overflow-hidden transition-all duration-300 hover:shadow-lg">
      {/* Imagem do relógio - aspect-square object-cover */}
      <div className="aspect-square relative bg-bg overflow-hidden">
        {foto && !fotoFalhou ? (
          <img
            src={foto}
            alt={watch.name}
            onError={() => setFotoFalhou(true)}
            className={`w-full h-full object-cover transition-all duration-500 group-hover:scale-105${grayscale} ${temSegundaFoto ? 'group-hover:opacity-0' : ''}`}
            loading="lazy"
          />
        ) : (
          <div role="img" aria-label={`${watch.name}: foto indisponível`} className="flex h-full w-full items-center justify-center text-muted">
            <svg className="h-12 w-12" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
        )}
        {temSegundaFoto && (
          <img
            src={watch.images[1]}
            alt=""
            aria-hidden="true"
            className={`absolute inset-0 h-full w-full object-cover bg-bg opacity-0 transition-opacity duration-300 group-hover:opacity-100${grayscale}`}
            loading="lazy"
            onError={() => setSegundaFalhou(true)}
          />
        )}
        {/* Badge fora de estoque */}
        {!inStock && (
          <div className="absolute inset-0 bg-black/25 flex items-center justify-center">
            <span className="px-3 py-1 bg-card text-muted text-sm font-semibold rounded-[var(--radius-lg)]">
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
      <div className="flex flex-1 flex-col p-4 lg:p-2 xl:p-4 space-y-2">
        {/* Marca: linha reservada mesmo quando vazia para manter a altura do card */}
        <p className="min-h-4 truncate text-xs font-bold uppercase tracking-wider text-muted">{watch.brand?.name ?? ''}</p>
        {/* Nome */}
        <h3 className="text-base font-semibold text-fg group-hover:text-primary transition-colors line-clamp-1">
          {watch.model || watch.name}
        </h3>
        {/* Linha única de metadados: referência e tamanho. Sem referência, o
            tamanho ocupa a linha inteira, sem espaço vazio nem duplicação. */}
        <p className="min-h-4 truncate text-xs text-muted">
          {watch.reference && <span className="font-mono">Ref. {watch.reference}</span>}
          {watch.reference && watch.caseSize && <span className="mx-1.5" aria-hidden="true">·</span>}
          {watch.caseSize && <span className="text-muted/70">{watch.caseSize}</span>}
        </p>

        {/* Preço formatado BRL + botão Ver Detalhes, sempre no rodapé do card */}
        <div className="mt-auto pt-2 border-t border-border flex flex-col items-start gap-0.5 lg:flex-row lg:items-center lg:justify-between lg:gap-0">
          <span className="text-base xl:text-lg lg:whitespace-nowrap font-bold text-fg">
            {formatPrice(watch.price)}
          </span>
          <span className="px-2 lg:px-0 lg:whitespace-nowrap py-1.5 text-sm font-medium text-primary hover:text-primary transition-colors">
            Ver Detalhes
          </span>
        </div>
      </div>
    </article>
    </Link>
  );
}

export default WatchCard;