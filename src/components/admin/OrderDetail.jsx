import { formatPrice } from '../../data/watches';
import StatusBadge from './StatusBadge';
import Thumb from './Thumb';
import { BTN_DANGER, BTN_GHOST, BTN_PRIMARY, fmtDate } from './ui';

/** Conteúdo do pedido: status, ações, cliente, endereço, itens e histórico. */
export default function OrderDetail({ order, error, onAction }) {
  if (error) return <p role="alert" className="text-red-600 dark:text-red-400">{error}</p>;
  if (!order) return <p className="text-muted">Carregando...</p>;

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <StatusBadge status={order.status} />
        {order.status === 'aguardando_pagamento' && (
          <button onClick={() => onAction('pagar')} className={BTN_PRIMARY}>Marcar como pago</button>
        )}
        {['pago', 'confirmado'].includes(order.status) && (
          <button onClick={() => onAction('enviar')} className={BTN_PRIMARY}>Marcar como enviado</button>
        )}
        {order.status === 'enviado' && (
          <button onClick={() => onAction('entregar')} className={BTN_PRIMARY}>Marcar como entregue</button>
        )}
        {['aguardando_pagamento', 'pago', 'confirmado'].includes(order.status) && (
          <button onClick={() => onAction('cancelar')} className={BTN_DANGER}>Cancelar pedido</button>
        )}
        {['pago', 'confirmado', 'entregue'].includes(order.status) && (
          <button onClick={() => onAction('devolver')} className={BTN_GHOST}>Registrar devolução</button>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="text-sm text-muted">
          <h3 className="mb-1 font-semibold text-fg">Cliente</h3>
          <p>{order.cliente?.nome ?? '—'}</p>
          <p>{order.cliente?.email ?? '—'}</p>
          <p>{order.cliente?.whatsapp ?? '—'}</p>
        </div>
        <div className="text-sm text-muted">
          <h3 className="mb-1 font-semibold text-fg">Endereço</h3>
          {order.endereco ? (
            <>
              <p>{order.endereco.rua}, {order.endereco.numero}{order.endereco.complemento ? ` — ${order.endereco.complemento}` : ''}</p>
              <p>{order.endereco.bairro} — {order.endereco.cidade}/{order.endereco.estado}</p>
              <p>CEP {order.endereco.cep}</p>
            </>
          ) : <p>—</p>}
        </div>
      </div>

      {(order.envio?.previsaoEntrega || order.envio?.observacao) && (
        <div className="mt-4 text-sm text-muted">
          <h3 className="mb-1 font-semibold text-fg">Envio</h3>
          {order.envio.previsaoEntrega && <p>Previsão: {order.envio.previsaoEntrega}</p>}
          {order.envio.observacao && <p>Observação: {order.envio.observacao}</p>}
        </div>
      )}

      <h3 className="mb-2 mt-6 font-semibold text-fg">Itens</h3>
      <ul className="space-y-1 text-sm text-fg">
        {(order.itens ?? []).map((item) => (
          <li key={item.id} className="flex items-center justify-between gap-4">
            <span className="flex min-w-0 items-center gap-2">
              <Thumb
                src={item.imageUrl}
                alt={`Foto de ${item.name}`}
                to={item.id != null ? `/relogio/${item.id}` : undefined}
                size="sm"
              />
              <span className="truncate">{item.quantity}× {item.name}</span>
            </span>
            <span className="shrink-0">{formatPrice(item.totalItem)}</span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-right font-bold text-fg">Total: {formatPrice(order.total)}</p>

      <h3 className="mb-2 mt-6 font-semibold text-fg">Histórico</h3>
      {order.historico?.length ? (
        <ul className="space-y-2 text-sm text-muted">
          {order.historico.map((h, index) => (
            <li key={index} className="rounded-[var(--radius-lg)] bg-bg p-3">
              <p>
                {h.de ? <StatusBadge status={h.de} /> : '—'} → <StatusBadge status={h.para} />
                <span className="ml-2">{fmtDate(h.criadoEm)}</span>
              </p>
              {h.motivo && <p className="mt-1">Motivo: {h.motivo}</p>}
              <p className="mt-1 text-xs">Estoque devolvido: {h.estoqueDevolvido ? 'Sim' : 'Não'}</p>
            </li>
          ))}
        </ul>
      ) : <p className="text-sm text-muted">Sem histórico.</p>}
    </>
  );
}
