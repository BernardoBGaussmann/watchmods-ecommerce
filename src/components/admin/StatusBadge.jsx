import { STATUS } from './ui';

/** Etiqueta de status do pedido; fora do enum mostra o valor cru. */
export default function StatusBadge({ status }) {
  const [label, color] = STATUS[status] ?? [status ?? '—', 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300'];
  return <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${color}`}>{label}</span>;
}
