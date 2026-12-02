import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, Star, X } from 'lucide-react';
import type { Tone } from '../../data/constants';
import { initials } from '../../utils/format';
import { Button } from './Button';

const tones: Record<Tone, string> = {
  ok: 'bg-ok-50 text-ok-700 ring-ok-500/20',
  warn: 'bg-warn-50 text-warn-700 ring-warn-500/25',
  danger: 'bg-danger-50 text-danger-700 ring-danger-500/20',
  brand: 'bg-brand-50 text-brand-700 ring-brand-500/20',
  ink: 'bg-ink text-white ring-ink/10',
  muted: 'bg-ink-100 text-ink-500 ring-ink-300/30',
};
export function Badge({ tone = 'muted', children, className = '' }: { tone?: Tone; children: ReactNode; className?: string }) {
  return <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${tones[tone]} ${className}`}>{children}</span>;
}

export function Spinner({ label = 'Carregando…' }: { label?: string }) {
  return (
    <div role="status" className="flex items-center justify-center gap-2 py-16 text-sm text-ink-500">
      <Loader2 className="h-5 w-5 animate-spin text-brand-600" /> {label}
    </div>
  );
}

export function EmptyState({ icon, title, text, action }: { icon?: ReactNode; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-ink-200 bg-white px-6 py-12 text-center">
      {icon && <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">{icon}</div>}
      <h3 className="text-lg font-semibold">{title}</h3>
      {text && <p className="mt-1.5 max-w-md text-sm text-ink-500">{text}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

const avatarColors = ['bg-brand-100 text-brand-800', 'bg-signal-100 text-signal-700', 'bg-ok-50 text-ok-700', 'bg-danger-50 text-danger-700', 'bg-ink-100 text-ink-700'];
export function Avatar({ name, photo, size = 40 }: { name: string; photo?: string; size?: number }) {
  const color = avatarColors[(name.charCodeAt(0) + name.length) % avatarColors.length];
  const style = { width: size, height: size, fontSize: size * 0.38 };
  if (photo) return <img src={photo} alt={name} style={style} className="shrink-0 rounded-full object-cover" />;
  return <span style={style} aria-hidden className={`inline-flex shrink-0 items-center justify-center rounded-full font-display font-bold ${color}`}>{initials(name)}</span>;
}

/** Estrelas somente leitura, com preenchimento parcial. */
export function Stars({ value, size = 16 }: { value: number; size?: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" role="img" aria-label={`${value.toFixed(1).replace('.', ',')} de 5 estrelas`}>
      {[0, 1, 2, 3, 4].map((i) => {
        const fill = Math.max(0, Math.min(1, value - i));
        return (
          <span key={i} className="relative inline-block" style={{ width: size, height: size }}>
            <Star width={size} height={size} className="absolute inset-0 text-ink-200" fill="currentColor" strokeWidth={0} />
            <span className="absolute inset-0 overflow-hidden" style={{ width: `${fill * 100}%` }}>
              <Star width={size} height={size} className="text-signal-400" fill="currentColor" strokeWidth={0} />
            </span>
          </span>
        );
      })}
    </span>
  );
}

export function StarInput({ value, onChange, label }: { value: number; onChange: (n: number) => void; label: string }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2">
      <span className="text-sm font-medium text-ink-700">{label}</span>
      <div role="radiogroup" aria-label={label} className="flex gap-0.5">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n} ${n === 1 ? 'estrela' : 'estrelas'}`} onClick={() => onChange(n)} className="rounded p-0.5">
            <Star className={`h-7 w-7 transition ${n <= value ? 'text-signal-400' : 'text-ink-200 hover:text-signal-300'}`} fill="currentColor" strokeWidth={0} />
          </button>
        ))}
      </div>
    </div>
  );
}

export function ReputationBadge({ average, count }: { average: number; count: number }) {
  if (!count) return <span className="text-xs text-ink-400">Sem avaliações ainda</span>;
  return (
    <span className="inline-flex items-center gap-1.5 text-sm">
      <Stars value={average} size={14} />
      <strong className="font-semibold">{average.toFixed(1).replace('.', ',')}</strong>
      <span className="text-ink-400">({count})</span>
    </span>
  );
}

export function Modal({ open, onClose, title, children, footer, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    ref.current?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50 p-0 backdrop-blur-[2px] sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} className={`qf-pop flex max-h-[92vh] w-full flex-col rounded-t-3xl bg-white shadow-pop outline-none sm:rounded-2xl ${wide ? 'sm:max-w-2xl' : 'sm:max-w-md'}`}>
        <div className="flex items-center justify-between border-b border-ink-100 px-5 py-4">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button onClick={onClose} aria-label="Fechar" className="rounded-lg p-1.5 text-ink-400 hover:bg-ink-100 hover:text-ink"><X className="h-5 w-5" /></button>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-ink-100 px-5 py-3.5">{footer}</div>}
      </div>
    </div>
  );
}

