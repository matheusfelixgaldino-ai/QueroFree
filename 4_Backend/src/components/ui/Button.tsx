import { Link } from 'react-router-dom';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Loader2 } from 'lucide-react';

type Variant = 'primary' | 'accent' | 'secondary' | 'ghost' | 'danger' | 'dangerSoft';
type Size = 'sm' | 'md' | 'lg';

const variants: Record<Variant, string> = {
  primary: 'bg-brand-600 text-white hover:bg-brand-700 shadow-sm',
  accent: 'bg-signal-400 text-ink hover:bg-signal-300 shadow-sm',
  secondary: 'border border-ink-200 bg-white text-ink hover:border-ink-300 hover:bg-paper-50',
  ghost: 'text-ink-700 hover:bg-ink-100',
  danger: 'bg-danger-500 text-white hover:bg-danger-700',
  dangerSoft: 'border border-danger-500/30 bg-danger-50 text-danger-700 hover:bg-danger-500/10',
};
const sizes: Record<Size, string> = {
  sm: 'h-8 gap-1.5 rounded-lg px-3 text-xs',
  md: 'h-10 gap-2 rounded-xl px-4 text-sm',
  lg: 'h-12 gap-2 rounded-xl px-6 text-base',
};

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  to?: string;
  state?: unknown;
  icon?: ReactNode;
  block?: boolean;
}

export function Button({ variant = 'primary', size = 'md', loading, to, state, icon, block, className = '', children, disabled, ...rest }: Props) {
  const cls = `inline-flex select-none items-center justify-center whitespace-nowrap font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${variants[variant]} ${sizes[size]} ${block ? 'w-full' : ''} ${className}`;
  if (to && !disabled) {
    return (
      <Link to={to} state={state} className={cls}>
        {icon}
        {children}
      </Link>
    );
  }
  return (
    <button className={cls} disabled={disabled || loading} {...rest}>
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : icon}
      {children}
    </button>
  );
}
