/**
 * Header Component - WatchModsBR
 * Cabeçalho horizontal: logo à esquerda, navegação e ações à direita
 */

import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../lib/auth';

/**
 * Header - Cabeçalho fixo horizontal com toggle de tema
 * @param {Object} props - Props do componente
 * @param {number} props.cartCount - Quantidade total de itens no carrinho
 * @returns {JSX.Element} Header com logo esquerda, nav centro, ações direita
 */
function Header({ cartCount = 0 }) {
  const { user, signOut } = useAuth();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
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
  const closeMobileMenu = () => setIsMobileMenuOpen(false);

  // Primeiro nome para o header; usuário do Google pode não ter nome salvo
  const nome = user?.user_metadata?.nome?.split(' ')[0] || user?.email?.split('@')[0];

  return (
    <header className="fixed top-0 left-0 right-0 z-50 bg-bg/95 backdrop-blur-sm border-b border-border">
      <nav className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8" aria-label="Navegação principal">
        {/* Container horizontal: logo esquerda, nav centro, ações direita */}
        <div className="flex items-center justify-between h-16 w-full">
          
          {/* Logo - Esquerda */}
          <Link 
            to="/" 
            className="text-2xl font-bold tracking-wider text-fg hover:text-gold-on-light dark:hover:text-gold transition-colors shrink-0"
            aria-label="WatchModsBR - Página inicial"
          >
            WATCHMODSBR
          </Link>

          {/* Navegação - Centro (Desktop) */}
          <div className="hidden md:flex md:items-center md:gap-6 flex-1 justify-center">
            <Link to="/" className="text-sm font-medium text-fg hover:text-gold-on-light dark:hover:text-gold transition-colors" onClick={closeMobileMenu}>Início</Link>
            <Link to="/relogios" className="text-sm font-medium text-fg hover:text-gold-on-light dark:hover:text-gold transition-colors" onClick={closeMobileMenu}>Relógios</Link>
            <Link to="/contato" className="text-sm font-medium text-fg hover:text-gold-on-light dark:hover:text-gold transition-colors" onClick={closeMobileMenu}>Contato</Link>
          </div>

          {/* Ações - Direita (Desktop) */}
          <div className="hidden md:flex md:items-center md:gap-4 shrink-0">
            {/* Toggle Tema - Sol/Lua */}
            <button
              onClick={toggleTheme}
              className="p-2 rounded-[var(--radius-lg)] text-fg hover:bg-accent-sand transition-colors cursor-pointer hover:scale-[1.05] transition-transform duration-[var(--transition-fast)] ease-[var(--easing-out)]"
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
            
            {/* Conta: visitante entra, cliente vê nome e sai */}
            {user ? (
              <>
                <Link to="/minha-conta" className="max-w-32 truncate text-sm font-medium text-fg hover:text-gold-on-light dark:hover:text-gold transition-colors" title="Minha conta">{nome}</Link>
                <button onClick={() => signOut()} className="text-sm font-medium text-fg hover:text-gold-on-light dark:hover:text-gold transition-colors cursor-pointer hover:scale-[1.02] transition-transform duration-[var(--transition-fast)] ease-[var(--easing-out)]">Sair</button>
              </>
            ) : (
              <Link to="/entrar" className="text-sm font-medium text-fg hover:text-gold-on-light dark:hover:text-gold transition-colors">Entrar</Link>
            )}
            
            {/* Carrinho - SVG com tamanho fixo */}
            <Link to="/carrinho" className="relative text-fg hover:text-gold-on-light dark:hover:text-gold transition-colors p-2 rounded-[var(--radius-lg)] hover:bg-accent-sand " aria-label={`Carrinho${cartCount > 0 ? ` (${cartCount})` : ''}`}>
              <svg className="w-6 h-6 shrink-0" width="24" height="24" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 11V7a2 2 0 00-2-2H5a2 2 0 00-2 2v7a2 2 0 002 2h2m4 0h10a2 2 0 002-2v-7a2 2 0 00-2-2H9a2 2 0 00-2 2v7a2 2 0 002 2h2m7-7a2 2 0 114 0 2 2 0 01-4 0z" />
              </svg>
              {cartCount > 0 && (
                <span className="absolute -top-1 -right-1 bg-primary text-primary-foreground text-xs font-bold w-5 h-5 rounded-[var(--radius-full)] flex items-center justify-center">
                  {cartCount > 9 ? '9+' : cartCount}
                </span>
              )}
            </Link>
          </div>

          {/* Mobile Hamburger */}
          <button className="md:hidden p-2 rounded-[var(--radius-lg)] text-fg hover:bg-accent-sand shrink-0 cursor-pointer hover:scale-[1.05] transition-transform duration-[var(--transition-fast)] ease-[var(--easing-out)]" onClick={toggleMobileMenu} aria-expanded={isMobileMenuOpen} aria-label={isMobileMenuOpen ? 'Fechar menu' : 'Abrir menu'}>
            {isMobileMenuOpen ? <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg> : <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" /></svg>}
          </button>
        </div>

        {/* Mobile Menu */}
        <div id="mobile-menu" className={`md:hidden transition-all duration-300 overflow-hidden ${isMobileMenuOpen ? 'max-h-96 opacity-100' : 'max-h-0 opacity-0'}`} role="navigation">
          <div className="py-4 space-y-2 border-t border-border">
            <Link to="/" className="block px-2 py-2 text-base font-medium text-fg hover:text-gold-on-light dark:hover:text-gold hover:bg-bg rounded-[var(--radius-lg)]" onClick={closeMobileMenu}>Início</Link>
            <Link to="/relogios" className="block px-2 py-2 text-base font-medium text-fg hover:text-gold-on-light dark:hover:text-gold hover:bg-bg rounded-[var(--radius-lg)]" onClick={closeMobileMenu}>Relógios</Link>
            <hr className="my-3 border-border" />
            <Link to="/carrinho" className="block px-2 py-2 text-base font-medium text-fg hover:text-gold-on-light dark:hover:text-gold hover:bg-bg rounded-[var(--radius-lg)] flex items-center justify-between" onClick={closeMobileMenu}>
              Carrinho {cartCount > 0 && <span className="bg-primary text-primary-foreground text-xs font-bold w-5 h-5 rounded-[var(--radius-full)] flex items-center justify-center">{cartCount > 9 ? '9+' : cartCount}</span>}
            </Link>
            <Link to="/contato" className="block px-2 py-2 text-base font-medium text-fg hover:text-gold-on-light dark:hover:text-gold hover:bg-bg rounded-[var(--radius-lg)]" onClick={closeMobileMenu}>
              Contato
            </Link>
            {user ? (
              <>
                <Link to="/minha-conta" className="block px-2 py-2 text-base font-medium text-fg hover:text-gold-on-light dark:hover:text-gold hover:bg-bg rounded-[var(--radius-lg)]" onClick={closeMobileMenu}>
                  Minha conta ({nome})
                </Link>
                <button onClick={() => { closeMobileMenu(); signOut(); }} className="w-full text-left px-2 py-2 text-base font-medium text-fg hover:text-gold-on-light dark:hover:text-gold hover:bg-bg rounded-[var(--radius-lg)] cursor-pointer hover:scale-[1.02] transition-transform duration-[var(--transition-fast)] ease-[var(--easing-out)]">
                  Sair
                </button>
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