import { useState } from 'react';
import { Link } from 'react-router-dom';
import { deveMostrarPlaceholder, empilharFotos } from '../../utils/fotos.js';

const SIZES = {
  sm: 'h-9 w-9',
  md: 'h-11 w-11',
};

/** Ícone neutro de relógio usado quando não há foto ou ela falha ao carregar. */
function PlaceholderIcon() {
  return (
    <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  );
}

/** Miniatura de foto com tamanho fixo (sem CLS), alt acessível e placeholder em falha. */
export default function Thumb({ src, alt, to, onClick, size = 'md', className = '' }) {
  // Guarda qual URL falhou: uma nova URL tenta carregar de novo sem efeito extra
  const [falhouSrc, setFalhouSrc] = useState(null);
  const falhou = falhouSrc === src;

  const base = `inline-flex shrink-0 items-center justify-center overflow-hidden rounded-[var(--radius-lg)] bg-accent-sand ${SIZES[size] ?? SIZES.md} ${className}`;
  const conteudo = deveMostrarPlaceholder(src, falhou) ? (
    <span role="img" aria-label={`${alt}: sem foto`} className={`${base} text-muted`}>
      <PlaceholderIcon />
    </span>
  ) : (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => setFalhouSrc(src)}
      className={`${base} object-cover`}
    />
  );

  if (to) {
    return (
      <Link to={to} aria-label={alt} className="inline-flex rounded-[var(--radius-lg)] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary">
        {conteudo}
      </Link>
    );
  }
  if (onClick) {
    return (
      <button type="button" onClick={onClick} aria-label={alt} className="inline-flex cursor-pointer rounded-[var(--radius-lg)] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary">
        {conteudo}
      </button>
    );
  }
  return conteudo;
}

/** Pilha de até `max` miniaturas (+N) para pedidos e eventos de auditoria. */
export function ThumbStack({ images = [], imageUrl = null, alt, to, onClick, max = 2, size = 'md' }) {
  const { visiveis, restantes } = empilharFotos([imageUrl, ...(images ?? [])], max);
  const conteudo = (
    <span className="inline-flex items-center">
      {(visiveis.length ? visiveis : [null]).map((src, index) => (
        <span key={src ?? 'sem-foto'} className={index ? '-ml-2 rounded-[var(--radius-lg)] ring-2 ring-card' : ''}>
          <Thumb src={src} alt={index ? `${alt} (foto ${index + 1})` : alt} size={size} />
        </span>
      ))}
      {restantes > 0 && (
        <span aria-hidden="true" className={`-ml-2 inline-flex items-center justify-center rounded-[var(--radius-lg)] bg-fg px-1.5 text-xs font-semibold text-bg ring-2 ring-card ${size === 'sm' ? 'h-9 min-w-9' : 'h-11 min-w-11'}`}>
          +{restantes}
        </span>
      )}
    </span>
  );

  if (to) {
    return (
      <Link to={to} aria-label={alt} className="inline-flex rounded-[var(--radius-lg)] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary">
        {conteudo}
      </Link>
    );
  }
  if (onClick) {
    return (
      <button type="button" onClick={onClick} aria-label={alt} className="inline-flex cursor-pointer rounded-[var(--radius-lg)] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary">
        {conteudo}
      </button>
    );
  }
  return conteudo;
}
