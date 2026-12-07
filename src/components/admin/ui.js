// Fragmentos de estilo compartilhados pelas telas de admin.

export const INPUT = 'w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-purple-500 focus:border-transparent';

const BTN = 'inline-flex items-center justify-center px-4 py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed';

export const BTN_PRIMARY = `${BTN} bg-purple-600 text-white hover:bg-purple-700`;
export const BTN_GHOST = `${BTN} border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800`;
export const BTN_DANGER = `${BTN} bg-red-600 text-white hover:bg-red-700`;

/** Rótulo e cores de cada status de pedido do contrato. */
export const STATUS = {
  aguardando_pagamento: ['Aguardando pagamento', 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300'],
  pago: ['Pago', 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300'],
  confirmado: ['Confirmado (pago)', 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300'],
  enviado: ['Enviado', 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300'],
  entregue: ['Entregue', 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300'],
  cancelado: ['Cancelado', 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300'],
  devolvido: ['Devolvido', 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300']
};

export const fmtDate = (iso) => (iso ? new Date(iso).toLocaleString('pt-BR') : '—');
