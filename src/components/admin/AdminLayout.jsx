import { NavLink, Outlet } from 'react-router-dom';

const link = ({ isActive }) =>
  `px-4 py-2 rounded-lg text-sm font-medium transition-colors ${isActive ? 'bg-purple-600 text-white' : 'text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800'}`;

/** Casca do painel: título + abas Visão geral, Pedidos, Relógios e Auditoria. */
export default function AdminLayout() {
  return (
    <section className="min-h-screen bg-white dark:bg-gray-900 py-10 px-4 sm:px-6">
      <div className="max-w-6xl mx-auto">
        <h1 className="mb-6 text-3xl font-bold text-gray-900 dark:text-white">Painel admin</h1>
        <nav className="mb-8 flex flex-wrap gap-2" aria-label="Seções do admin">
          <NavLink to="/admin" end className={link}>Visão geral</NavLink>
          <NavLink to="/admin/pedidos" className={link}>Pedidos</NavLink>
          <NavLink to="/admin/relogios" className={link}>Relógios</NavLink>
          <NavLink to="/admin/auditoria" className={link}>Auditoria</NavLink>
        </nav>
        <Outlet />
      </div>
    </section>
  );
}
