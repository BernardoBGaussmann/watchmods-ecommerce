import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { fetchMyOrders } from '../api.js';
import { formatPrice } from '../data/watches';
import AddressBook from '../components/AddressBook';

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

/** Minha conta - dados da sessão e histórico de pedidos do cliente. */
function Account() {
  const { user, signOut } = useAuth();
  const [orders, setOrders] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchMyOrders().then(setOrders).catch((err) => setError(err.message));
  }, []);

  // Supabase: email signup usa 'nome', Google OAuth usa 'full_name' ou 'name'
  const nome = user.user_metadata?.nome || user.user_metadata?.full_name || user.user_metadata?.name || user.email;

  return (
    <section className="min-h-screen bg-white dark:bg-gray-900 py-16 px-6">
      <div className="max-w-3xl mx-auto">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-8">Minha conta</h1>

        <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 p-6 mb-8">
          <p className="text-gray-900 dark:text-white font-medium">{nome}</p>
          <p className="text-gray-600 dark:text-gray-400">{user.email}</p>
          <button onClick={() => signOut()} className="mt-4 text-sm text-purple-600 dark:text-purple-400 hover:underline">
            Sair
          </button>
        </div>

        <AddressBook />

        <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-4">Meus pedidos</h2>

        {error && <p role="alert" className="text-red-600 dark:text-red-400">{error}</p>}
        {!error && !orders && <p className="text-gray-600 dark:text-gray-400">Carregando pedidos...</p>}
        {orders?.length === 0 && (
          <p className="text-gray-600 dark:text-gray-400">
            Você ainda não tem pedidos. <Link to="/relogios" className="text-purple-600 dark:text-purple-400 hover:underline">Ver relógios</Link>
          </p>
        )}

        {orders?.length > 0 && (
          <ul className="divide-y divide-gray-200 dark:divide-gray-700 border border-gray-200 dark:border-gray-700 rounded-2xl">
            {orders.map((order) => (
              <li key={order.pedidoId} className="flex flex-wrap items-center justify-between gap-2 p-4">
                <div>
                  <Link to={`/pedido/${order.pedidoId}`} className="font-medium text-purple-600 dark:text-purple-400 hover:underline">
                    {order.pedidoId}
                  </Link>
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    {new Date(order.criadoEm).toLocaleDateString('pt-BR')} · {order.itens} {order.itens === 1 ? 'item' : 'itens'}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-medium text-gray-900 dark:text-white">{formatPrice(order.total)}</p>
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    {statusLabel(order.status)}{order.status === 'aguardando_pagamento' ? ' (simulação)' : ''}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

export default Account;
