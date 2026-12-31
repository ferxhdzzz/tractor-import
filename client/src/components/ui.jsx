import { LoaderCircle, X } from 'lucide-react';
import { useEffect, useId, useRef } from 'react';
import { alertOpen } from '../lib/alerts.js';
import { amountText, money, parseAmount } from '../lib/format.js';
 
export const cx = (...c) => c.filter(Boolean).join(' ');
 
const VARIANTS = {
  primary: 'bg-field text-white shadow-sm hover:bg-field-dark',
  dark: 'bg-forest text-white shadow-card hover:bg-forest-dark',
  secondary: 'border border-[#c3ccd3] bg-white text-ink hover:bg-mint',
  ghost: 'text-ink hover:bg-mint',
};
export function Button({ variant = 'primary', icon: Icon, busy, className, children, type = 'button', ...rest }) {
  return (
    <button
      type={type}
      disabled={busy || rest.disabled}
      {...rest}
      className={cx('inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-5 text-base font-semibold whitespace-nowrap transition-colors disabled:opacity-60', VARIANTS[variant], className)}
    >
      {busy ? <LoaderCircle className="size-4 animate-spin" aria-hidden /> : Icon && <Icon className="size-4 shrink-0" aria-hidden />}
      {children}
    </button>
  );
}
 
export function IconButton({ label, icon: Icon, className, ...rest }) {
  return (
    <button type="button" aria-label={label} title={label} {...rest} className={cx('grid size-11 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-mint hover:text-ink sm:size-9', className)}>
      <Icon className="size-[18px]" aria-hidden />
    </button>
  );
}
 
export function Field({ label, required, error, hint, className, children }) {
  const id = useId();
  const note = error || hint;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1 block text-base">
        {label}{required && <span className="text-danger" aria-hidden> *</span>}
      </label>
      {children({ id, 'aria-invalid': !!error, 'aria-required': required || undefined, 'aria-describedby': note ? `${id}-note` : undefined })}
      {note && <p id={`${id}-note`} className={cx('mt-1.5 text-[13px]', error ? 'text-danger' : 'text-muted')}>{note}</p>}
    </div>
  );
}
 
