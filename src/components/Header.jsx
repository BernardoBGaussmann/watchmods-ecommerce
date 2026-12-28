/**
 * Header Component - WatchModsBR
 * Cabeçalho horizontal: logo à esquerda, navegação e ações à direita
 */

import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import HeaderSearch from './HeaderSearch';

/**
 * Header - Cabeçalho fixo horizontal com toggle de tema
 * @param {Object} props - Props do componente
 * @param {number} props.cartCount - Quantidade total de itens no carrinho
 * @returns {JSX.Element} Header com logo e links à esquerda, busca e ações à direita
 */
function Header({ cartCount = 0 }) {
  const { user, signOut } = useAuth();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isMobileSearchOpen, setIsMobileSearchOpen] = useState(false);
  const [isAccountMenuOpen, setIsAccountMenuOpen] = useState(false);
  const [isMobileAccountOpen, setIsMobileAccountOpen] = useState(false);
  const searchButtonRef = useRef(null);
  const accountButtonRef = useRef(null);
  const skipFocusOpen = useRef(false);
  const wasSearchOpen = useRef(false);

  // Ao fechar a busca expandida, o foco volta para a lupa.
  useEffect(() => {
    if (wasSearchOpen.current && !isMobileSearchOpen) searchButtonRef.current?.focus();
    wasSearchOpen.current = isMobileSearchOpen;
  }, [isMobileSearchOpen]);
  const [isDarkMode, setIsDarkMode] = useState(() => {
    const savedTheme = localStorage.getItem('theme');
    return savedTheme ? savedTheme === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  // Mantém a classe do tema sincronizada com o estado
  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDarkMode);
  }, [isDarkMode]);

  // Alterna tema e salva no localStorage
  const toggleTheme = () => {
    const newDarkMode = !isDarkMode;
    setIsDarkMode(newDarkMode);
    localStorage.setItem('theme', newDarkMode ? 'dark' : 'light');
  };

  const toggleMobileMenu = () => setIsMobileMenuOpen(!isMobileMenuOpen);
  const closeMobileMenu = () => {
    setIsMobileMenuOpen(false);
    setIsMobileAccountOpen(false);
  };
  // Fecha o menu da conta e devolve o foco ao nome (tecla Escape).
  const closeAccountMenu = () => {
    setIsAccountMenuOpen(false);
    skipFocusOpen.current = true;
    accountButtonRef.current?.focus();
  };

  // Primeiro nome para o header; usuário do Google pode não ter nome salvo
  const nome = user?.user_metadata?.nome?.split(' ')[0] || user?.email?.split('@')[0];

  return (
    <header className="fixed top-0 left-0 right-0 z-50 bg-bg/95 backdrop-blur-sm border-b border-border">
      <nav className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8" aria-label="Navegação principal">
        {/* Container de 3 áreas reais no fluxo normal (sem position:absolute):
            esquerda = logo (shrink-0) · centro = navegação · direita = ações (shrink-0) */}
        <div className="flex items-center justify-between h-16 w-full gap-3 lg:gap-6">

          {/* Esquerda: apenas o logo — shrink-0 para nunca ser comprimido */}
          <div className="flex shrink-0 items-center">
            <Link
              to="/"
              className={`${isMobileSearchOpen ? 'text-lg sm:text-2xl' : 'text-2xl'} font-bold tracking-wider text-fg hover:text-gold-on-light dark:hover:text-gold transition-colors`}
              aria-label="WatchModsBR - Página inicial"
            >
              WATCHMODSBR
            </Link>
          </div>

          {/* Centro: navegação (a partir de md). Links whitespace-nowrap shrink-0:
              nunca quebram linha nem invadem as ações à direita */}
          <div className={`hidden min-w-0 items-center gap-3.5 lg:gap-5 text-[13px] lg:text-sm ${isMobileSearchOpen ? 'xl:flex' : 'md:flex'}`}>
            <Link to="/" className="whitespace-nowrap shrink-0 font-medium text-fg hover:text-gold-on-light dark:hover:text-gold transition-colors" onClick={closeMobileMenu}>Início</Link>
            <Link to="/relogios" className="whitespace-nowrap shrink-0 font-medium text-fg hover:text-gold-on-light dark:hover:text-gold transition-colors" onClick={closeMobileMenu}>Relógios</Link>
            <Link to="/marcas" className="whitespace-nowrap shrink-0 font-medium text-fg hover:text-gold-on-light dark:hover:text-gold transition-colors" onClick={closeMobileMenu}>Marcas</Link>
            <Link to="/sobre" className="whitespace-nowrap shrink-0 font-medium text-fg hover:text-gold-on-light dark:hover:text-gold transition-colors" onClick={closeMobileMenu}>Sobre</Link>
            <Link to="/contato" className="whitespace-nowrap shrink-0 font-medium text-fg hover:text-gold-on-light dark:hover:text-gold transition-colors" onClick={closeMobileMenu}>Contato</Link>
          </div>

          {/* Busca expandida (abaixo de xl): ocupa o espaço do centro quando aberta */}
          {isMobileSearchOpen && (
            <div id="busca-mobile" className="flex xl:hidden flex-1 min-w-0 items-center justify-end gap-2">
              <HeaderSearch variant="mobile" onClose={() => setIsMobileSearchOpen(false)} />
            </div>
          )}

          {/* Ações - Direita */}
          <div className="flex items-center gap-2 lg:gap-3 shrink-0 min-w-0">
            {/* Lupa: abre a busca expandida abaixo de xl (768–1279px usa lupa, não barra aberta) */}
            <button
              ref={searchButtonRef}
              type="button"
              onClick={() => { setIsMobileSearchOpen((open) => !open); closeMobileMenu(); }}
              className={`xl:hidden ${isMobileSearchOpen ? 'hidden' : 'inline-flex'} p-2 rounded-[var(--radius-lg)] text-fg hover:bg-accent-sand shrink-0 cursor-pointer hover:scale-[1.05] transition-transform duration-[var(--transition-fast)] ease-[var(--easing-out)]`}
              aria-label="Abrir busca"
              aria-expanded={isMobileSearchOpen}
              aria-controls="busca-mobile"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-4.35-4.35M17 11a6 6 0 11-12 0 6 6 0 0112 0z" />
              </svg>
            </button>

            {/* Busca compacta (desktop amplo, xl+) */}
            <div className="hidden xl:block">
              <HeaderSearch />
            </div>

            {/* Toggle Tema - Sol/Lua */}
            <button
              onClick={toggleTheme}
              className="hidden md:inline-flex p-2 rounded-[var(--radius-lg)] text-fg hover:bg-accent-sand transition-colors cursor-pointer hover:scale-[1.05] transition-transform duration-[var(--transition-fast)] ease-[var(--easing-out)]"
              aria-label={isDarkMode ? 'Alternar para modo claro' : 'Alternar para modo escuro'}
              title={isDarkMode ? 'Modo claro' : 'Modo escuro'}
            >
              {isDarkMode ? (
                // Ícone Sol (modo claro)
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
                </svg>
              ) : (
                // Ícone Lua (modo escuro)
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
                </svg>
              )}
            </button>
            
            {/* Conta: visitante entra; cliente vê o nome com menu (Minha conta / Sair) */}
            {user ? (
              <div
                className="hidden md:block relative"
                onMouseEnter={() => setIsAccountMenuOpen(true)}
                onMouseLeave={() => setIsAccountMenuOpen(false)}
                onFocus={() => {
                  if (skipFocusOpen.current) {
                    skipFocusOpen.current = false;
                    return;
                  }
                  setIsAccountMenuOpen(true);
                }}
                onBlur={(event) => {
                  if (!event.currentTarget.contains(event.relatedTarget)) setIsAccountMenuOpen(false);
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Escape') closeAccountMenu();
                }}
              >
                <button
                  ref={accountButtonRef}
                  type="button"
                  className="flex max-w-[140px] 2xl:max-w-[180px] items-center truncate text-sm font-medium text-fg hover:text-gold-on-light dark:hover:text-gold transition-colors cursor-pointer rounded-[var(--radius-lg)] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  title="Minha conta"
                  aria-haspopup="menu"
                  aria-expanded={isAccountMenuOpen}
                  aria-controls="account-menu"
                  onClick={() => setIsAccountMenuOpen((open) => !open)}
                >
                  {/* Ícone de conta: md–xl (o nome completo apertaria a linha; tooltip cobre o acesso) */}
                  <svg className="w-5 h-5 shrink-0 xl:hidden" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                  </svg>
                  {/* Nome: só a partir de xl, com truncate para e-mails longos */}
                  <span className="hidden min-w-0 truncate xl:inline">{nome}</span>
                </button>
                <div
                  id="account-menu"
                  role="menu"
                  aria-label="Conta"
                  className={`absolute right-0 top-full pt-2 transition-opacity duration-150 ${isAccountMenuOpen ? 'visible opacity-100' : 'invisible opacity-0'}`}
                >
                  <div className="min-w-44 rounded-[var(--radius-xl)] border border-border bg-card py-1 shadow-[var(--shadow-card-hover)]">
                    <Link
                      to="/minha-conta"
                      role="menuitem"
                      className="block px-3 py-2 text-sm font-medium text-fg hover:text-gold-on-light dark:hover:text-gold hover:bg-accent-sand focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                      onClick={() => setIsAccountMenuOpen(false)}
                    >
                      Minha conta
                    </Link>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => { setIsAccountMenuOpen(false); signOut(); }}
                      className="block w-full text-left px-3 py-2 text-sm font-medium text-fg hover:text-gold-on-light dark:hover:text-gold hover:bg-accent-sand cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    >
                      Sair
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <Link to="/entrar" className="hidden md:inline whitespace-nowrap shrink-0 text-sm font-medium text-fg hover:text-gold-on-light dark:hover:text-gold transition-colors">Entrar</Link>
            )}

            {/* Carrinho - SVG com tamanho fixo */}
            <Link to="/carrinho" className="hidden md:flex relative text-fg hover:text-gold-on-light dark:hover:text-gold transition-colors p-2 rounded-[var(--radius-lg)] hover:bg-accent-sand " aria-label={`Carrinho${cartCount > 0 ? ` (${cartCount})` : ''}`}>
              <svg className="w-6 h-6 shrink-0" width="24" height="24" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 11V7a2 2 0 00-2-2H5a2 2 0 00-2 2v7a2 2 0 002 2h2m4 0h10a2 2 0 002-2v-7a2 2 0 00-2-2H9a2 2 0 00-2 2v7a2 2 0 002 2h2m7-7a2 2 0 114 0 2 2 0 01-4 0z" />
              </svg>
              {cartCount > 0 && (
                <span className="absolute -top-1 -right-1 bg-primary text-primary-foreground text-xs font-bold w-5 h-5 rounded-[var(--radius-full)] flex items-center justify-center">
                  {cartCount > 9 ? '9+' : cartCount}
                </span>
              )}
            </Link>

            {/* Hamburger (mobile) */}
            <button className={`md:hidden ${isMobileSearchOpen ? 'hidden' : ''} p-2 rounded-[var(--radius-lg)] text-fg hover:bg-accent-sand shrink-0 cursor-pointer hover:scale-[1.05] transition-transform duration-[var(--transition-fast)] ease-[var(--easing-out)]`} onClick={toggleMobileMenu} aria-expanded={isMobileMenuOpen} aria-label={isMobileMenuOpen ? 'Fechar menu' : 'Abrir menu'}>
              {isMobileMenuOpen ? <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg> : <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" /></svg>}
            </button>
          </div>
        </div>

        {/* Mobile Menu */}
        <div id="mobile-menu" className={`md:hidden transition-all duration-300 overflow-hidden ${isMobileMenuOpen ? 'max-h-[85vh] opacity-100' : 'max-h-0 opacity-0'}`} role="navigation">
          <div className="py-4 space-y-2 border-t border-border">
            <Link to="/" className="block px-2 py-2 text-base font-medium text-fg hover:text-gold-on-light dark:hover:text-gold hover:bg-bg rounded-[var(--radius-lg)]" onClick={closeMobileMenu}>Início</Link>
            <Link to="/relogios" className="block px-2 py-2 text-base font-medium text-fg hover:text-gold-on-light dark:hover:text-gold hover:bg-bg rounded-[var(--radius-lg)]" onClick={closeMobileMenu}>Relógios</Link>
            <Link to="/marcas" className="block px-2 py-2 text-base font-medium text-fg hover:text-gold-on-light dark:hover:text-gold hover:bg-bg rounded-[var(--radius-lg)]" onClick={closeMobileMenu}>Marcas</Link>
            <Link to="/sobre" className="block px-2 py-2 text-base font-medium text-fg hover:text-gold-on-light dark:hover:text-gold hover:bg-bg rounded-[var(--radius-lg)]" onClick={closeMobileMenu}>Sobre</Link>
            <Link to="/contato" className="block px-2 py-2 text-base font-medium text-fg hover:text-gold-on-light dark:hover:text-gold hover:bg-bg rounded-[var(--radius-lg)]" onClick={closeMobileMenu}>Contato</Link>
            <hr className="my-3 border-border" />
            <Link to="/carrinho" className="block px-2 py-2 text-base font-medium text-fg hover:text-gold-on-light dark:hover:text-gold hover:bg-bg rounded-[var(--radius-lg)] flex items-center justify-between" onClick={closeMobileMenu}>
              Carrinho {cartCount > 0 && <span className="bg-primary text-primary-foreground text-xs font-bold w-5 h-5 rounded-[var(--radius-full)] flex items-center justify-center">{cartCount > 9 ? '9+' : cartCount}</span>}
            </Link>
            {user ? (
              <>
                <button
                  type="button"
                  onClick={() => setIsMobileAccountOpen((open) => !open)}
                  aria-expanded={isMobileAccountOpen}
                  aria-controls="mobile-account-menu"
                  className="w-full flex items-center justify-between px-2 py-2 text-base font-medium text-fg hover:text-gold-on-light dark:hover:text-gold hover:bg-bg rounded-[var(--radius-lg)] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <span className="truncate">{nome}</span>
                  <svg className={`w-4 h-4 shrink-0 transition-transform duration-200 ${isMobileAccountOpen ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </button>
                <div id="mobile-account-menu" className={`overflow-hidden transition-all duration-200 ${isMobileAccountOpen ? 'max-h-40 opacity-100' : 'max-h-0 opacity-0'}`}>
                  <Link to="/minha-conta" className="block pl-6 pr-2 py-2 text-base font-medium text-fg hover:text-gold-on-light dark:hover:text-gold hover:bg-bg rounded-[var(--radius-lg)]" onClick={closeMobileMenu}>
                    Minha conta
                  </Link>
                  <button onClick={() => { closeMobileMenu(); signOut(); }} className="w-full text-left pl-6 pr-2 py-2 text-base font-medium text-fg hover:text-gold-on-light dark:hover:text-gold hover:bg-bg rounded-[var(--radius-lg)] cursor-pointer">
                    Sair
                  </button>
                </div>
              </>
            ) : (
              <Link to="/entrar" className="block px-2 py-2 text-base font-medium text-fg hover:text-gold-on-light dark:hover:text-gold hover:bg-bg rounded-[var(--radius-lg)]" onClick={closeMobileMenu}>
                Entrar
              </Link>
            )}
            {/* Toggle tema no mobile menu */}
            <hr className="my-3 border-border" />
            <button
              onClick={toggleTheme}
              className="w-full flex items-center justify-between px-2 py-2 text-base font-medium text-fg hover:text-gold-on-light dark:hover:text-gold hover:bg-bg rounded-[var(--radius-lg)] cursor-pointer hover:scale-[1.02] transition-transform duration-[var(--transition-fast)] ease-[var(--easing-out)]"
            >
              <span>{isDarkMode ? '☀️ Modo claro' : '🌙 Modo escuro'}</span>
            </button>
          </div>
        </div>
      </nav>
    </header>
  );
}

export default Header;