import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { fetchOrder } from '../api.js';
import { formatPrice } from '../data/watches';
import { useAuth } from '../lib/auth';
import { Button } from '../components/ui';

const inputClass = 'w-full px-4 py-3 rounded-[var(--radius-lg)] border border-border bg-card text-fg focus:ring-2 focus:ring-gold focus:border-transparent transition-colors';

const STATUS_LABELS = {
  aguardando_pagamento: 'Aguardando pagamento',
  pago: 'Pagamento confirmado',
  confirmado: 'Pagamento confirmado',
  enviado: 'Enviado',
  entregue: 'Entregue',
  cancelado: 'Cancelado',
  devolvido: 'Devolvido',
};

const statusLabel = (status) => STATUS_LABELS[status] || status;

const STEPS = [
  { key: 'recebido', label: 'Pedido recebido', match: ['aguardando_pagamento'] },
  { key: 'confirmado', label: 'Pagamento confirmado', match: ['pago', 'confirmado'] },
  { key: 'enviado', label: 'Enviado', match: ['enviado'] },
  { key: 'entregue', label: 'Entregue', match: ['entregue'] },
];

function stepIndex(status) {
  const idx = STEPS.findIndex((step) => step.match.includes(status));
  if (idx >= 0) return idx;
  // status desconhecido: se já existe pedido, mostra ao menos o primeiro passo
  return 0;
}

function formatDateTime(value) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleString('pt-BR');
}

function buildTimeline(order) {
  const byStatus = {};
  for (const entry of order.timeline || []) {
    if (entry?.status && entry.criadoEm && !byStatus[entry.status]) {
      byStatus[entry.status] = entry.criadoEm;
    }
  }

  const current = stepIndex(order.status);
  const times = {
    recebido: byStatus.aguardando_pagamento || order.criadoEm || null,
    confirmado: byStatus.pago || byStatus.confirmado || null,
    enviado: byStatus.enviado || order.envio?.enviadoEm || null,
    entregue: byStatus.entregue || order.envio?.entregueEm || null,
  };

  // Sem histórico: deriva o progresso pelo status atual, sem inventar horários.
  if (!order.timeline?.length) {
    if (current >= 2 && !times.enviado) times.enviado = order.envio?.enviadoEm || null;
    if (current >= 3 && !times.entregue) times.entregue = order.envio?.entregueEm || null;
  }

  return STEPS.map((step, index) => ({
    ...step,
    time: formatDateTime(times[step.key]),
    done: index < current,
    current: index === current,
  }));
}

function StatusBanner({ status }) {
  if (status === 'cancelado' || status === 'devolvido') {
    const label = status === 'cancelado' ? 'Pedido cancelado' : 'Pedido devolvido';
    return (
      <div className="mb-6 p-4 rounded-[var(--radius-xl)] bg-destructive/10 border border-destructive/40" role="status">
        <p className="font-semibold text-destructive">{label}</p>
        <p className="text-sm text-destructive">
          Este pedido não seguirá para entrega. Se precisar de ajuda, entre em contato conosco.
        </p>
      </div>
    );
  }

  if (status === 'entregue') {
    return (
      <div className="mb-6 p-4 rounded-[var(--radius-xl)] bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800" role="status">
        <p className="font-semibold text-green-800 dark:text-green-200">Pedido entregue</p>
        <p className="text-sm text-green-700 dark:text-green-300">Seu pedido foi concluído. Obrigado por comprar na WatchModsBR.</p>
      </div>
    );
  }

  if (status === 'enviado') {
    return (
      <div className="mb-6 p-4 rounded-[var(--radius-xl)] bg-accent-sand/25 border border-accent-sand" role="status">
        <p className="font-semibold text-fg">Pedido enviado</p>
        <p className="text-sm text-muted">Seu pedido está a caminho.</p>
      </div>
    );
  }

  if (status === 'pago' || status === 'confirmado') {
    return (
      <div className="mb-6 p-4 rounded-[var(--radius-xl)] bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800" role="status">
        <p className="font-semibold text-green-800 dark:text-green-200">Pagamento confirmado</p>
        <p className="text-sm text-green-700 dark:text-green-300">
          Recebemos a confirmação do pagamento. Estamos preparando seu pedido.
        </p>
      </div>
    );
  }

  return (
    <div className="mb-6 p-4 rounded-[var(--radius-xl)] bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800" role="status">
      <p className="font-semibold text-amber-800 dark:text-amber-200">Aguardando pagamento</p>
      <p className="text-sm text-amber-800 dark:text-amber-200">
        Projeto educacional: nenhum pagamento foi cobrado. Este pedido é uma simulação.
      </p>
    </div>
  );
}

