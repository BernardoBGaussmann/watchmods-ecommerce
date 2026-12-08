const variants = {
  bronze: 'bg-[var(--color-primary)] text-[var(--color-primary-foreground)]',
  sage: 'bg-[var(--color-accent-sage)] text-[var(--color-accent-sage-foreground)]',
  sand: 'bg-[var(--color-accent-sand)] text-[var(--color-accent-sand-foreground)]',
  neutral: 'bg-[var(--color-border)] text-[var(--color-fg)]',
};

export function Badge({ variant = 'bronze', children, className = '' }) {
  return (
    <span
      className={`inline-flex items-center px-2.5 py-1 text-xs font-medium rounded-[var(--radius-full)] ${variants[variant] || variants.bronze} ${className}`}
    >
      {children}
    </span>
  );
}

export default Badge;
