import { useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../lib/auth';
import { adminMe, adminMfaStatus, getMfaToken } from '../../api.js';
import AdminMfaGate from './AdminMfaGate';

const SHELL = 'min-h-screen flex items-center justify-center bg-white dark:bg-gray-900 px-6 text-center';

/** Exige sessão, admin ativo e MFA verificado. */
export default function AdminRoute({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  const [check, setCheck] = useState({ id: null, value: null }); // null = checando
  const [mfa, setMfa] = useState({ id: null, value: null }); // null|{enabled,pendingSetup}|true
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

  useEffect(() => {
    if (admin !== true) return;
    let alive = true;
    adminMfaStatus()
      .then((status) => { if (alive) setMfa({ id: user.id, value: status }); })
      .catch(() => { if (alive) setMfa({ id: user.id, value: 'error' }); });
    return () => { alive = false; };
  }, [admin, user]);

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

  if (mfa.id !== user.id || mfa.value === null) {
    return <section className={SHELL}><p className="text-gray-600 dark:text-gray-400">Verificando segurança...</p></section>;
  }
  if (mfa.value === 'error') {
    return <section className={SHELL}><p role="alert" className="text-red-600 dark:text-red-400">Não foi possível verificar o MFA. Recarregue a página.</p></section>;
  }
  if (mfa.value.pendingSetup) {
    return <AdminMfaGate mode="setup" onDone={() => setMfa({ id: user.id, value: { enabled: true, pendingSetup: false, verified: true } })} />;
  }
  if (mfa.value.enabled && !mfa.value.verified && !getMfaToken()) {
    return <AdminMfaGate mode="verify" onDone={() => setMfa({ id: user.id, value: { ...mfa.value, verified: true } })} />;
  }
  return children;
}
