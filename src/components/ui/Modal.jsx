import { useEffect, useRef } from 'react';

export function Modal({ isOpen, onClose, children, className = '' }) {
  const closeRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    closeRef.current?.focus();
    const onKey = (e) => { if (e.key === 'Escape') onClose?.(); };
    document.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[var(--z-modal)] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <button
        type="button"
        aria-label="Fechar"
        className="absolute inset-0 bg-black/60 cursor-default"
        onClick={onClose}
      />
      <div className={`relative w-full max-w-lg bg-[var(--color-card)] rounded-[var(--radius-lg)] shadow-[var(--shadow-xl)] p-4 animate-scale-in ${className}`}>
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label="Fechar modal"
          className="absolute top-3 right-3 z-10 inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-[var(--radius-full)] bg-[var(--color-fg)]/10 hover:bg-[var(--color-fg)]/20 transition-colors"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
        {children}
      </div>
    </div>
  );
}

export default Modal;
