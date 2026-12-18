import { useEffect, useState } from 'react';
import { adminListAudit } from '../../api.js';
import { BTN_GHOST, BTN_PRIMARY, INPUT, fmtDate } from '../../components/admin/ui';
import Thumb, { ThumbStack } from '../../components/admin/Thumb';

const PAGE_SIZE = 20;

/** Gera descrição legível do evento de auditoria. */
function descreverEvento(evento) {
  const { action, entityType, entityId, before, after, adminUserId, criadoEm } = evento;
  // Prioriza email do admin; se não tiver, mostra "sistema"
  const adminEmail = after?.adminEmail ?? before?.adminEmail ?? null;
  const adminLabel = adminEmail ?? 'sistema';
  const relogios = after?.relogios ?? before?.relogios ?? null;

  // Pedidos
  if (entityType === 'order' || action?.startsWith('pedido.')) {
    const statusDepois = after?.status;
    const estoqueDevolvido = after?.estoqueDevolvido;
    const motivo = after?.motivo ?? before?.motivo ?? '';

    const relogioStr = relogios ? `Pedido de ${relogios}` : `Pedido ${entityId}`;

    if (action === 'pedido.pago') {
      return {
        principal: `${relogioStr} pago`,
        detalhe: `por ${adminLabel}${motivo ? ` — ${motivo}` : ''}`,
        numero: entityId
      };
    }
    if (action === 'pedido.cancelado') {
      const extra = estoqueDevolvido ? ' (estoque devolvido)' : '';
      const quem = motivo ? `por ${adminLabel} — ${motivo}` : `por ${adminLabel}`;
      return {
        principal: `${relogioStr} cancelado${extra}`,
        detalhe: quem,
        numero: entityId
      };
    }
    if (action === 'pedido.devolvido') {
      const extra = estoqueDevolvido ? ' (estoque devolvido)' : ' (sem devolução de estoque)';
      const quem = motivo ? `por ${adminLabel} — ${motivo}` : `por ${adminLabel}`;
      return {
        principal: `${relogioStr} devolvido${extra}`,
        detalhe: quem,
        numero: entityId
      };
    }
  }

  // Catálogo (relógios)
  if (entityType === 'watch' || action?.startsWith('relogio.')) {
    const nome = after?.name ?? before?.name ?? entityId ?? 'relógio';

    if (action === 'relogio.criar') {
      return {
        principal: `Relógio "${nome}" criado`,
        detalhe: `por ${adminLabel}`,
        numero: entityId
      };
    }
    if (action === 'relogio.atualizar') {
      const mudancas = [];
      if (before?.name !== after?.name) mudancas.push('nome');
      if (before?.priceCents !== after?.priceCents) mudancas.push('preço');
      if (before?.caseSize !== after?.caseSize) mudancas.push('caixa');
      if (before?.imageUrl !== after?.imageUrl || JSON.stringify(before?.images ?? []) !== JSON.stringify(after?.images ?? [])) mudancas.push('imagem');
      if (before?.description !== after?.description) mudancas.push('descrição');
      if (before?.featured !== after?.featured) mudancas.push('destaque');
      if (before?.active !== after?.active) mudancas.push(after?.active ? 'reativado' : 'desativado');
      const oq = mudancas.length ? ` (${mudancas.join(', ')})` : '';
      return {
        principal: `Relógio "${nome}" editado${oq}`,
        detalhe: `por ${adminLabel}`,
        numero: entityId
      };
    }
    if (action === 'relogio.estoque') {
      const delta = after?.delta ?? 0;
      const sinal = delta > 0 ? '+' : '';
      const motivo = after?.motivo ?? '';
      return {
        principal: `Estoque de "${nome}" ajustado (${sinal}${delta})`,
        detalhe: `${motivo ? `${motivo} — ` : ''}por ${adminLabel}`,
        numero: entityId
      };
    }
  }

  // Fallback genérico
  return {
    principal: `${action ?? 'ação'} em ${entityType ?? 'entidade'}`,
    detalhe: `por ${adminLabel}`,
    numero: entityId
  };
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
          <span className="mb-1 block text-sm text-muted">Ação</span>
          <input value={busca.action} onChange={(event) => setBusca((b) => ({ ...b, action: event.target.value }))} placeholder="ex.: pedido.pago" className={INPUT} />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm text-muted">Entidade</span>
          <input value={busca.entityType} onChange={(event) => setBusca((b) => ({ ...b, entityType: event.target.value }))} placeholder="ex.: order" className={INPUT} />
        </label>
        <button type="submit" className={BTN_PRIMARY}>Filtrar</button>
      </form>

      {error && <p role="alert" className="text-red-600 dark:text-red-400">{error}</p>}
      {!data && !error && <p className="text-muted">Carregando eventos...</p>}

      {data && (
        <>
          <ul className="divide-y divide-border rounded-[var(--radius-2xl)] border border-border">
            {eventos.map((evento) => {
              const { principal, detalhe, numero } = descreverEvento(evento);
              const isWatch = evento.entityType === 'watch' || evento.action?.startsWith('relogio.');
              const isOrder = evento.entityType === 'order' || evento.action?.startsWith('pedido.');
              const idLabel = isWatch ? 'Relógio' : isOrder ? 'Pedido' : 'Entidade';
              return (
                <li key={evento.id} className="p-4 text-sm">
                  <div className="flex items-start gap-3">
                    {isWatch && (
                      <Thumb
                        src={evento.imageUrl}
                        alt={`Foto do relógio ${evento.entityId}`}
                        to={evento.entityId != null ? `/relogio/${evento.entityId}` : undefined}
                        size="sm"
                      />
                    )}
                    {isOrder && (
                      <ThumbStack
                        images={evento.images}
                        alt={`Relógios do pedido ${evento.entityId}`}
                        to={evento.entityId != null ? `/admin/pedidos?pedido=${encodeURIComponent(evento.entityId)}` : undefined}
                        size="sm"
                      />
                    )}
                    <div className="flex min-w-0 flex-col gap-1">
                      <p className="font-medium text-fg">{principal}</p>
                      <p className="text-muted text-xs">{detalhe}</p>
                      <p className="text-muted text-xs font-mono">{numero ? `${idLabel}: ${numero}` : ''}</p>
                      <time className="text-muted text-xs">{fmtDate(evento.criadoEm)}</time>
                    </div>
                  </div>
                </li>
              );
            })}
            {eventos.length === 0 && (
              <li className="p-4 text-center text-muted">Nenhum evento.</li>
            )}
          </ul>

          {totalPages > 1 && (
            <div className="mt-4 flex items-center justify-between">
              <button disabled={page <= 1} onClick={() => setPage((n) => n - 1)} className={BTN_GHOST}>Anterior</button>
              <span className="text-sm text-muted">Página {page} de {totalPages}</span>
              <button disabled={page >= totalPages} onClick={() => setPage((n) => n + 1)} className={BTN_GHOST}>Próxima</button>
            </div>
          )}
        </>
      )}
    </div>
  );
}