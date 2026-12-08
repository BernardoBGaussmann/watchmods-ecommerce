import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../lib/auth';

/** Protege rotas que exigem sessão, guardando o destino para depois do login. */
function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <section className="min-h-screen flex items-center justify-center bg-bg px-6">
        <p className="text-muted">Carregando...</p>
      </section>
    );
  }

  if (!user) {
    return <Navigate to="/entrar" replace state={{ from: location.pathname }} />;
  }

  return children;
}

export default ProtectedRoute;
