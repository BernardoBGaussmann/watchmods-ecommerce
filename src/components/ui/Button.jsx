import { forwardRef } from 'react';

/**
 * Button — Design System WatchModsBR
 * 6 estados: default, hover, active(press), focus-visible, disabled, loading
 * Tokens via CSS variables — respeita prefers-reduced-motion
 * Acessível: aria-busy, aria-disabled, min-h-[44px] touch target
 */
const variants = {
  primary: `
    bg-[var(--color-primary)] text-[var(--color-primary-foreground)]
    hover:bg-[var(--color-primary-hover)]
    active:bg-[var(--color-primary-hover)]
    border border-transparent
  `,
  secondary: `
    bg-transparent text-[var(--color-primary)] border border-[var(--color-primary)]
    hover:bg-[var(--color-primary)] hover:text-[var(--color-primary-foreground)]
    active:bg-[var(--color-primary-hover)] active:text-[var(--color-primary-foreground)]
  `,
  ghost: `
    bg-transparent text-[var(--color-fg)]
    hover:bg-[var(--color-muted)] hover:bg-opacity-10
    active:bg-[var(--color-muted)] active:bg-opacity-20
    border border-transparent
  `,
  destructive: `
    bg-[var(--color-destructive)] text-[var(--color-destructive-foreground)]
    hover:brightness-90
    active:brightness-110
    border border-transparent
  `,
  outline: `
    bg-transparent text-[var(--color-fg)] border border-[var(--color-border)]
    hover:bg-[var(--color-muted)] hover:bg-opacity-10
    active:bg-[var(--color-muted)] active:bg-opacity-20
  `,
};

const sizes = {
  sm: 'px-3 py-1.5 text-sm gap-1.5 min-h-[40px]',
  md: 'px-4 py-2 text-base gap-2 min-h-[44px]',
  lg: 'px-6 py-3 text-lg gap-2.5 min-h-[48px]',
};

const baseStyles = `
  inline-flex items-center justify-center
  font-medium
  rounded-[var(--radius-md)]
  transition-colors duration-[var(--transition-base)] ease-[var(--easing-out)]
  disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none
  focus-visible:outline-none
  focus-visible:ring-[var(--focus-ring-width)]
  focus-visible:ring-[var(--color-ring)]
  focus-visible:ring-offset-[var(--focus-ring-offset)]
  focus-visible:ring-offset-[var(--color-bg)]
  min-h-[44px]
  cursor-pointer
`;

// Press state (reduced-motion é tratado globalmente em index.css)
const pressStyles = 'active:scale-[0.98]';

// Hover elevation (respects prefers-reduced-motion via global @media)
const hoverStyles = 'hover:scale-[1.02] hover:shadow-md transition-transform duration-[var(--transition-fast)] ease-[var(--easing-out)]';

export const Button = forwardRef(function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  children,
  className = '',
  'aria-label': ariaLabel,
  ...props
}, ref) {
  const isDisabled = disabled || loading;

  return (
    <button
      ref={ref}
      type="button"
      disabled={isDisabled}
      aria-busy={loading}
      aria-disabled={isDisabled}
      aria-label={ariaLabel}
      className={`${baseStyles} ${pressStyles} ${hoverStyles} ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    >
      {loading && (
        <svg
          className="animate-spin h-4 w-4 sm:h-5 sm:w-5"
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <circle
            className="opacity-25"
            cx="12"
            cy="12"
            r="10"
            stroke="currentColor"
            strokeWidth="4"
          />
          <path
            className="opacity-75"
            fill="currentColor"
            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
          />
        </svg>
      )}
      {!loading && children}
    </button>
  );
});

Button.displayName = 'Button';

export default Button;