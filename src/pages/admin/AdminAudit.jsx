import { useEffect, useState } from 'react';
import { adminListAudit } from '../../api.js';
import { BTN_GHOST, BTN_PRIMARY, INPUT, fmtDate } from '../../components/admin/ui';

const PAGE_SIZE = 20;

/** Auditoria: listagem simples e somente leitura dos eventos. */
export default function AdminAudit() {
  const [filtros, setFiltros] = useState({ action: '', entityType: '' });
  const [busca, setBusca] = useState({ action: '', entityType: '' });
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let alive = true;
    adminListAudit({ ...filtros, page, limit: PAGE_SIZE })
      .then((result) => { if (alive) { setData(result); setError(null); } })
      .catch((err) => { if (alive) setError(err.message); });
    return () => { alive = false; };
  }, [filtros, page]);

  const search = (event) => {
    event.preventDefault();
    setPage(1);
    setFiltros({ action: busca.action.trim(), entityType: busca.entityType.trim() });
  };

  const eventos = data?.eventos ?? [];
  const totalPages = data ? Math.max(1, Math.ceil(data.total / (data.limit || PAGE_SIZE))) : 1;

  return (
    <div>
      <form onSubmit={search} className="mb-6 flex flex-wrap items-end gap-3">
        <label className="block">
          <span className="mb-1 block text-sm text-gray-600 dark:text-gray-400">Ação</span>
          <input value={busca.action} onChange={(event) => setBusca((b) => ({ ...b, action: event.target.value }))} placeholder="ex.: pedido.pago" className={INPUT} />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm text-gray-600 dark:text-gray-400">Entidade</span>
          <input value={busca.entityType} onChange={(event) => setBusca((b) => ({ ...b, entityType: event.target.value }))} placeholder="ex.: order" className={INPUT} />
        </label>
        <button type="submit" className={BTN_PRIMARY}>Filtrar</button>
      </form>

      {error && <p role="alert" className="text-red-600 dark:text-red-400">{error}</p>}
      {!data && !error && <p className="text-gray-600 dark:text-gray-400">Carregando eventos...</p>}

      {data && (
        <>
          <ul className="divide-y divide-gray-200 dark:divide-gray-700 rounded-2xl border border-gray-200 dark:border-gray-700">
            {eventos.map((evento) => (
              <li key={evento.id} className="p-4 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium text-gray-900 dark:text-white">{evento.action}</p>
                  <p className="text-gray-500 dark:text-gray-400">{fmtDate(evento.criadoEm)}</p>
                </div>
                <p className="text-gray-600 dark:text-gray-400">
                  {evento.entityType ?? '—'}{evento.entityId ? ` · ${evento.entityId}` : ''}
                </p>
                {(evento.before || evento.after) && (
                  <details className="mt-2 text-xs text-gray-500 dark:text-gray-400">
                    <summary className="cursor-pointer">Ver before/after</summary>
                    <pre className="mt-1 overflow-x-auto rounded bg-gray-50 dark:bg-gray-800 p-2">
                      {JSON.stringify({ before: evento.before, after: evento.after }, null, 2)}
                    </pre>
                  </details>
                )}
              </li>
            ))}
            {eventos.length === 0 && (
              <li className="p-4 text-center text-gray-500 dark:text-gray-400">Nenhum evento.</li>
            )}
          </ul>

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