/** Campo conectado a useForm. type: text | money | date | textarea | select | number */
export function Input({ form, name, label, type = 'text', required, hint, className, options, ...rest }) {
  const value = form.values[name] ?? '';
  const change = (e) => form.set(name, e.target.value);
  return (
    <Field label={type === 'money' ? `${label} ($)` : label} required={required} error={form.errors[name]} hint={hint} className={className}>
      {(a) => {
        if (type === 'textarea') return <textarea {...a} rows={4} value={value} onChange={change} className="control resize-y" {...rest} />;
        if (type === 'select') {
          return (
            <select {...a} value={value} onChange={change} className="control" {...rest}>
              <option value="" disabled>Selecciona una opción</option>
              {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          );
        }
        if (type === 'money') {
          return (
            <input
              {...a} inputMode="decimal" autoComplete="off" placeholder="0.00" value={value} onChange={change}
              onBlur={() => { const n = parseAmount(value); if (!Number.isNaN(n) && amountText(n) !== value) form.set(name, amountText(n)); }}
              className="control num" {...rest}
            />
          );
        }
        return <input {...a} type={type === 'number' ? 'text' : type} inputMode={type === 'number' ? 'decimal' : undefined} value={value} onChange={change} className={cx('control', type === 'number' && 'num')} {...rest} />;
      }}
    </Field>
  );
}
 
export function Segmented({ label, value, onChange, options }) {
  return (
    <div role="radiogroup" aria-label={label} className="grid auto-cols-fr grid-flow-col gap-1 rounded-lg border border-line bg-box p-1">
      {options.map(([v, text]) => (
        <label key={v} className={cx('grid min-h-11 cursor-pointer place-items-center rounded-md px-3 text-center text-base font-semibold transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-field', value === v ? 'bg-field text-white shadow-sm' : 'text-muted hover:text-ink')}>
          <input type="radio" className="sr-only" name={label} checked={value === v} onChange={() => onChange(v)} />
          {text}
        </label>
      ))}
    </div>
  );
}
 
const COLS = { 2: 'sm:grid-cols-2', 3: 'sm:grid-cols-2 xl:grid-cols-3', 4: 'sm:grid-cols-2 xl:grid-cols-4' };
/** `cols` se usa en la página de agregar; dentro de una ventana siempre son dos columnas. */
export const FormSection = ({ title, cols = 2, children }) => (
  <fieldset className="min-w-0">
    {title && <legend className="float-left mb-3 w-full text-lg font-bold text-forest">{title}</legend>}
    <div className={cx('clear-both grid grid-cols-1 gap-x-5 gap-y-5 in-[dialog]:xl:grid-cols-2!', COLS[cols])}>{children}</div>
  </fieldset>
);
 
/** Resultado calculado, con la misma forma que un campo pero sin poder escribirse. */
export const TotalField = ({ label, value, note, tone, className }) => (
  <div className={className} aria-live="polite">
    <p className="mb-1 text-base">{label} ($)</p>
    <output className={cx('num block w-full rounded-lg border border-[#c3ccd3] bg-box px-3.5 py-2.5 text-base font-bold', tone === 'warn' ? 'text-danger' : 'text-[#0a7a4b]')}>{money(value)}</output>
    {note && <p className={cx('mt-1.5 text-sm', tone === 'warn' ? 'text-danger' : 'text-muted')}>{note}</p>}
  </div>
);
 
const TAGS = { green: 'bg-[#e0eedb] text-[#2c5f22]', maize: 'bg-amber-soft text-amber-ink', gray: 'bg-[#eaeef1] text-muted' };
export const Tag = ({ tone = 'gray', children }) => (
  <span className={cx('inline-flex items-center rounded-md px-2.5 py-0.5 text-sm font-semibold whitespace-nowrap', TAGS[tone])}>{children}</span>
);
 
export const Loading = ({ label = 'Cargando' }) => (
  <div role="status" className="grid place-items-center py-16 text-muted"><LoaderCircle className="size-6 animate-spin" aria-hidden /><span className="sr-only">{label}</span></div>
);
export const LoadError = ({ error, onRetry }) => (
  <div className="flex flex-col items-center gap-4 px-6 py-14 text-center">
    <p className="max-w-md">{error.message}</p>
    <Button variant="secondary" onClick={onRetry}>Reintentar</Button>
  </div>
);
 
/** Ventana centrada con <dialog> nativo: atrapa el foco, bloquea el fondo y cierra con Esc. */
export function Dialog({ title, subtitle, onClose, children, footer }) {
  const ref = useRef(null);
  const titleId = useId();
  useEffect(() => {
    const el = ref.current;
    const before = document.activeElement;
    el.showModal();
    document.documentElement.style.overflow = 'hidden';
    return () => {
      el.close();
      if (!document.querySelector('dialog[open]')) document.documentElement.style.overflow = '';
      before?.focus?.();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(e) => { e.preventDefault(); e.stopPropagation(); }}
      onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); if (!alertOpen()) onClose(); } }}
      className="m-auto max-h-[calc(100dvh-1.5rem)] w-[min(800px,calc(100vw-1.5rem))] rounded-2xl bg-white p-0 text-ink shadow-2xl"
    >
      <div className="flex max-h-[calc(100dvh-1.5rem)] flex-col">
        <header className="flex items-start gap-4 border-b border-sage px-5 pt-5 pb-4 sm:px-9 sm:pt-7">
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="text-2xl font-bold break-words text-forest">{title}</h2>
            {subtitle && <p className="text-muted">{subtitle}</p>}
          </div>
          <IconButton label="Cerrar" icon={X} onClick={onClose} className="-mt-1 -mr-2" />
        </header>
        <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-6 sm:px-9">{children}</div>
        {footer && <footer className="flex flex-wrap justify-end gap-3 border-t border-line px-5 py-4 sm:px-9 sm:py-5">{footer}</footer>}
      </div>
    </dialog>
  );
}
 
export const Details = ({ rows }) => (
  <dl className="divide-y divide-line">
    {rows.filter(Boolean).map(([label, value, strong]) => (
      <div key={label} className={cx('flex justify-between gap-6 py-2.5 text-base', strong && 'text-lg font-bold text-forest')}>
        <dt className={strong ? '' : 'text-muted'}>{label}</dt>
        <dd className="num min-w-0 text-right break-words">{value || '—'}</dd>
      </div>
    ))}
  </dl>
);
export const Note = ({ label, children }) =>
  children ? <div className="mt-6"><h3 className="font-bold">{label}</h3><p className="mt-1 whitespace-pre-wrap text-muted">{children}</p></div> : null;
 