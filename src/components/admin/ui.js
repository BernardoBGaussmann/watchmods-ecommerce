// Fragmentos de estilo compartilhados pelas telas de admin.

export const INPUT = 'w-full px-3 py-2.5 rounded-lg border border-muted/50 bg-card text-fg placeholder:text-muted/50 focus:ring-2 focus:ring-primary focus:border-primary focus:bg-card transition-colors';

const BTN = 'inline-flex items-center justify-center px-4 py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer';

const HOVER_ELEVATION = 'hover:scale-[1.02] hover:shadow-md transition-transform duration-[var(--transition-fast)] ease-[var(--easing-out)]';

export const BTN_PRIMARY = `${BTN} ${HOVER_ELEVATION} bg-primary text-primary-foreground hover:bg-primary-hover`;
export const BTN_GHOST = `${BTN} ${HOVER_ELEVATION} border border-border text-fg hover:bg-primary/10`;
export const BTN_DANGER = `${BTN} ${HOVER_ELEVATION} bg-destructive text-destructive-foreground hover:bg-destructive/90`;

/** Rótulo e cores de cada status de pedido do contrato. */
export const STATUS = {
  aguardando_pagamento: ['Aguardando pagamento', 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300'],
  pago: ['Pago', 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300'],
  confirmado: ['Confirmado (pago)', 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300'],
  enviado: ['Enviado', 'bg-primary text-primary-foreground'],
  entregue: ['Entregue', 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300'],
  cancelado: ['Cancelado', 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300'],
  devolvido: ['Devolvido', 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300']
};

export const fmtDate = (iso) => (iso ? new Date(iso).toLocaleString('pt-BR') : '—');
