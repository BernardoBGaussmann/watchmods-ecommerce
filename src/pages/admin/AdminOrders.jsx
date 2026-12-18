import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { adminGetOrder, adminListOrders } from '../../api.js';
import { formatPrice } from '../../data/watches';
import OrderActionModal from '../../components/admin/OrderActionModal';
import OrderDetail from '../../components/admin/OrderDetail';
import Modal from '../../components/admin/Modal';
import StatusBadge from '../../components/admin/StatusBadge';
import { ThumbStack } from '../../components/admin/Thumb';
import { BTN_GHOST, BTN_PRIMARY, INPUT, fmtDate } from '../../components/admin/ui';

const STATUSES = ['aguardando_pagamento', 'pago', 'confirmado', 'enviado', 'entregue', 'cancelado', 'devolvido'];
const PAGE_SIZE = 20;

/** Pedidos: lista com filtros, detalhe com PII/histórico e ações Pagar/Cancelar/Devolver. */
export default function AdminOrders() {
  const [status, setStatus] = useState('');
  const [busca, setBusca] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [reload, setReload] = useState(0);

  // Permite abrir direto o detalhe vindo de um link (ex.: miniatura no dashboard/auditoria)
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedId, setSelectedId] = useState(() => searchParams.get('pedido'));
  const [detail, setDetail] = useState(null);
  const [detailError, setDetailError] = useState(null);
  const [action, setAction] = useState(null);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let alive = true;
    adminListOrders({ status, q, page, limit: PAGE_SIZE })
      .then((result) => { if (alive) { setData(result); setError(null); } })
      .catch((err) => { if (alive) setError(err.message); });
    return () => { alive = false; };
  }, [status, q, page, reload]);

  useEffect(() => {
    if (!selectedId) return;
    let alive = true;
    adminGetOrder(selectedId)
      .then((result) => { if (alive) { setDetail(result); setDetailError(null); } })
      .catch((err) => { if (alive) setDetailError(err.message); });
    return () => { alive = false; };
  }, [selectedId, reload]);

  const search = (event) => {
    event.preventDefault();
    setPage(1);
    setQ(busca.trim());
  };

  const abrirPedido = (pedidoId) => {
    setDetail(null);
    setDetailError(null);
    setSelectedId(pedidoId);
    setSearchParams({ pedido: pedidoId }, { replace: true });
  };

  const closeDetail = () => {
    if (action) return;
    setSelectedId(null);
    setDetail(null);
    setDetailError(null);
    setSearchParams({}, { replace: true });
  };

  const afterAction = (result) => {
    setAction(null);
    setNotice(`Pedido ${result?.pedidoId ?? selectedId} atualizado.`);
    setReload((n) => n + 1);
  };

  const pedidos = data?.pedidos ?? [];
  const totalPages = data ? Math.max(1, Math.ceil(data.total / (data.limit || PAGE_SIZE))) : 1;

  return (
    <div>
      <form onSubmit={search} className="mb-6 flex flex-wrap items-end gap-3">
        <label className="block">
          <span className="mb-1 block text-sm text-muted">Status</span>
          <select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }} className={INPUT}>
            <option value="">Todos</option>
            {STATUSES.map((s) => <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>)}
          </select>
        </label>
        <label className="block flex-1 min-w-48">
          <span className="mb-1 block text-sm text-muted">Buscar</span>
          <input value={busca} onChange={(event) => setBusca(event.target.value)} placeholder="ID ou nome do cliente" className={INPUT} />
        </label>
        <button type="submit" className={BTN_PRIMARY}>Buscar</button>
      </form>

      {notice && <p role="status" className="mb-4 rounded-[var(--radius-lg)] bg-green-50 dark:bg-green-900/20 px-4 py-2 text-sm text-green-700 dark:text-green-300">{notice}</p>}
      {error && <p role="alert" className="text-red-600 dark:text-red-400">{error}</p>}
      {!data && !error && <p className="text-muted">Carregando pedidos...</p>}

      {data && (
        <>
          <div className="overflow-x-auto rounded-[var(--radius-2xl)] border border-border">
            <table className="min-w-full text-sm">
              <thead className="bg-bg text-left text-muted">
                <tr>
                  <th className="px-4 py-3">Relógio</th>
                  <th className="px-4 py-3">Cliente</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Total</th>
                  <th className="px-4 py-3">Data</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {pedidos.map((pedido) => (
                  <tr key={pedido.pedidoId} className="text-fg">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <ThumbStack
                          images={pedido.images}
                          alt={`Relógios do pedido ${pedido.pedidoId}`}
                          onClick={() => abrirPedido(pedido.pedidoId)}
                          size="sm"
                        />
                        <button onClick={() => abrirPedido(pedido.pedidoId)} className="text-left hover:underline">
                          <span className="font-medium text-primary block">{pedido.relogios ?? '—'}</span>
                          <span className="text-xs text-muted">#{pedido.pedidoId}</span>
                        </button>
                      </div>
                    </td>
                    <td className="px-4 py-3">{pedido.clienteNome ?? pedido.cliente?.nome ?? '—'}</td>
                    <td className="px-4 py-3"><StatusBadge status={pedido.status} /></td>
                    <td className="px-4 py-3">{formatPrice(pedido.total)}</td>
                    <td className="px-4 py-3 whitespace-nowrap">{fmtDate(pedido.criadoEm)}</td>
                  </tr>
                ))}
                {pedidos.length === 0 && (
                  <tr><td colSpan={5} className="px-4 py-6 text-center text-muted">Nenhum pedido encontrado.</td></tr>
                )}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="mt-4 flex items-center justify-between">
              <button disabled={page <= 1} onClick={() => setPage((n) => n - 1)} className={BTN_GHOST}>Anterior</button>
              <span className="text-sm text-muted">Página {page} de {totalPages}</span>
              <button disabled={page >= totalPages} onClick={() => setPage((n) => n + 1)} className={BTN_GHOST}>Próxima</button>
            </div>
          )}
        </>
      )}

      {selectedId && (
        <Modal title="Detalhe do pedido" onClose={closeDetail} wide>
          <OrderDetail order={detail} error={detailError} onAction={setAction} />
        </Modal>
      )}

      {action && detail && (
        <OrderActionModal type={action} order={detail} onClose={() => setAction(null)} onSuccess={afterAction} />
      )}
    </div>
  );
}
