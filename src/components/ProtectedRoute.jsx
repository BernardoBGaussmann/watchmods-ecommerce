import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../lib/auth';

/** Protege rotas que exigem sessão, guardando o destino para depois do login. */
function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <section className="min-h-screen flex items-center justify-center bg-white dark:bg-gray-900 px-6">
        <p className="text-gray-600 dark:text-gray-400">Carregando...</p>
      </section>
    );
  }

  if (!user) {
    return <Navigate to="/entrar" replace state={{ from: location.pathname }} />;
  }

  return children;
}

export default ProtectedRoute;
