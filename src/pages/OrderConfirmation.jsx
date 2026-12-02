import { useState, useEffect, useMemo } from 'react';
import { Link, useParams, useLocation } from 'react-router-dom';
import { fetchOrder } from '../api.js';
import { formatPrice } from '../data/watches';
import { useAuth } from '../lib/auth';

const inputClass = 'w-full px-4 py-3 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-colors';

/**
 * OrderConfirmation - Comprovante do pedido em URL própria (/pedido/:id)
 * O e-mail é obrigatório (não é guardado no navegador) e o state da navegação só evita redigitar.
 */
function OrderConfirmation() {
  const { id } = useParams();
  const { user, loading: authLoading } = useAuth();
  const initialEmail = useLocation().state?.email || '';
  const [email, setEmail] = useState(initialEmail);
  const [query, setQuery] = useState(initialEmail ? { id, email: initialEmail } : null);
  // Resultado da última busca: key identifica pedido+e-mail, status 200 | 404 | 'network'
  const [result, setResult] = useState({ key: null, order: null, status: null });
  // Cliente logado vê o pedido pelo token, sem digitar e-mail
  const activeQuery = useMemo(() => query || (user ? { id, email: '' } : null), [query, user, id]);
  const key = activeQuery ? `${activeQuery.id}|${activeQuery.email}` : null;
  const loading = authLoading || Boolean(activeQuery && result.key !== key);

  useEffect(() => {
    if (!activeQuery) return;
    const currentKey = `${activeQuery.id}|${activeQuery.email}`;
    fetchOrder(activeQuery.id, activeQuery.email)
      .then((order) => setResult({ key: currentKey, order, status: 200 }))
      .catch((err) => setResult({ key: currentKey, order: null, status: err.status ?? 'network' }));
  }, [activeQuery]);

  const search = (e) => {
    e.preventDefault();
    const value = email.trim();
    if (value) setQuery({ id, email: value });
  };

  // Sem busca ainda: pede o e-mail do pedido
  if (!activeQuery && !loading) {
    return (
      <section className="min-h-screen bg-white dark:bg-gray-900 py-16 px-6">
        <div className="max-w-md mx-auto">
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">Consulta de pedido</h1>
          <p className="text-gray-600 dark:text-gray-400 mb-8">
            Informe o e-mail usado no pedido para ver o comprovante.
          </p>
          <form onSubmit={search} className="space-y-4">
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                E-mail do pedido
              </label>
              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={inputClass}
                placeholder="joao@email.com"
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

  // 404 também cobre e-mail que não confere (o backend não enumera pedidos)
  if (result.status === 404) {
    return (
      <section className="min-h-screen flex items-center justify-center bg-white dark:bg-gray-900 px-6">
        <div className="text-center max-w-md" role="alert">
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-4">Pedido não encontrado</h1>
          <p className="text-gray-600 dark:text-gray-400 mb-8">
            {user
              ? 'Este pedido não está na sua conta.'
              : 'Confira o número do pedido e o e-mail informado. Esse e-mail não confere com o pedido.'}
          </p>
          {user ? (
            <Link to="/minha-conta" className="inline-block px-6 py-3 bg-purple-600 text-white font-medium rounded-lg hover:bg-purple-700 transition-colors">
              Ver meus pedidos
            </Link>
          ) : (
            <button onClick={() => setQuery(null)} className="px-6 py-3 bg-purple-600 text-white font-medium rounded-lg hover:bg-purple-700 transition-colors">
              Tentar outro e-mail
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
          <button onClick={() => setQuery({ ...query })} className="px-6 py-3 bg-purple-600 text-white font-medium rounded-lg hover:bg-purple-700 transition-colors">
            Tentar novamente
          </button>
        </div>
      </section>
    );
  }

  const order = result.order;
  const parcelamento = order.parcelamento;

  return (
    <section className="min-h-screen bg-white dark:bg-gray-900 py-16 px-6">
      <div className="max-w-2xl mx-auto">
        <div className="text-center mb-8">
          <div className="w-16 h-16 mx-auto bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center mb-4 text-3xl text-green-700 dark:text-green-300">✓</div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">Pedido confirmado</h1>
          <p className="text-gray-600 dark:text-gray-400">
            Pedido <strong>{order.pedidoId}</strong> — {new Date(order.criadoEm).toLocaleString('pt-BR')}
          </p>
        </div>

        <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 p-6 space-y-4">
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
              <span>Total</span>
              <span>{formatPrice(order.total)}</span>
            </div>
            {parcelamento?.metodo === 'credito' ? (
              <p className="text-gray-600 dark:text-gray-400">
                {parcelamento.parcelas}x de {formatPrice(parcelamento.valorParcela)} no cartão
                {parcelamento.valorUltimaParcela !== parcelamento.valorParcela && ` (última de ${formatPrice(parcelamento.valorUltimaParcela)})`}
              </p>
            ) : (
              <p className="text-gray-600 dark:text-gray-400">Pix — sem juros</p>
            )}
          </div>

          <div className="border-t border-gray-200 dark:border-gray-700 pt-4 text-sm text-gray-600 dark:text-gray-400">
            <p>Cliente: <strong>{order.cliente?.nome}</strong></p>
            {order.endereco && <p>Entrega: {order.endereco.cidade}/{order.endereco.estado}</p>}
          </div>
        </div>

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
