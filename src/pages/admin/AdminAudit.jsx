import { useEffect, useState } from 'react';
import { adminListAudit } from '../../api.js';
import { BTN_GHOST, BTN_PRIMARY, INPUT, fmtDate } from '../../components/admin/ui';

const PAGE_SIZE = 20;

/** Gera descrição legível do evento de auditoria. */
function descreverEvento(evento) {
  const { action, entityType, entityId, before, after, adminUserId, criadoEm } = evento;
  const admin = adminUserId ? adminUserId.slice(0, 8) : 'sistema';

  // Pedidos
  if (entityType === 'order' || action?.startsWith('pedido.')) {
    const statusAntes = before?.status;
    const statusDepois = after?.status;
    const estoqueDevolvido = after?.estoqueDevolvido;

    if (action === 'pedido.pago') {
      return `Pedido ${entityId} marcado como pago por ${admin}`;
    }
    if (action === 'pedido.cancelado') {
      const extra = estoqueDevolvido ? ' (estoque devolvido)' : '';
      return `Pedido ${entityId} cancelado por ${admin}${extra}`;
    }
    if (action === 'pedido.devolvido') {
      const extra = estoqueDevolvido ? ' (estoque devolvido)' : ' (sem devolução de estoque)';
      return `Pedido ${entityId} devolvido por ${admin}${extra}`;
    }
  }

  // Catálogo (relógios)
  if (entityType === 'watch' || action?.startsWith('relogio.')) {
    const nome = after?.name ?? before?.name ?? entityId ?? 'relógio';

    if (action === 'relogio.criar') {
      return `Relógio "${nome}" criado por ${admin}`;
    }
    if (action === 'relogio.atualizar') {
      const mudancas = [];
      if (before?.name !== after?.name) mudancas.push('nome');
      if (before?.priceCents !== after?.priceCents) mudancas.push('preço');
      if (before?.caseSize !== after?.caseSize) mudancas.push('caixa');
      if (before?.imageUrl !== after?.imageUrl) mudancas.push('imagem');
      if (before?.description !== after?.description) mudancas.push('descrição');
      if (before?.featured !== after?.featured) mudancas.push('destaque');
      if (before?.active !== after?.active) mudancas.push(after?.active ? 'reativado' : 'desativado');
      const oq = mudancas.length ? ` (${mudancas.join(', ')})` : '';
      return `Relógio "${nome}" editado por ${admin}${oq}`;
    }
    if (action === 'relogio.estoque') {
      const delta = after?.delta ?? before?.delta ?? 0;
      const sinal = delta > 0 ? '+' : '';
      return `Estoque de "${nome}" ajustado por ${admin} (${sinal}${delta}) — ${after?.motivo ?? before?.motivo ?? ''}`;
    }
  }

  // Fallback genérico
  return `${action ?? 'ação'} em ${entityType ?? 'entidade'} ${entityId ? `(${entityId})` : ''} por ${admin}`;
}

/** Auditoria: listagem legível para quem trabalha com relógios. */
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
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <p className="font-medium text-gray-900 dark:text-white flex-1 min-w-[200px]">
                    {descreverEvento(evento)}
                  </p>
                  <time className="text-gray-500 dark:text-gray-400 whitespace-nowrap">{fmtDate(evento.criadoEm)}</time>
                </div>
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