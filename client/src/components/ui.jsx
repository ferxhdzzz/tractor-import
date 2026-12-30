import { AlertCircle, CheckCircle2, LoaderCircle, X } from 'lucide-react';
import { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from 'react';
import { amountText, money, parseAmount } from '../lib/format.js';

export const cx = (...c) => c.filter(Boolean).join(' ');

const VARIANTS = {
  primary: 'bg-field text-white hover:bg-field-dark',
  secondary: 'border border-[#bccbb8] bg-white text-ink hover:bg-canvas',
  ghost: 'text-ink hover:bg-sprout',
  danger: 'bg-danger text-white hover:bg-[#8f281e]',
  dangerGhost: 'text-danger hover:bg-danger-soft',
};
export function Button({ variant = 'primary', icon: Icon, busy, className, children, type = 'button', ...rest }) {
  return (
    <button
      type={type}
      disabled={busy || rest.disabled}
      {...rest}
      className={cx('inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 text-[15px] font-semibold whitespace-nowrap transition-colors disabled:opacity-60 sm:min-h-10', VARIANTS[variant], className)}
    >
      {busy ? <LoaderCircle className="size-4 animate-spin" aria-hidden /> : Icon && <Icon className="size-4 shrink-0" aria-hidden />}
      {children}
    </button>
  );
}

export function IconButton({ label, icon: Icon, className, ...rest }) {
  return (
    <button type="button" aria-label={label} title={label} {...rest} className={cx('grid size-11 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-sprout hover:text-ink sm:size-9', className)}>
      <Icon className="size-[18px]" aria-hidden />
    </button>
  );
}

export function Field({ label, required, error, hint, className, children }) {
  const id = useId();
  const note = error || hint;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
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
    <Field label={label} required={required} error={form.errors[name]} hint={hint} className={className}>
      {(a) => {
        if (type === 'textarea') return <textarea {...a} rows={3} value={value} onChange={change} className="control resize-y" {...rest} />;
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
            <div className="relative">
              <span className="pointer-events-none absolute inset-y-0 left-3 grid place-items-center text-muted" aria-hidden>$</span>
              <input
                {...a} inputMode="decimal" autoComplete="off" placeholder="0.00" value={value} onChange={change}
                onBlur={() => { const n = parseAmount(value); if (!Number.isNaN(n) && amountText(n) !== value) form.set(name, amountText(n)); }}
                className="control num pl-7 text-right" {...rest}
              />
            </div>
          );
        }
        return <input {...a} type={type === 'number' ? 'text' : type} inputMode={type === 'number' ? 'decimal' : undefined} value={value} onChange={change} className={cx('control', type === 'number' && 'num text-right')} {...rest} />;
      }}
    </Field>
  );
}

export function Segmented({ label, value, onChange, options }) {
  return (
    <div role="radiogroup" aria-label={label} className="grid auto-cols-fr grid-flow-col gap-1 rounded-xl border border-line bg-canvas p-1">
      {options.map(([v, text]) => (
        <label key={v} className={cx('grid min-h-10 cursor-pointer place-items-center rounded-lg px-3 text-center text-sm font-semibold transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-field', value === v ? 'bg-field text-white' : 'text-muted hover:text-ink')}>
          <input type="radio" className="sr-only" name={label} checked={value === v} onChange={() => onChange(v)} />
          {text}
        </label>
      ))}
    </div>
  );
}

export const FormSection = ({ title, children }) => (
  <fieldset className="min-w-0 border-t border-line pt-5 first:border-0 first:pt-0">
    <legend className="float-left mb-4 w-full text-[15px] font-bold">{title}</legend>
    <div className="clear-both grid grid-cols-1 gap-4 sm:grid-cols-2">{children}</div>
  </fieldset>
);

export const TotalBar = ({ label, value, note, tone }) => (
  <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-xl bg-forest-900 px-5 py-4 text-white" aria-live="polite">
    <div>
      <p className="text-sm font-medium">{label}</p>
      {note && <p className="text-[13px] text-forest-300">{note}</p>}
    </div>
    <output className={cx('wide num text-2xl font-bold', tone === 'warn' && 'text-[#f5c65b]')}>{money(value)}</output>
  </div>
);

