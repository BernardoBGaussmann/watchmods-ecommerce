/**
 * EmptyCartIcon — Ícone simples de carrinho vazio em contorno.
 * Substitui o emoji anterior por um SVG leve, seguindo o padrão de traço do site.
 */
export function EmptyCartIcon({ className = 'w-16 h-16 mx-auto mb-4 text-muted' }) {
  return (
    <svg
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path strokeLinecap="round" strokeLinejoin="round" d="M2 3h2.5l2.4 11h11.2l2.4-8H6" />
      <circle cx="9" cy="19" r="1.5" />
      <circle cx="17" cy="19" r="1.5" />
    </svg>
  );
}

export default EmptyCartIcon;
