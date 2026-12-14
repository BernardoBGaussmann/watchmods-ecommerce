import { Link } from 'react-router-dom';

/**
 * NotFound - Página 404 para rotas inexistentes
 */
function NotFound() {
  return (
    <section className="min-h-screen flex items-center justify-center bg-bg px-6">
      <div className="text-center max-w-md">
        <p className="text-6xl font-bold text-primary mb-4">404</p>
        <h1 className="text-3xl font-bold text-fg mb-4">Página não encontrada</h1>
        <p className="text-muted mb-8">
          O endereço que você procurou não existe ou foi movido.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link to="/" className="px-6 py-3 bg-primary text-primary-foreground font-medium rounded-[var(--radius-lg)] hover:bg-primary-hover transition-colors cursor-pointer hover:scale-[1.02] hover:shadow-md transition-transform duration-[var(--transition-fast)] ease-[var(--easing-out)]">
            Ir para a vitrine
          </Link>
          <Link to="/relogios" className="px-6 py-3 border border-border text-fg font-medium rounded-[var(--radius-lg)] hover:border-primary hover:text-primary transition-colors cursor-pointer hover:scale-[1.02] hover:shadow-md transition-transform duration-[var(--transition-fast)] ease-[var(--easing-out)]">
            Ver relógios
          </Link>
        </div>
      </div>
    </section>
  );
}

export default NotFound;
