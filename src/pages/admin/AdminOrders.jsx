import { useEffect, useState } from 'react';
import { adminListOrders } from '../../api.js';
import { formatPrice } from '../../data/watches';
import StatusBadge from '../../components/admin/StatusBadge';
import { BTN_GHOST, BTN_PRIMARY, INPUT, fmtDate } from '../../components/admin/ui';

const STATUSES = ['aguardando_pagamento', 'pago', 'cancelado', 'devolvido'];
const PAGE_SIZE = 20;

/** Pedidos: lista com filtros e paginação. */
export default function AdminOrders() {
  const [status, setStatus] = useState('');
  const [busca, setBusca] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let alive = true;
    adminListOrders({ status, q, page, limit: PAGE_SIZE })
      .then((result) => { if (alive) { setData(result); setError(null); } })
      .catch((err) => { if (alive) setError(err.message); });
    return () => { alive = false; };
  }, [status, q, page]);

  const search = (event) => {
    event.preventDefault();
    setPage(1);
    setQ(busca.trim());
  };

  const pedidos = data?.pedidos ?? [];
  const totalPages = data ? Math.max(1, Math.ceil(data.total / (data.limit || PAGE_SIZE))) : 1;

  return (
    <div>
      <form onSubmit={search} className="mb-6 flex flex-wrap items-end gap-3">
        <label className="block">
          <span className="mb-1 block text-sm text-gray-600 dark:text-gray-400">Status</span>
          <select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }} className={INPUT}>
            <option value="">Todos</option>
            {STATUSES.map((s) => <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>)}
          </select>
        </label>
        <label className="block flex-1 min-w-48">
          <span className="mb-1 block text-sm text-gray-600 dark:text-gray-400">Buscar</span>
          <input value={busca} onChange={(event) => setBusca(event.target.value)} placeholder="ID ou nome do cliente" className={INPUT} />
        </label>
        <button type="submit" className={BTN_PRIMARY}>Buscar</button>
      </form>

      {error && <p role="alert" className="text-red-600 dark:text-red-400">{error}</p>}
      {!data && !error && <p className="text-gray-600 dark:text-gray-400">Carregando pedidos...</p>}

      {data && (
        <>
          <div className="overflow-x-auto rounded-2xl border border-gray-200 dark:border-gray-700">
            <table className="min-w-full text-sm">
              <thead className="bg-gray-50 text-left text-gray-600 dark:bg-gray-800 dark:text-gray-400">
                <tr>
                  <th className="px-4 py-3">Pedido</th>
                  <th className="px-4 py-3">Cliente</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Total</th>
                  <th className="px-4 py-3">Data</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                {pedidos.map((pedido) => (
                  <tr key={pedido.pedidoId} className="text-gray-800 dark:text-gray-200">
                    <td className="px-4 py-3">{pedido.pedidoId}</td>
                    <td className="px-4 py-3">{pedido.clienteNome ?? pedido.cliente?.nome ?? '—'}</td>
                    <td className="px-4 py-3"><StatusBadge status={pedido.status} /></td>
                    <td className="px-4 py-3">{formatPrice(pedido.total)}</td>
                    <td className="px-4 py-3 whitespace-nowrap">{fmtDate(pedido.criadoEm)}</td>
                  </tr>
                ))}
                {pedidos.length === 0 && (
                  <tr><td colSpan={5} className="px-4 py-6 text-center text-gray-500 dark:text-gray-400">Nenhum pedido encontrado.</td></tr>
                )}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="mt-4 flex items-center justify-between">
              <button disabled={page <= 1} onClick={() => setPage((n) => n - 1)} className={BTN_GHOST}>Anterior</button>
              <span className="text-sm text-gray-600 dark:text-gray-400">Página {page} de {totalPages}</span>
              <button disabled={page >= totalPages} onClick={() => setPage((n) => n + 1)} className={BTN_GHOST}>Próxima</button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