function OrderTimeline({ order }) {
  const cancelled = order.status === 'cancelado' || order.status === 'devolvido';
  const steps = buildTimeline(order);

  return (
    <div className="mb-6 bg-card rounded-[var(--radius-2xl)] border border-border p-6">
      <h2 className="text-lg font-semibold text-fg mb-5">Acompanhamento</h2>
      <ol className="relative">
        {steps.map((step, index) => {
          const isLast = index === steps.length - 1;
          const done = !cancelled && (step.done || (step.current && order.status === 'entregue'));
          const current = !cancelled && step.current && order.status !== 'entregue';
          const reached = !cancelled && (step.done || step.current);

          const dotClass = cancelled
            ? 'bg-accent-sand border-border'
            : done
              ? 'bg-primary border-primary'
              : current
                ? 'bg-primary border-primary ring-4 ring-gold ring-gold/40'
                : 'bg-card border-border';

          const lineClass = cancelled
            ? 'bg-accent-sand'
            : step.done
              ? 'bg-primary'
              : 'bg-accent-sand';

          const labelClass = cancelled
            ? 'text-muted dark:text-muted'
            : reached
              ? 'text-fg'
              : 'text-muted dark:text-muted';

          return (
            <li key={step.key} className={`relative flex gap-4 ${isLast ? '' : 'pb-6'}`}>
              {!isLast && (
                <span className={`absolute left-[11px] top-6 h-[calc(100%-12px)] w-0.5 ${lineClass}`} aria-hidden="true" />
              )}
              <span className={`relative z-10 mt-0.5 flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-[var(--radius-full)] border-2 ${dotClass}`} aria-hidden="true">
                {done && (
                  <svg className="h-3 w-3 text-primary-foreground" viewBox="0 0 12 12" fill="none">
                    <path d="M2 6l3 3 5-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
                {current && <span className="h-2 w-2 rounded-[var(--radius-full)] bg-card" />}
              </span>
              <div className="min-w-0 pt-0.5">
                <p className={`text-sm font-medium ${labelClass}`}>
                  {step.label}
                  {current && <span className="ml-2 text-xs font-normal text-primary">(atual)</span>}
                </p>
                {step.time && !cancelled && (
                  <p className="mt-0.5 text-xs text-muted">{step.time}</p>
                )}
                {step.key === 'enviado' && reached && !cancelled && (order.envio?.previsaoEntrega || order.envio?.observacao) && (
                  <div className="mt-2 text-xs text-muted space-y-0.5">
                    {order.envio.previsaoEntrega && (
                      <p>Previsão de entrega: <span className="font-medium text-fg">{order.envio.previsaoEntrega}</span></p>
                    )}
                    {order.envio.observacao && <p>{order.envio.observacao}</p>}
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ol>
      {cancelled && (
        <p className="mt-4 text-sm text-muted">
          Status atual: <span className="font-medium text-destructive">{statusLabel(order.status)}</span>
        </p>
      )}
    </div>
  );
}

/**
 * OrderConfirmation - comprovante em /pedido/:id.
 * O acesso é por token do pedido ou JWT do dono; e-mail nunca é usado como chave.
 */
function OrderConfirmation() {
  const { id } = useParams();
  const location = useLocation();
  const { user, loading: authLoading } = useAuth();
  const [token, setToken] = useState(() => location.state?.token || new URLSearchParams(location.search).get('token') || '');
  const [manualToken, setManualToken] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [copied, setCopied] = useState(false);
  const [result, setResult] = useState({ key: null, order: null, status: null });

  // Token recebido por query sai da URL: segredo não fica no histórico
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (!params.has('token')) return;
    params.delete('token');
    const search = params.toString();
    window.history.replaceState(null, '', `${location.pathname}${search ? `?${search}` : ''}${location.hash}`);
  }, [location.pathname, location.hash]);

  const access = token || (user ? 'conta' : '');
  const key = `${id}|${access}|${attempt}`;
  const loading = authLoading || Boolean(access && result.key !== key);

  useEffect(() => {
    if (!access || authLoading) return;
    fetchOrder(id, { token: token || undefined })
      .then((order) => setResult({ key, order, status: 200 }))
      .catch((err) => setResult({ key, order: null, status: err.status ?? 'network' }));
  }, [access, authLoading, id, key, token]);

  const search = (e) => {
    e.preventDefault();
    const value = manualToken.trim();
    if (value) setToken(value);
  };

  if (!access && !loading) {
    return (
      <section className="min-h-screen bg-bg py-16 px-6">
        <div className="max-w-md mx-auto">
          <h1 className="text-3xl font-bold text-fg mb-2">Consultar pedido</h1>
          <p className="text-muted mb-8">
            Informe o token de acesso do pedido para ver o comprovante.
          </p>
          <form onSubmit={search} className="space-y-4">
            <div>
              <label htmlFor="token" className="block text-sm font-medium text-fg mb-1">
                Token de acesso do pedido
              </label>
              <input
                id="token"
                required
                value={manualToken}
                onChange={(e) => setManualToken(e.target.value)}
                className={inputClass}
                placeholder="Cole aqui o token do pedido"
              />
            </div>
            <Button type="submit" size="lg" className="w-full">Ver comprovante</Button>
          </form>
        </div>
      </section>
    );
  }

  if (loading) {
    return (
      <section className="min-h-screen flex items-center justify-center bg-bg px-6">
        <div className="text-center">
          <div className="animate-spin text-primary text-4xl">⟳</div>
          <p className="mt-4 text-muted">Carregando pedido...</p>
        </div>
      </section>
    );
  }

  if (result.status === 404) {
    return (
      <section className="min-h-screen flex items-center justify-center bg-bg px-6">
        <div className="text-center max-w-md" role="alert">
          <h1 className="text-3xl font-bold text-fg mb-4">Pedido não encontrado</h1>
          <p className="text-muted mb-8">
            Não encontramos este pedido ou o token de acesso não é válido.
          </p>
          {user ? (
            <Link to="/minha-conta" className="inline-block px-6 py-3 bg-primary text-primary-foreground font-medium rounded-[var(--radius-lg)] hover:bg-primary-hover transition-colors cursor-pointer hover:scale-[1.02] hover:shadow-md transition-transform duration-[var(--transition-fast)] ease-[var(--easing-out)]">
              Ver meus pedidos
            </Link>
          ) : (
            <Button size="lg" onClick={() => setToken('')}>Tentar outro token</Button>
          )}
        </div>
      </section>
    );
  }

  if (result.status !== 200) {
    return (
      <section className="min-h-screen flex items-center justify-center bg-bg px-6">
        <div className="text-center max-w-md" role="alert">
          <h1 className="text-3xl font-bold text-fg mb-4">Não foi possível carregar o pedido</h1>
          <p className="text-muted mb-8">Verifique sua conexão e tente novamente.</p>
          <Button size="lg" onClick={() => setAttempt((n) => n + 1)}>Tentar novamente</Button>
        </div>
      </section>
    );
  }

  const order = result.order;
  const parcelamento = order.parcelamento;
  const metodo = parcelamento?.metodo === 'credito' ? 'Cartão de crédito' : 'Pix';
  // Link só é compartilhável quando o token está em mãos (veio do checkout ou foi digitado).
  const link = token ? `${window.location.origin}/pedido/${encodeURIComponent(order.pedidoId)}?token=${encodeURIComponent(token)}` : '';
  const qr = `https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(link)}`;

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      setCopied(false); // input abaixo permite copiar manualmente
    }
  };

  return (
    <section className="min-h-screen bg-bg py-16 px-6">
      <div className="max-w-2xl mx-auto">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-fg mb-2">Comprovante do pedido</h1>
          <p className="text-muted">
            Pedido <strong>{order.pedidoId}</strong> — {new Date(order.criadoEm).toLocaleString('pt-BR')}
          </p>
          <p className="mt-1 text-sm text-muted">
            Se você informou e-mail, enviamos a confirmação.
          </p>
        </div>

        <StatusBanner status={order.status} />

        <OrderTimeline order={order} />

        <div className="bg-card rounded-[var(--radius-2xl)] border border-border p-6 space-y-4">
          <div className="text-sm text-muted">
            <p>Status: <strong className="text-fg">{statusLabel(order.status)}{order.status === 'aguardando_pagamento' ? ' (simulação)' : ''}</strong></p>
            <p>Forma de pagamento: <strong className="text-fg">{metodo}</strong></p>
          </div>

          {order.itens.map((item) => (
            <div key={item.id} className="flex justify-between gap-4">
              <div>
                <p className="font-medium text-fg">{item.name}</p>
                <p className="text-sm text-muted">
                  {item.quantity} × {formatPrice(item.precoUnitario)}
                </p>
              </div>
              <p className="font-medium text-fg">{formatPrice(item.totalItem)}</p>
            </div>
          ))}

          <div className="border-t border-border pt-4 space-y-2">
            <div className="flex justify-between text-lg font-bold text-fg">
              <span>Valor</span>
              <span>{formatPrice(order.total)}</span>
            </div>
            {parcelamento?.metodo === 'credito' ? (
              <p className="text-muted">
                {parcelamento.parcelas}x de {formatPrice(parcelamento.valorParcela)} no cartão
                {parcelamento.valorUltimaParcela !== parcelamento.valorParcela && ` (última de ${formatPrice(parcelamento.valorUltimaParcela)})`}
              </p>
            ) : (
              <p className="text-muted">Pix — sem juros, sem cobrança</p>
            )}
          </div>

          <div className="border-t border-border pt-4 text-sm text-muted">
            <p>Cliente: <strong>{order.cliente?.nome}</strong></p>
            {order.endereco && <p>Entrega: {order.endereco.cidade}/{order.endereco.estado}</p>}
          </div>
        </div>

        {link && (
          <div className="mt-6 rounded-[var(--radius-2xl)] border border-border p-6">
            <h2 className="text-lg font-semibold text-fg">Guarde o link do seu pedido</h2>
            <p className="mt-1 text-sm text-muted">
              Este link é a sua chave de acesso. Guarde-o para acompanhar o pedido depois.
            </p>
            <div className="mt-4 flex flex-col items-center gap-4 sm:flex-row">
              <img src={qr} alt="QR code do link do pedido" width="160" height="160" className="rounded-[var(--radius-lg)] bg-card p-1" />
              <div className="w-full flex-1">
                <label htmlFor="order-link" className="mb-1 block text-sm font-medium text-fg">
                  Link do pedido
                </label>
                <input
                  id="order-link"
                  readOnly
                  value={link}
                  onFocus={(e) => e.target.select()}
                  className={inputClass}
                />
                <Button size="sm" className="mt-2 w-full sm:w-auto" onClick={copyLink}>{copied ? 'Link copiado!' : 'Copiar link'}</Button>
              </div>
            </div>
          </div>
        )}

        <div className="text-center mt-8">
          <Link to="/relogios" className="inline-flex items-center gap-2 px-6 py-3 bg-primary text-primary-foreground font-medium rounded-[var(--radius-lg)] hover:bg-primary-hover transition-colors cursor-pointer hover:scale-[1.02] hover:shadow-md transition-transform duration-[var(--transition-fast)] ease-[var(--easing-out)]">
            ← Continuar comprando
          </Link>
        </div>
      </div>
    </section>
  );
}

export default OrderConfirmation;