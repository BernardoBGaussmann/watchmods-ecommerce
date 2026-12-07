import { useEffect, useState } from 'react';
import { adminGetOrder, adminListOrders } from '../../api.js';
import { formatPrice } from '../../data/watches';
import OrderActionModal from '../../components/admin/OrderActionModal';
import StatusBadge from '../../components/admin/StatusBadge';
import { BTN_DANGER, BTN_GHOST, BTN_PRIMARY, INPUT, fmtDate } from '../../components/admin/ui';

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

  const [selectedId, setSelectedId] = useState(null);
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

      {notice && <p role="status" className="mb-4 rounded-lg bg-green-50 dark:bg-green-900/20 px-4 py-2 text-sm text-green-700 dark:text-green-300">{notice}</p>}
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
                    <td className="px-4 py-3">
                      <button onClick={() => { setDetail(null); setDetailError(null); setSelectedId(pedido.pedidoId); }} className="font-medium text-purple-600 dark:text-purple-400 hover:underline">
                        {pedido.pedidoId}
                      </button>
                    </td>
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

      {selectedId && (
        <div className="mt-8 rounded-2xl border border-gray-200 dark:border-gray-700 p-6">
          <div className="mb-4 flex items-center justify-between gap-4">
            <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Detalhe do pedido</h2>
            <button onClick={() => { setSelectedId(null); setDetail(null); }} className={BTN_GHOST}>Fechar</button>
          </div>

          {detailError && <p role="alert" className="text-red-600 dark:text-red-400">{detailError}</p>}
          {!detail && !detailError && <p className="text-gray-600 dark:text-gray-400">Carregando...</p>}

          {detail && (
            <>
              <div className="mb-4 flex flex-wrap items-center gap-3">
                <StatusBadge status={detail.status} />
                {detail.status === 'aguardando_pagamento' && (
                  <button onClick={() => setAction('pagar')} className={BTN_PRIMARY}>Marcar como pago</button>
                )}
                {['pago', 'confirmado'].includes(detail.status) && (
                  <button onClick={() => setAction('enviar')} className={BTN_PRIMARY}>Marcar como enviado</button>
                )}
                {detail.status === 'enviado' && (
                  <button onClick={() => setAction('entregar')} className={BTN_PRIMARY}>Marcar como entregue</button>
                )}
                {['aguardando_pagamento', 'pago', 'confirmado'].includes(detail.status) && (
                  <button onClick={() => setAction('cancelar')} className={BTN_DANGER}>Cancelar pedido</button>
                )}
                {['pago', 'confirmado', 'entregue'].includes(detail.status) && (
                  <button onClick={() => setAction('devolver')} className={BTN_GHOST}>Registrar devolução</button>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="text-sm text-gray-600 dark:text-gray-400">
                  <h3 className="mb-1 font-semibold text-gray-900 dark:text-white">Cliente</h3>
                  <p>{detail.cliente?.nome ?? '—'}</p>
                  <p>{detail.cliente?.email ?? '—'}</p>
                  <p>{detail.cliente?.whatsapp ?? '—'}</p>
                </div>
                <div className="text-sm text-gray-600 dark:text-gray-400">
                  <h3 className="mb-1 font-semibold text-gray-900 dark:text-white">Endereço</h3>
                  {detail.endereco ? (
                    <>
                      <p>{detail.endereco.rua}, {detail.endereco.numero}{detail.endereco.complemento ? ` — ${detail.endereco.complemento}` : ''}</p>
                      <p>{detail.endereco.bairro} — {detail.endereco.cidade}/{detail.endereco.estado}</p>
                      <p>CEP {detail.endereco.cep}</p>
                    </>
                  ) : <p>—</p>}
                </div>
              </div>

              {(detail.envio?.previsaoEntrega || detail.envio?.observacao) && (
                <div className="mt-4 text-sm text-gray-600 dark:text-gray-400">
                  <h3 className="mb-1 font-semibold text-gray-900 dark:text-white">Envio</h3>
                  {detail.envio.previsaoEntrega && <p>Previsão: {detail.envio.previsaoEntrega}</p>}
                  {detail.envio.observacao && <p>Observação: {detail.envio.observacao}</p>}
                </div>
              )}

              <h3 className="mb-2 mt-6 font-semibold text-gray-900 dark:text-white">Itens</h3>
              <ul className="space-y-1 text-sm text-gray-700 dark:text-gray-300">
                {(detail.itens ?? []).map((item) => (
                  <li key={item.id} className="flex justify-between gap-4">
                    <span>{item.quantity}× {item.name}</span>
                    <span>{formatPrice(item.totalItem)}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-right font-bold text-gray-900 dark:text-white">Total: {formatPrice(detail.total)}</p>

              <h3 className="mb-2 mt-6 font-semibold text-gray-900 dark:text-white">Histórico</h3>
              {detail.historico?.length ? (
                <ul className="space-y-2 text-sm text-gray-600 dark:text-gray-400">
                  {detail.historico.map((h, index) => (
                    <li key={index} className="rounded-lg bg-gray-50 dark:bg-gray-700/40 p-3">
                      <p>
                        {h.de ? <StatusBadge status={h.de} /> : '—'} → <StatusBadge status={h.para} />
                        <span className="ml-2">{fmtDate(h.criadoEm)}</span>
                      </p>
                      {h.motivo && <p className="mt-1">Motivo: {h.motivo}</p>}
                      <p className="mt-1 text-xs">Estoque devolvido: {h.estoqueDevolvido ? 'Sim' : 'Não'}</p>
                    </li>
                  ))}
                </ul>
              ) : <p className="text-sm text-gray-500 dark:text-gray-400">Sem histórico.</p>}
            </>
          )}
        </div>
      )}

      {action && detail && (
        <OrderActionModal type={action} order={detail} onClose={() => setAction(null)} onSuccess={afterAction} />
      )}
    </div>
  );
}
