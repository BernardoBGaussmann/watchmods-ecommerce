import { useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';

/**
 * HeaderSearch - busca do cabeçalho, compartilhada pelo campo do desktop e pelo
 * campo expandido no celular. A fonte da verdade é o `q` da URL quando estamos
 * no catálogo; fora dele o termo fica só no rascunho local até o envio.
 */
export default function HeaderSearch({ variant = 'desktop', onClose = null }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [searchParams] = useSearchParams();
  const onCatalog = pathname === '/relogios';
  // No catálogo o campo espelha a URL; em outras páginas começa vazio.
  const urlTerm = onCatalog ? (searchParams.get('q') ?? '') : '';
  const [term, setTerm] = useState(urlTerm);
  const [lastUrlTerm, setLastUrlTerm] = useState(urlTerm);

  // Sincroniza com a URL durante o render (busca nos filtros, navegação, limpar).
  if (urlTerm !== lastUrlTerm) {
    setLastUrlTerm(urlTerm);
    setTerm(urlTerm);
  }

  const submit = (event) => {
    event.preventDefault();
    const next = new URLSearchParams(onCatalog ? searchParams : undefined);
    const value = term.trim();
    if (value) next.set('q', value);
    else next.delete('q');
    const search = next.toString();
    navigate({ pathname: '/relogios', search: search ? `?${search}` : '' }, { replace: onCatalog });
    onClose?.();
  };

  const clear = () => {
    setTerm('');
    if (onCatalog) {
      const next = new URLSearchParams(searchParams);
      next.delete('q');
      const search = next.toString();
      navigate({ pathname: '/relogios', search: search ? `?${search}` : '' }, { replace: true });
    }
    onClose?.();
  };

  const mobile = variant === 'mobile';
  const inputId = `busca-topo-${variant}`;
  const closeLabel = term ? 'Limpar busca e fechar' : 'Fechar busca';

  // Esc fecha a busca expandida (abaixo de xl) e devolve o foco à lupa.
  const handleKeyDown = (event) => {
    if (event.key === 'Escape' && mobile) {
      event.preventDefault();
      onClose?.();
    }
  };

  return (
    <form onSubmit={submit} role="search" className={mobile ? 'w-full max-w-[9rem] sm:max-w-[14rem] min-w-0' : ''}>
      <label htmlFor={inputId} className="sr-only">Buscar modelo</label>
      <div className="relative">
        <svg
          className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
          fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-4.35-4.35M17 11a6 6 0 11-12 0 6 6 0 0112 0z" />
        </svg>
        <input
          id={inputId}
          type="search"
          autoFocus={mobile}
          value={term}
          onChange={(event) => setTerm(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Buscar modelo"
          className={`${mobile ? 'w-full' : 'w-[200px] 2xl:w-[250px]'} rounded-full! border border-border bg-card py-2 pl-9 pr-7 text-sm text-fg placeholder:text-muted transition-colors focus:outline-none focus:border-transparent focus:ring-2 focus:ring-gold [&::-webkit-search-cancel-button]:hidden`}
        />
        {(term || mobile) && (
          <button
            type="button"
            onClick={clear}
            aria-label={mobile ? closeLabel : 'Limpar busca'}
            className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-muted transition-colors hover:text-fg cursor-pointer"
          >
            <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        )}
      </div>
    </form>
  );
}
