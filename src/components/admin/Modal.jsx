import { useEffect } from 'react';
import { BTN_GHOST } from './ui';

/** Diálogo central; fecha com Esc, no botão ou no clique fora. `wide` para conteúdo longo (rola por dentro). */
export default function Modal({ title, onClose, children, wide = false }) {
  useEffect(() => {
    const onKey = (event) => event.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onMouseDown={onClose} role="presentation">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`w-full ${wide ? 'max-w-4xl max-h-[88vh] overflow-y-auto' : 'max-w-lg'} rounded-[var(--radius-2xl)] border border-border bg-card p-6`}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 className="text-lg font-semibold text-fg">{title}</h2>
          <button type="button" onClick={onClose} className={BTN_GHOST} aria-label="Fechar">Fechar</button>
        </div>
        {children}
      </div>
    </div>
  );
}
