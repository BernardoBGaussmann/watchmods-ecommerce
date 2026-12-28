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
function WatchCard({ watch, className = '' }) {
  // Verifica estoque: stock > 0 significa disponível
  const inStock = watch.stock && watch.stock > 0;
  const [fotoFalhou, setFotoFalhou] = useState(false);
  const [segundaFalhou, setSegundaFalhou] = useState(false);
  const [segundaCarregou, setSegundaCarregou] = useState(false);
  const foto = watch.imageUrl ?? watch.images?.[0] ?? null;
  // Segunda foto no hover: só troca quando a segunda URL é válida e já carregou.
  const segundaFoto = typeof watch.images?.[1] === 'string' ? watch.images[1].trim() : '';
  const segundaValida = /^https?:\/\//i.test(segundaFoto);
  const temSegundaFoto = segundaValida && !segundaFalhou && segundaCarregou;
  const grayscale = inStock ? '' : ' grayscale';

  return (
    <Link to={`/relogio/${watch.id}`} className={`block h-full cursor-pointer ${className}`}>
      {/* Silhueta light: fio fino neutro (black/6%) + sombra difusa e discreta + hover sutil neutro.
          Overrides dark: neutralizam borda/sombra e restauram translate/duração atuais,
          mantendo o modo escuro 100% idêntico ao anterior. */}
      <article className="group flex h-full flex-col overflow-hidden rounded-[var(--radius-2xl)] border border-black/[0.06] bg-accent-sand/30 shadow-[0_4px_20px_rgba(0,0,0,0.035)] transition-all duration-300 hover:-translate-y-0.5 hover:border-black/15 hover:bg-accent-sand/60 hover:shadow-[0_10px_28px_rgba(0,0,0,0.07)] dark:border-transparent dark:bg-dark-card dark:shadow-none dark:duration-200 dark:hover:-translate-y-1 dark:hover:border-transparent dark:hover:bg-[#252523] dark:hover:shadow-[var(--shadow-card-hover)]">
      {/* Imagem do relógio - aspect-square object-cover */}
      {/* Foto em fundo branco no light (dark:bg-bg = valor já renderizado hoje no dark) */}
      <div className="aspect-square relative bg-white dark:bg-bg overflow-hidden">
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
        {segundaValida && !segundaFalhou && (
          <img
            src={segundaFoto}
            alt=""
            aria-hidden="true"
            className={`absolute inset-0 h-full w-full object-cover bg-white opacity-0 transition-opacity duration-300 ${temSegundaFoto ? 'group-hover:opacity-100' : ''}${grayscale}`}
            onLoad={() => setSegundaCarregou(true)}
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

      {/* Informações do relógio — light: divisória finíssima neutra + fundo cinza-pedra off-white
          (#F2F2F0, sem subtom amarelado) separando da foto branca e do fundo da página.
          dark: divisória removida e fundo transparente (herda dark-card do article, como hoje). */}
      <div className="flex flex-1 flex-col border-t border-black/[0.05] bg-[#F2F2F0] p-4 lg:p-2 xl:p-4 space-y-2 dark:border-t-0 dark:bg-transparent">
        {/* Marca: linha reservada mesmo quando vazia para manter a altura do card.
            Light: cinza neutro legível (sem puxar para marrom); dark: text-muted original. */}
        <p className="min-h-4 truncate text-xs font-bold uppercase tracking-wider text-neutral-500 dark:text-muted">{watch.brand?.name ?? ''}</p>
        {/* Nome */}
        <h3 className="text-base font-semibold text-fg transition-colors group-hover:text-gold-on-light dark:group-hover:text-gold line-clamp-1">
          {watch.model || watch.name}
        </h3>
        {/* Linha única de metadados: referência e tamanho. Sem referência, o
            tamanho ocupa a linha inteira, sem espaço vazio nem duplicação. */}
        <p className="min-h-4 truncate text-xs text-neutral-500 dark:text-muted">
          {watch.reference && <span className="font-mono">Ref. {watch.reference}</span>}
          {watch.reference && watch.caseSize && <span className="mx-1.5" aria-hidden="true">·</span>}
          {watch.caseSize && <span className="text-neutral-400 dark:text-muted/70">{watch.caseSize}</span>}
        </p>

        {/* Preço formatado BRL + botão Ver Detalhes, sempre no rodapé do card */}
        <div className="mt-auto flex flex-col items-start gap-0.5 pt-2 lg:flex-row lg:items-center lg:justify-between lg:gap-0">
          <span className="text-base font-bold text-fg lg:whitespace-nowrap xl:text-lg">
            {formatPrice(watch.price)}
          </span>
          {/* Ver Detalhes: hover ganha toque bronze no light; dark mantém text-primary */}
          <span className="px-2 py-1.5 text-sm font-medium text-primary transition-colors hover:text-[#8C6D46] dark:hover:text-primary lg:whitespace-nowrap lg:px-0">
            Ver Detalhes
          </span>
        </div>
      </div>
    </article>
    </Link>
  );
}

export default WatchCard;