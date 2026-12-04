import { useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../lib/auth';
import { adminMe } from '../../api.js';

const SHELL = 'min-h-screen flex items-center justify-center bg-white dark:bg-gray-900 px-6 text-center';

/** Exige sessão e admin ativo (GET /api/admin/me); 403 vira "Acesso restrito". */
export default function AdminRoute({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  const [check, setCheck] = useState({ id: null, value: null }); // null = checando
  const admin = user && check.id === user.id ? check.value : null;

  useEffect(() => {
    if (!user) return;
    let alive = true;
    const save = (value) => { if (alive) setCheck({ id: user.id, value }); };
    adminMe()
      .then((me) => save(Boolean(me?.role && me?.active)))
      .catch((err) => save(err.status === 401 || err.status === 403 ? false : 'error'));
    return () => { alive = false; };
  }, [user]);

  if (loading || (user && admin === null)) {
    return <section className={SHELL}><p className="text-gray-600 dark:text-gray-400">Carregando...</p></section>;
  }
  if (!user) return <Navigate to="/entrar" replace state={{ from: location.pathname }} />;
  if (admin === 'error') {
    return <section className={SHELL}><p role="alert" className="text-red-600 dark:text-red-400">Não foi possível verificar suas permissões. Recarregue a página.</p></section>;
  }
  if (!admin) {
    return (
      <section className={SHELL}>
        <div>
          <h1 className="mb-2 text-2xl font-bold text-gray-900 dark:text-white">Acesso restrito</h1>
          <p className="text-gray-600 dark:text-gray-400">Esta área é exclusiva para administradores.</p>
        </div>
      </section>
    );
  }
  return children;
}
