import { forwardRef, useId } from 'react';
import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';

interface FieldProps {
  label: string;
  error?: string;
  hint?: string;
  required?: boolean;
  className?: string;
  children: (id: string, describedBy: string | undefined) => ReactNode;
}
export function Field({ label, error, hint, required, className = '', children }: FieldProps) {
  const id = useId();
  const dId = error || hint ? `${id}-d` : undefined;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-ink-700">
        {label}
        {required && <span className="ml-0.5 text-danger-500" aria-hidden> *</span>}
      </label>
      {children(id, dId)}
      {error ? (
        <p id={dId} role="alert" className="mt-1.5 text-xs font-medium text-danger-700">{error}</p>
      ) : hint ? (
        <p id={dId} className="mt-1.5 text-xs text-ink-500">{hint}</p>
      ) : null}
    </div>
  );
}

type BaseProps = { label: string; error?: string; hint?: string; wrapperClassName?: string };

export const Input = forwardRef<HTMLInputElement, BaseProps & InputHTMLAttributes<HTMLInputElement>>(function Input(
  { label, error, hint, wrapperClassName, className = '', required, ...rest }, ref,
) {
  return (
    <Field label={label} error={error} hint={hint} required={required} className={wrapperClassName}>
      {(id, d) => <input ref={ref} id={id} aria-invalid={!!error} aria-describedby={d} required={required} className={`input ${error ? 'input-error' : ''} ${className}`} {...rest} />}
    </Field>
  );
});

export function Textarea({ label, error, hint, wrapperClassName, className = '', required, ...rest }: BaseProps & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <Field label={label} error={error} hint={hint} required={required} className={wrapperClassName}>
      {(id, d) => <textarea id={id} aria-invalid={!!error} aria-describedby={d} rows={4} className={`input resize-y ${error ? 'input-error' : ''} ${className}`} {...rest} />}
    </Field>
  );
}

export function Select({ label, error, hint, wrapperClassName, className = '', required, children, ...rest }: BaseProps & SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <Field label={label} error={error} hint={hint} required={required} className={wrapperClassName}>
      {(id, d) => <select id={id} aria-invalid={!!error} aria-describedby={d} className={`input ${error ? 'input-error' : ''} ${className}`} {...rest}>{children}</select>}
    </Field>
  );
}

export function Checkbox({ label, checked, onChange, error }: { label: ReactNode; checked: boolean; onChange: (v: boolean) => void; error?: string }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="flex cursor-pointer items-start gap-2.5 text-sm text-ink-700">
        <input id={id} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 h-4 w-4 rounded border-ink-300 text-brand-600 focus:ring-brand-500" />
        <span>{label}</span>
      </label>
      {error && <p role="alert" className="mt-1.5 text-xs font-medium text-danger-700">{error}</p>}
    </div>
  );
}

/** Chips selecionáveis (categorias, disponibilidade). */
export function ChipSelect<T extends string>({ options, value, onChange, label, error }: { options: { value: T; label: string }[]; value: T[]; onChange: (v: T[]) => void; label: string; error?: string }) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-medium text-ink-700">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => {
          const on = value.includes(o.value);
          return (
            <button
              type="button" key={o.value} aria-pressed={on}
              onClick={() => onChange(on ? value.filter((v) => v !== o.value) : [...value, o.value])}
              className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${on ? 'border-brand-600 bg-brand-600 text-white' : 'border-ink-200 bg-white text-ink-700 hover:border-brand-400'}`}
            >
              {o.label}
            </button>
          );
        })}
      </div>
      {error && <p role="alert" className="mt-1.5 text-xs font-medium text-danger-700">{error}</p>}
    </fieldset>
  );
}

/** Campo de lista de tags (habilidades). Enter ou vírgula adiciona. */
export function TagInput({ label, value, onChange, error, placeholder }: { label: string; value: string[]; onChange: (v: string[]) => void; error?: string; placeholder?: string }) {
  const add = (raw: string) => {
    const items = raw.split(',').map((s) => s.trim()).filter(Boolean);
    if (!items.length) return;
    onChange(Array.from(new Set([...value, ...items])).slice(0, 20));
  };
  return (
    <Field label={label} error={error} hint="Digite e pressione Enter para adicionar.">
      {(id, d) => (
        <div className={`rounded-xl border bg-white p-2 ${error ? 'border-danger-500' : 'border-ink-200'} focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-200`}>
          <div className="flex flex-wrap gap-1.5">
            {value.map((t) => (
              <span key={t} className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-700">
                {t}
                <button type="button" aria-label={`Remover ${t}`} onClick={() => onChange(value.filter((x) => x !== t))} className="text-brand-500 hover:text-danger-500">×</button>
              </span>
            ))}
            <input
              id={id} aria-describedby={d} placeholder={placeholder}
              className="min-w-[8rem] flex-1 border-0 bg-transparent px-1.5 py-1 text-sm outline-none placeholder:text-ink-300 focus:ring-0"
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ',') {
                  e.preventDefault();
                  add((e.target as HTMLInputElement).value);
                  (e.target as HTMLInputElement).value = '';
                }
              }}
              onBlur={(e) => { add(e.target.value); e.target.value = ''; }}
            />
          </div>
        </div>
      )}
    </Field>
  );
}
