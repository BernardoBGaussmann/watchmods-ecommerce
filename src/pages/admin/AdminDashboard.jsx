import { useEffect, useState } from 'react';
import { adminRunBackup, getAdminDashboard } from '../../api.js';
import { formatPrice } from '../../data/watches';
import { BTN_GHOST, fmtDate } from '../../components/admin/ui';

const CARDS = [
  ['aguardandoPagamento', 'Aguardando pagamento'],
  ['pagos', 'Confirmado/Pago'],
  ['canceladosOuDevolvidos', 'Cancelados/devolvidos'],
  ['estoqueBaixo', 'Estoque baixo (≤ 2)']
];

const LIST = 'divide-y divide-gray-200 dark:divide-gray-700 rounded-2xl border border-gray-200 dark:border-gray-700';

/** Visão geral: cards operacionais e listas do que precisa de ação. */
export default function AdminDashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [backupMsg, setBackupMsg] = useState('');
  const [backupLoading, setBackupLoading] = useState(false);

  useEffect(() => {
    let alive = true;
    getAdminDashboard()
      .then((result) => { if (alive) { setData(result); setError(null); } })
      .catch((err) => { if (alive) setError(err.message); });
    return () => { alive = false; };
  }, []);

  async function handleBackup() {
    setBackupLoading(true);
    setBackupMsg('');
    try {
      const result = await adminRunBackup();
      setBackupMsg(`Backup enviado (${result.generatedAt?.slice(0, 10) || 'ok'}).`);
    } catch (err) {
      setBackupMsg(`Falha no backup: ${err.message}`);
    } finally {
      setBackupLoading(false);
    }
  }

  if (error) return <p role="alert" className="text-red-600 dark:text-red-400">{error}</p>;
  if (!data) return <p className="text-gray-600 dark:text-gray-400">Carregando visão geral...</p>;

  const pedidos = data.precisaAcao?.pedidosAguardando ?? [];
  const relogios = data.precisaAcao?.relogiosEstoqueBaixo ?? [];

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <button type="button" onClick={handleBackup} disabled={backupLoading} className={BTN_GHOST}>
          {backupLoading ? 'Gerando backup...' : 'Backup agora'}
        </button>
        {backupMsg && <p className="text-sm text-gray-600 dark:text-gray-400">{backupMsg}</p>}
      </div>
      <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {CARDS.map(([key, label]) => (
          <div key={key} className="rounded-2xl border border-gray-200 dark:border-gray-700 p-4">
            <p className="text-sm text-gray-600 dark:text-gray-400">{label}</p>
            <p className="mt-1 text-3xl font-bold text-gray-900 dark:text-white">{data.cards?.[key] ?? 0}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section>
          <h2 className="mb-3 text-lg font-semibold text-gray-900 dark:text-white">Precisa de ação — pedidos aguardando</h2>
          <ul className={LIST}>
            {pedidos.map((pedido) => (
              <li key={pedido.pedidoId} className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm">
                <span className="font-medium text-gray-900 dark:text-white">{pedido.pedidoId}</span>
                <span className="text-gray-600 dark:text-gray-400">{pedido.clienteNome ?? '—'}</span>
                <span className="text-gray-800 dark:text-gray-200">{formatPrice(pedido.total)}</span>
                <span className="text-gray-500 dark:text-gray-400">{fmtDate(pedido.criadoEm)}</span>
              </li>
            ))}
            {pedidos.length === 0 && <li className="p-3 text-sm text-gray-500 dark:text-gray-400">Nenhum pedido aguardando.</li>}
          </ul>
        </section>

        <section>
          <h2 className="mb-3 text-lg font-semibold text-gray-900 dark:text-white">Precisa de ação — estoque baixo</h2>
          <ul className={LIST}>
            {relogios.map((watch) => (
              <li key={watch.id} className="flex items-center justify-between gap-2 p-3 text-sm">
                <span className="font-medium text-gray-900 dark:text-white">{watch.name}</span>
                <span className="text-gray-600 dark:text-gray-400">{watch.stock} em estoque</span>
              </li>
            ))}
            {relogios.length === 0 && <li className="p-3 text-sm text-gray-500 dark:text-gray-400">Nenhum relógio com estoque baixo.</li>}
          </ul>
        </section>
      </div>
    </div>
  );
}
