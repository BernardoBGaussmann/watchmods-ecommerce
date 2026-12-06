import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { fetchOrder } from '../api.js';
import { formatPrice } from '../data/watches';
import { useAuth } from '../lib/auth';

const inputClass = 'w-full px-4 py-3 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-colors';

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
      <section className="min-h-screen bg-white dark:bg-gray-900 py-16 px-6">
        <div className="max-w-md mx-auto">
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">Consultar pedido</h1>
          <p className="text-gray-600 dark:text-gray-400 mb-8">
            Informe o token de acesso do pedido para ver o comprovante.
          </p>
          <form onSubmit={search} className="space-y-4">
            <div>
              <label htmlFor="token" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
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
            <button type="submit" className="w-full py-3 bg-purple-600 text-white font-semibold rounded-xl hover:bg-purple-700 transition-colors">
              Ver comprovante
            </button>
          </form>
        </div>
      </section>
    );
  }

  if (loading) {
    return (
      <section className="min-h-screen flex items-center justify-center bg-white dark:bg-gray-900 px-6">
        <div className="text-center">
          <div className="animate-spin text-purple-600 text-4xl">⟳</div>
          <p className="mt-4 text-gray-600 dark:text-gray-400">Carregando pedido...</p>
        </div>
      </section>
    );
  }

  if (result.status === 404) {
    return (
      <section className="min-h-screen flex items-center justify-center bg-white dark:bg-gray-900 px-6">
        <div className="text-center max-w-md" role="alert">
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-4">Pedido não encontrado</h1>
          <p className="text-gray-600 dark:text-gray-400 mb-8">
            Não encontramos este pedido ou o token de acesso não é válido.
          </p>
          {user ? (
            <Link to="/minha-conta" className="inline-block px-6 py-3 bg-purple-600 text-white font-medium rounded-lg hover:bg-purple-700 transition-colors">
              Ver meus pedidos
            </Link>
          ) : (
            <button onClick={() => setToken('')} className="px-6 py-3 bg-purple-600 text-white font-medium rounded-lg hover:bg-purple-700 transition-colors">
              Tentar outro token
            </button>
          )}
        </div>
      </section>
    );
  }

  if (result.status !== 200) {
    return (
      <section className="min-h-screen flex items-center justify-center bg-white dark:bg-gray-900 px-6">
        <div className="text-center max-w-md" role="alert">
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-4">Não foi possível carregar o pedido</h1>
          <p className="text-gray-600 dark:text-gray-400 mb-8">Verifique sua conexão e tente novamente.</p>
          <button onClick={() => setAttempt((n) => n + 1)} className="px-6 py-3 bg-purple-600 text-white font-medium rounded-lg hover:bg-purple-700 transition-colors">
            Tentar novamente
          </button>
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
    <section className="min-h-screen bg-white dark:bg-gray-900 py-16 px-6">
      <div className="max-w-2xl mx-auto">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">Comprovante do pedido</h1>
          <p className="text-gray-600 dark:text-gray-400">
            Pedido <strong>{order.pedidoId}</strong> — {new Date(order.criadoEm).toLocaleString('pt-BR')}
          </p>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Se você informou e-mail, enviamos a confirmação.
          </p>
        </div>

        <div className="mb-6 p-4 rounded-xl bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800" role="status">
          <p className="font-semibold text-amber-800 dark:text-amber-200">Aguardando pagamento</p>
          <p className="text-sm text-amber-800 dark:text-amber-200">
            Projeto educacional: nenhum pagamento foi cobrado. Este pedido é uma simulação.
          </p>
        </div>

        <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 p-6 space-y-4">
          <div className="text-sm text-gray-600 dark:text-gray-400">
            <p>Status: <strong className="text-gray-900 dark:text-white">{order.status === 'aguardando_pagamento' ? 'Aguardando pagamento (simulação)' : order.status}</strong></p>
            <p>Forma de pagamento: <strong className="text-gray-900 dark:text-white">{metodo}</strong></p>
          </div>

          {order.itens.map((item) => (
            <div key={item.id} className="flex justify-between gap-4">
              <div>
                <p className="font-medium text-gray-900 dark:text-white">{item.name}</p>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  {item.quantity} × {formatPrice(item.precoUnitario)}
                </p>
              </div>
              <p className="font-medium text-gray-900 dark:text-white">{formatPrice(item.totalItem)}</p>
            </div>
          ))}

          <div className="border-t border-gray-200 dark:border-gray-700 pt-4 space-y-2">
            <div className="flex justify-between text-lg font-bold text-gray-900 dark:text-white">
              <span>Valor</span>
              <span>{formatPrice(order.total)}</span>
            </div>
            {parcelamento?.metodo === 'credito' ? (
              <p className="text-gray-600 dark:text-gray-400">
                {parcelamento.parcelas}x de {formatPrice(parcelamento.valorParcela)} no cartão
                {parcelamento.valorUltimaParcela !== parcelamento.valorParcela && ` (última de ${formatPrice(parcelamento.valorUltimaParcela)})`}
              </p>
            ) : (
              <p className="text-gray-600 dark:text-gray-400">Pix — sem juros, sem cobrança</p>
            )}
          </div>

          <div className="border-t border-gray-200 dark:border-gray-700 pt-4 text-sm text-gray-600 dark:text-gray-400">
            <p>Cliente: <strong>{order.cliente?.nome}</strong></p>
            {order.endereco && <p>Entrega: {order.endereco.cidade}/{order.endereco.estado}</p>}
          </div>
        </div>

        {link && (
          <div className="mt-6 rounded-2xl border border-gray-200 dark:border-gray-700 p-6">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Guarde o link do seu pedido</h2>
            <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
              Este link é a sua chave de acesso. Guarde-o para acompanhar o pedido depois.
            </p>
            <div className="mt-4 flex flex-col items-center gap-4 sm:flex-row">
              <img src={qr} alt="QR code do link do pedido" width="160" height="160" className="rounded-lg bg-white p-1" />
              <div className="w-full flex-1">
                <label htmlFor="order-link" className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300">
                  Link do pedido
                </label>
                <input
                  id="order-link"
                  readOnly
                  value={link}
                  onFocus={(e) => e.target.select()}
                  className={inputClass}
                />
                <button
                  type="button"
                  onClick={copyLink}
                  className="mt-2 w-full sm:w-auto px-4 py-2 bg-purple-600 text-white text-sm font-medium rounded-lg hover:bg-purple-700 transition-colors"
                >
                  {copied ? 'Link copiado!' : 'Copiar link'}
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="text-center mt-8">
          <Link to="/relogios" className="inline-flex items-center gap-2 px-6 py-3 bg-purple-600 text-white font-medium rounded-lg hover:bg-purple-700 transition-colors">
            ← Continuar comprando
          </Link>
        </div>
      </div>
    </section>
  );
}

export default OrderConfirmation;