export function ConfirmDialog({ open, title, message, confirmLabel = 'Confirmar', tone = 'primary', loading, onConfirm, onCancel, children }: {
  open: boolean; title: string; message?: ReactNode; confirmLabel?: string; tone?: 'primary' | 'danger'; loading?: boolean; onConfirm: () => void; onCancel: () => void; children?: ReactNode;
}) {
  return (
    <Modal open={open} onClose={onCancel} title={title}
      footer={<><Button variant="secondary" onClick={onCancel}>Voltar</Button><Button variant={tone === 'danger' ? 'danger' : 'primary'} loading={loading} onClick={onConfirm}>{confirmLabel}</Button></>}>
      {message && <p className="text-sm text-ink-700">{message}</p>}
      {children}
    </Modal>
  );
}

export function PageHeader({ title, subtitle, actions, back }: { title: string; subtitle?: ReactNode; actions?: ReactNode; back?: { to: string; label: string } }) {
  return (
    <div className="mb-6">
      {back && <Link to={back.to} className="mb-2 inline-block text-sm font-medium text-brand-600 hover:underline">← {back.label}</Link>}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold sm:text-3xl">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-ink-500">{subtitle}</p>}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
    </div>
  );
}

export function StatCard({ label, value, icon, tone = 'brand', to }: { label: string; value: ReactNode; icon: ReactNode; tone?: 'brand' | 'signal' | 'ok' | 'danger'; to?: string }) {
  const t = { brand: 'bg-brand-50 text-brand-600', signal: 'bg-signal-50 text-signal-700', ok: 'bg-ok-50 text-ok-700', danger: 'bg-danger-50 text-danger-700' }[tone];
  const body = (
    <div className={`card flex items-center gap-4 p-4 ${to ? 'transition hover:-translate-y-0.5 hover:shadow-pop' : ''}`}>
      <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${t}`}>{icon}</span>
      <div className="min-w-0">
        <p className="font-display text-2xl font-bold leading-none">{value}</p>
        <p className="mt-1 truncate text-xs text-ink-500">{label}</p>
      </div>
    </div>
  );
  return to ? <Link to={to}>{body}</Link> : body;
}

export function Section({ title, action, children, className = '' }: { title: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={className}>
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: { value: T; label: string; count?: number }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div role="tablist" className="mb-5 flex gap-1 overflow-x-auto rounded-xl bg-ink-100 p-1">
      {tabs.map((t) => (
        <button key={t.value} role="tab" aria-selected={value === t.value} onClick={() => onChange(t.value)}
          className={`flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-2 text-sm font-semibold transition ${value === t.value ? 'bg-white text-ink shadow-sm' : 'text-ink-500 hover:text-ink'}`}>
          {t.label}
          {t.count !== undefined && <span className="rounded-full bg-ink-100 px-1.5 text-xs text-ink-500">{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function BarList({ data, max }: { data: { label: string; value: number; color?: string }[]; max?: number }) {
  const m = max ?? Math.max(1, ...data.map((d) => d.value));
  if (!data.length) return <p className="text-sm text-ink-400">Sem dados.</p>;
  return (
    <ul className="space-y-3">
      {data.map((d) => (
        <li key={d.label}>
          <div className="mb-1 flex justify-between text-xs"><span className="font-medium text-ink-700">{d.label}</span><span className="font-semibold">{d.value}</span></div>
          <div className="h-2.5 overflow-hidden rounded-full bg-ink-100"><div className="h-full rounded-full" style={{ width: `${(d.value / m) * 100}%`, background: d.color ?? '#2F47E0' }} /></div>
        </li>
      ))}
    </ul>
  );
}

export function Donut({ data, size = 140 }: { data: { label: string; value: number; color: string }[]; size?: number }) {
  const total = data.reduce((s, d) => s + d.value, 0);
  const r = 52, c = 2 * Math.PI * r;
  let offset = 0;
  return (
    <div className="flex flex-wrap items-center gap-5">
      <svg width={size} height={size} viewBox="0 0 140 140" role="img" aria-label={data.map((d) => `${d.label}: ${d.value}`).join(', ')}>
        <circle cx="70" cy="70" r={r} fill="none" stroke="#E8EBF4" strokeWidth="18" />
        {total > 0 && data.map((d) => {
          const len = (d.value / total) * c;
          const el = <circle key={d.label} cx="70" cy="70" r={r} fill="none" stroke={d.color} strokeWidth="18" strokeDasharray={`${len} ${c - len}`} strokeDashoffset={-offset} transform="rotate(-90 70 70)" />;
          offset += len;
          return el;
        })}
        <text x="70" y="68" textAnchor="middle" className="fill-ink font-display text-2xl font-bold">{total}</text>
        <text x="70" y="86" textAnchor="middle" className="fill-ink-500 text-[10px]">total</text>
      </svg>
      <ul className="space-y-1.5 text-sm">
        {data.map((d) => (
          <li key={d.label} className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full" style={{ background: d.color }} />{d.label} <strong>{d.value}</strong></li>
        ))}
      </ul>
    </div>
  );
}

export function InfoRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 py-2.5 sm:flex-row sm:gap-4">
      <dt className="w-44 shrink-0 text-sm text-ink-500">{label}</dt>
      <dd className="min-w-0 text-sm font-medium">{children}</dd>
    </div>
  );
}
