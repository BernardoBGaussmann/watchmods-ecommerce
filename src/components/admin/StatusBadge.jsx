import { STATUS } from './ui';

/** Etiqueta de status do pedido; fora do enum mostra o valor cru. */
export default function StatusBadge({ status }) {
  const [label, color] = STATUS[status] ?? [status ?? '—', 'bg-border text-fg'];
  return <span className={`inline-block px-2 py-0.5 rounded-[var(--radius-full)] text-xs font-medium ${color}`}>{label}</span>;
}
