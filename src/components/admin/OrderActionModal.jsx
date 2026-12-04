import { useState } from 'react';
import { adminCancelOrder, adminPayOrder, adminReturnOrder } from '../../api.js';
import { formatPrice } from '../../data/watches';
import Modal from './Modal';
import { BTN_GHOST, BTN_PRIMARY, INPUT } from './ui';

const TITLES = { pagar: 'Marcar como pago', cancelar: 'Cancelar pedido', devolver: 'Registrar devolução' };

/** Modal com as perguntas e o motivo obrigatório definidos no contrato. */
export default function OrderActionModal({ type, order, onClose, onSuccess }) {
  const [motivo, setMotivo] = useState('');
  const [enviado, setEnviado] = useState(true);  // cancelar: "ainda não foi enviado?" (padrão Sim)
  const [venda, setVenda] = useState(false);     // devolver: "voltou em condições de venda?" (padrão Não)
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  const bloqueado = type === 'cancelar' && !enviado;

  const submit = async (event) => {
    event.preventDefault();
    if (type !== 'pagar' && motivo.trim().length < 3) { setError('Informe o motivo (mín. 3 caracteres).'); return; }
    setSaving(true);
    setError(null);
    try {
      const result =
        type === 'pagar' ? await adminPayOrder(order.pedidoId)
        : type === 'cancelar' ? await adminCancelOrder(order.pedidoId, { motivo: motivo.trim(), devolverEstoque: true })
        : await adminReturnOrder(order.pedidoId, { motivo: motivo.trim(), voltarAoEstoque: venda });
      onSuccess(result);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title={TITLES[type]} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm text-gray-600 dark:text-gray-400">
          Pedido <strong className="text-gray-900 dark:text-white">{order.pedidoId}</strong>
          {order.total != null && ` — ${formatPrice(order.total)}`}
        </p>

        {type === 'pagar' && <p className="text-gray-700 dark:text-gray-300">Confirmar o pagamento deste pedido?</p>}

        {type === 'cancelar' && (
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium text-gray-700 dark:text-gray-300">O relógio ainda não foi enviado?</legend>
            {[[true, 'Sim'], [false, 'Não']].map(([value, label]) => (
              <label key={label} className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
                <input type="radio" name="enviado" checked={enviado === value} onChange={() => setEnviado(value)} />
                {label}
              </label>
            ))}
            {!enviado && (
              <p className="text-sm text-amber-700 dark:text-amber-300">
                Se já foi enviado, feche este modal e use "Registrar devolução".
              </p>
            )}
          </fieldset>
        )}

        {type === 'devolver' && (
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium text-gray-700 dark:text-gray-300">O relógio voltou em condições de venda?</legend>
            {[[false, 'Não'], [true, 'Sim']].map(([value, label]) => (
              <label key={label} className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
                <input type="radio" name="venda" checked={venda === value} onChange={() => setVenda(value)} />
                {label}
              </label>
            ))}
          </fieldset>
        )}

        {type !== 'pagar' && (
          <div>
            <label htmlFor="motivo" className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300">Motivo *</label>
            <textarea id="motivo" value={motivo} onChange={(event) => setMotivo(event.target.value)} rows={3} className={INPUT} required />
          </div>
        )}

        {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}

        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={BTN_GHOST}>Voltar</button>
          <button type="submit" disabled={saving || bloqueado} className={BTN_PRIMARY}>
            {saving ? 'Salvando...' : TITLES[type]}
          </button>
        </div>
      </form>
    </Modal>
  );
}