export const FormError = ({ children }) =>
  children ? (
    <p role="alert" className="flex items-start gap-2 rounded-lg bg-danger-soft px-4 py-3 text-sm font-medium text-danger">
      <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />{children}
    </p>
  ) : null;

const TAGS = { green: 'bg-sprout text-field-dark', maize: 'bg-maize-soft text-maize-ink', gray: 'bg-[#e8ece6] text-muted' };
export const Tag = ({ tone = 'gray', children }) => (
  <span className={cx('inline-flex items-center rounded-md px-2 py-0.5 text-[13px] font-semibold whitespace-nowrap', TAGS[tone])}>{children}</span>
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

/** <dialog> nativo: atrapa el foco, bloquea el fondo y cierra con Esc. */
export function Dialog({ title, subtitle, onClose, children, footer, drawer = false, width = 'sm:w-[640px]' }) {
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
      onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onClose(); } }}
      className={cx('bg-white p-0 text-ink', drawer ? cx('drawer fixed inset-y-0 right-0 left-auto m-0 h-dvh w-full', width) : 'm-auto w-[min(28rem,calc(100vw-2rem))] rounded-2xl')}
    >
      <div className={cx('flex flex-col', drawer && 'h-full')}>
        <header className={cx('flex items-start gap-4 px-5 pt-5 pb-4 sm:px-7', drawer && 'border-b border-line')}>
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="wide text-xl font-bold break-words">{title}</h2>
            {subtitle && <div className="mt-1 text-sm text-muted">{subtitle}</div>}
          </div>
          <IconButton label="Cerrar" icon={X} onClick={onClose} className="-mt-1 -mr-2" />
        </header>
        <div className={cx('px-5 sm:px-7', drawer ? 'flex-1 overflow-y-auto overscroll-contain py-6' : 'pb-2')}>{children}</div>
        {footer && <footer className={cx('flex flex-wrap justify-end gap-2 px-5 py-4 sm:px-7', drawer && 'border-t border-line')}>{footer}</footer>}
      </div>
    </dialog>
  );
}

export function Confirm({ title, children, action, busy, onConfirm, onClose, cancel = 'Cancelar' }) {
  return (
    <Dialog title={title} onClose={onClose} footer={<><Button variant="secondary" onClick={onClose}>{cancel}</Button><Button variant="danger" busy={busy} onClick={onConfirm}>{action}</Button></>}>
      <div className="space-y-3 pb-2 text-[15px] text-muted">{children}</div>
    </Dialog>
  );
}

const ToastContext = createContext(() => {});
export const useToast = () => useContext(ToastContext);
export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const push = useCallback((message, tone = 'ok') => {
    const id = crypto.randomUUID?.() ?? String(Math.random());
    setItems((l) => [...l.slice(-2), { id, message, tone }]);
    setTimeout(() => setItems((l) => l.filter((t) => t.id !== id)), tone === 'ok' ? 4000 : 8000);
  }, []);
  return (
    <ToastContext.Provider value={push}>
      {children}
      <div role="status" className="pointer-events-none fixed inset-x-4 bottom-4 z-50 flex flex-col items-center gap-2 print:hidden">
        {items.map((t) => (
          <p key={t.id} className={cx('flex max-w-md items-center gap-2.5 rounded-lg px-4 py-3 text-sm font-medium text-white shadow-lg', t.tone === 'ok' ? 'bg-forest-900' : 'bg-danger')}>
            {t.tone === 'ok' ? <CheckCircle2 className="size-4 shrink-0 text-forest-300" aria-hidden /> : <AlertCircle className="size-4 shrink-0" aria-hidden />}{t.message}
          </p>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export const Details = ({ rows }) => (
  <dl className="divide-y divide-line">
    {rows.filter(Boolean).map(([label, value, strong]) => (
      <div key={label} className={cx('flex justify-between gap-6 py-2.5 text-[15px]', strong && 'font-bold')}>
        <dt className={strong ? '' : 'text-muted'}>{label}</dt>
        <dd className="num min-w-0 text-right break-words">{value || '—'}</dd>
      </div>
    ))}
  </dl>
);
export const Note = ({ label, children }) =>
  children ? <div className="mt-6"><h3 className="text-sm font-bold">{label}</h3><p className="mt-1 text-[15px] whitespace-pre-wrap text-muted">{children}</p></div> : null;
