import { NavLink, Outlet } from 'react-router-dom';

const link = ({ isActive }) =>
  `px-4 py-2 rounded-[var(--radius-lg)] text-sm font-medium transition-colors ${isActive ? 'bg-primary text-primary-foreground' : 'text-fg hover:bg-primary/10'}`;

/** Casca do painel: título + abas Visão geral, Pedidos, Relógios e Auditoria. */
export default function AdminLayout() {
  return (
    <section className="min-h-screen bg-bg py-10 px-4 sm:px-6">
      <div className="max-w-6xl mx-auto">
        <h1 className="mb-6 text-3xl font-bold text-fg">Painel admin</h1>
        <nav className="mb-8 flex flex-wrap gap-2" aria-label="Seções do admin">
          <NavLink to="/admin" end className={link}>Visão geral</NavLink>
          <NavLink to="/admin/pedidos" className={link}>Pedidos</NavLink>
          <NavLink to="/admin/relogios" className={link}>Relógios</NavLink>
          <NavLink to="/admin/marcas" className={link}>Marcas</NavLink>
          <NavLink to="/admin/auditoria" className={link}>Auditoria</NavLink>
        </nav>
        <Outlet />
      </div>
    </section>
  );
}
