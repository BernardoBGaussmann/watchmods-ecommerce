import { useEffect, useState } from 'react';
import { adminRunBackup, getAdminDashboard } from '../../api.js';
import { formatPrice } from '../../data/watches';
import { BTN_GHOST, fmtDate } from '../../components/admin/ui';
import Thumb, { ThumbStack } from '../../components/admin/Thumb';

const CARDS = [
  ['aguardandoPagamento', 'Aguardando pagamento'],
  ['pagos', 'Confirmado/Pago'],
  ['canceladosOuDevolvidos', 'Cancelados/devolvidos'],
  ['estoqueBaixo', 'Estoque baixo (≤ 2)']
];

const LIST = 'divide-y divide-border rounded-[var(--radius-2xl)] border border-border';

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
  if (!data) return <p className="text-muted">Carregando visão geral...</p>;

  const pedidos = data.precisaAcao?.pedidosAguardando ?? [];
  const relogios = data.precisaAcao?.relogiosEstoqueBaixo ?? [];

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <button type="button" onClick={handleBackup} disabled={backupLoading} className={BTN_GHOST}>
          {backupLoading ? 'Gerando backup...' : 'Backup agora'}
        </button>
        {backupMsg && <p className="text-sm text-muted">{backupMsg}</p>}
      </div>
      <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {CARDS.map(([key, label]) => (
          <div key={key} className="rounded-[var(--radius-2xl)] border border-border p-4">
            <p className="text-sm text-muted">{label}</p>
            <p className="mt-1 text-3xl font-bold text-fg">{data.cards?.[key] ?? 0}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section>
          <h2 className="mb-3 text-lg font-semibold text-fg">Precisa de ação — pedidos aguardando</h2>
          <ul className={LIST}>
            {pedidos.map((pedido) => (
              <li key={pedido.pedidoId} className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm">
                <ThumbStack
                  images={pedido.images}
                  alt={`Relógios do pedido ${pedido.pedidoId}`}
                  to={`/admin/pedidos?pedido=${encodeURIComponent(pedido.pedidoId)}`}
                />
                <span className="font-medium text-fg">{pedido.pedidoId}</span>
                <span className="text-muted">{pedido.clienteNome ?? '—'}</span>
                <span className="text-fg">{formatPrice(pedido.total)}</span>
                <span className="text-muted">{fmtDate(pedido.criadoEm)}</span>
              </li>
            ))}
            {pedidos.length === 0 && <li className="p-3 text-sm text-muted">Nenhum pedido aguardando.</li>}
          </ul>
        </section>

        <section>
          <h2 className="mb-3 text-lg font-semibold text-fg">Precisa de ação — estoque baixo</h2>
          <ul className={LIST}>
            {relogios.map((watch) => (
              <li key={watch.id} className="flex items-center justify-between gap-2 p-3 text-sm">
                <div className="flex min-w-0 items-center gap-2">
                  <Thumb src={watch.imageUrl} alt={`Foto de ${watch.name}`} to={`/relogio/${watch.id}`} size="sm" />
                  <span className="truncate font-medium text-fg">{watch.name}</span>
                </div>
                <span className="text-muted">{watch.stock} em estoque</span>
              </li>
            ))}
            {relogios.length === 0 && <li className="p-3 text-sm text-muted">Nenhum relógio com estoque baixo.</li>}
          </ul>
        </section>
      </div>
    </div>
  );
}