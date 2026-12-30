import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Check, Search, Users, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import ResourcePage, { FormDrawer, Primary, save } from '../components/ResourcePage.jsx';
import { cx, Details, FormSection, IconButton, Input, LoadError, Loading, Note, Tag, TotalBar } from '../components/ui.jsx';
import { api, query } from '../lib/api.js';
import { amountText, day, minus, money, PAYMENT, today, total } from '../lib/format.js';
import { useForm } from '../lib/useForm.js';
import { Thumb } from './Machines.jsx';

function MachinePicker({ selected, onChange, error }) {
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  useEffect(() => { const t = setTimeout(() => setQ(text.trim()), 250); return () => clearTimeout(t); }, [text]);
  const list = useQuery({
    queryKey: ['maquinarias', 'picker', q],
    queryFn: () => api(`/maquinarias${query({ q, status: 'disponible', sort: 'name' })}`),
    placeholderData: keepPreviousData, staleTime: 0,
  });
  const ids = new Set(selected.map((m) => m._id));
  const toggle = (m) => onChange(ids.has(m._id) ? selected.filter((x) => x._id !== m._id) : [...selected, m]);

  return (
    <div className="sm:col-span-2">
      {selected.length > 0 && (
        <ul className="mb-3 divide-y divide-line rounded-lg border border-line">
          {selected.map((m) => (
            <li key={m._id} className="flex items-center gap-3 p-2 pl-3">
              <Thumb id={m.images[0]} className="h-10 w-14" />
              <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{m.name}</span><span className="num block text-[13px] text-muted">{m.code} · Costo {money(m.finalPrice)}</span></span>
              <IconButton label={`Quitar ${m.name}`} icon={X} onClick={() => toggle(m)} />
            </li>
          ))}
        </ul>
      )}
      <div className="rounded-lg border border-[#bccbb8]">
        <div className="relative border-b border-line">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <input type="search" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()} aria-label="Buscar maquinaria disponible" placeholder="Buscar en el inventario disponible" className="w-full rounded-t-lg bg-transparent py-2.5 pr-3 pl-9 text-base sm:text-[15px]" />
        </div>
        <div className="max-h-52 overflow-y-auto">
          {list.isPending ? <Loading /> : list.error ? <LoadError error={list.error} onRetry={list.refetch} /> : list.data.items.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-muted">{q ? 'Ninguna maquinaria disponible coincide.' : 'No hay maquinaria disponible en el inventario.'}</p>
          ) : (
            <ul>
              {list.data.items.map((m) => (
                <li key={m._id}>
                  <label className="flex min-h-11 cursor-pointer items-center gap-3 px-3 py-2 hover:bg-canvas has-focus-visible:bg-sprout">
                    <input type="checkbox" className="sr-only" checked={ids.has(m._id)} onChange={() => toggle(m)} />
                    <span className={cx('grid size-5 shrink-0 place-items-center rounded border', ids.has(m._id) ? 'border-field bg-field text-white' : 'border-[#93a994]')}>{ids.has(m._id) && <Check className="size-3.5" strokeWidth={3} aria-hidden />}</span>
                    <span className="min-w-0 flex-1 truncate text-[15px]">{m.name} <span className="text-[13px] text-muted">{m.code}</span></span>
                    <span className="num text-sm text-muted">{money(m.finalPrice)}</span>
                  </label>
                </li>
              ))}
            </ul>
          )}
          {list.data?.pages > 1 && <p className="border-t border-line px-4 py-2 text-[13px] text-muted">Hay {list.data.total} disponibles. Escribe para encontrar las demás.</p>}
        </div>
      </div>
      {error && <p className="mt-1.5 text-[13px] text-danger">{error}</p>}
    </div>
  );
}

function ClientForm({ doc, title, onClose, onSaved }) {
  const form = useForm(
    {
      name: doc?.name ?? '', machines: doc?.machines ?? [], purchaseDate: doc?.purchaseDate ?? today(),
      finalPrice: amountText(doc?.finalPrice), paymentMethod: doc?.paymentMethod ?? '',
      hasDeposit: doc?.hasDeposit ?? false, depositAmount: amountText(doc?.depositAmount), depositDate: doc?.depositDate ?? '',
      notes: doc?.notes ?? '',
    },
    { amounts: ['finalPrice', 'depositAmount'] },
  );
  const { values: v, set } = form;
  const cost = v.machines.reduce((a, m) => total(a, m.finalPrice), 0);
  const profit = minus(v.finalPrice, cost);
  const balance = minus(v.finalPrice, v.hasDeposit ? v.depositAmount : 0);

  return (
    <FormDrawer
      title={title} subtitle={doc?.code} form={form} onClose={onClose}
      onSubmit={form.submit(async (p) => onSaved(await save('clientes', doc, { ...p, machines: p.machines.map((m) => m._id) })))}
    >
      <FormSection title="Cliente">
        <Input form={form} name="name" label="Nombre del cliente" required className="sm:col-span-2" maxLength={160} />
      </FormSection>
      <FormSection title="Maquinarias compradas">
        <MachinePicker selected={v.machines} onChange={(m) => set('machines', m)} error={form.errors.machines} />
      </FormSection>
      <FormSection title="Venta">
        <Input form={form} name="purchaseDate" label="Fecha de compra" type="date" required />
        <Input
          form={form} name="finalPrice" label="Precio final total" type="money" required
          hint={cost > 0 ? `Costo de lo elegido: ${money(cost)}.${total(v.finalPrice) > 0 ? ` ${profit < 0 ? 'Pérdida' : 'Ganancia'}: ${money(Math.abs(profit))}.` : ''}` : undefined}
        />
        <Input form={form} name="paymentMethod" label="Método de pago" type="select" required options={Object.entries(PAYMENT)} className="sm:col-span-2" />
        <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-line px-4 py-3 font-medium hover:bg-canvas has-focus-visible:outline-2 has-focus-visible:outline-field sm:col-span-2">
          <input
            type="checkbox" className="size-5 accent-field" checked={v.hasDeposit}
            onChange={(e) => { set('hasDeposit', e.target.checked); if (e.target.checked && !v.depositDate) set('depositDate', v.purchaseDate); }}
          />
          Aplica abono inicial
        </label>
        {v.hasDeposit && (
          <>
            <Input form={form} name="depositAmount" label="Abono inicial pagado" type="money" required />
            <Input form={form} name="depositDate" label="Fecha de abono" type="date" required />
          </>
        )}
        <Input form={form} name="notes" label="Observaciones" type="textarea" className="sm:col-span-2" />
      </FormSection>
      <TotalBar label="Saldo remanente" note={balance < 0 ? 'El abono supera el precio final' : v.hasDeposit ? 'Precio final menos abono inicial' : 'Sin abono inicial'} value={balance} tone={balance < 0 ? 'warn' : undefined} />
    </FormDrawer>
  );
}

const ClientDetail = ({ doc }) => (
  <>
    <h3 className="text-[15px] font-bold">Maquinarias compradas</h3>
    {doc.machines.length === 0 ? <p className="mt-2 text-[15px] text-muted">Sin maquinaria asignada.</p> : (
      <ul className="mt-3 space-y-3">
        {doc.machines.map((m) => <li key={m._id} className="flex items-center gap-3"><Thumb id={m.images[0]} className="h-14 w-20" /><Primary title={m.name} sub={`${m.code} · Costo ${money(m.finalPrice)}`} /></li>)}
      </ul>
    )}
    <div className="mt-6">
      <Details rows={[
        ['Fecha de compra', day(doc.purchaseDate)],
        ['Método de pago', PAYMENT[doc.paymentMethod]],
        ['Precio final total', money(doc.finalPrice)],
        ['Abono inicial', doc.hasDeposit ? `${money(doc.depositAmount)}, ${day(doc.depositDate)}` : 'No aplica'],
        ['Saldo remanente', money(doc.balance), true],
      ]} />
    </div>
    <Note label="Observaciones">{doc.notes}</Note>
  </>
);

export const Balance = ({ value }) => (value > 0 ? <strong className="font-semibold">{money(value)}</strong> : <Tag tone="green">Pagado</Tag>);

export default function Clients() {
  return (
    <ResourcePage
      path="clientes" title="Clientes" intro="Quién compró, qué se llevó y cuánto falta por cobrar."
      noun={['cliente', 'clientes']} newLabel="Nuevo cliente" formTitle={['Nuevo cliente', 'Editar cliente']}
      searchHint="Buscar por código o nombre" filters={[['pendiente', 'Con saldo'], ['pagado', 'Pagados']]}
      summary={(t) => `${money(t.balance)} por cobrar`} nameOf={(d) => d.name}
      columns={[
        { label: 'Cliente', sort: 'name', cell: (r) => <Primary title={r.name} sub={r.code} /> },
        { label: 'Maquinarias', cell: (r) => (r.machines.length ? <>{r.machines[0].name}{r.machines.length > 1 && <span className="text-muted"> y {r.machines.length - 1} más</span>}</> : '—') },
        { label: 'Compra', sort: 'purchaseDate', cell: (r) => day(r.purchaseDate), hide: 'hidden lg:table-cell' },
        { label: 'Pago', cell: (r) => PAYMENT[r.paymentMethod], hide: 'hidden xl:table-cell' },
        { label: 'Precio final', sort: 'finalPrice', right: true, cell: (r) => money(r.finalPrice) },
        { label: 'Saldo', sort: 'balance', right: true, cell: (r) => <Balance value={r.balance} /> },
      ]}
      Form={ClientForm} Detail={ClientDetail} emptyIcon={Users}
      emptyText="Registra una venta y elige las maquinarias directamente del inventario."
      deleteNote="Sus maquinarias volverán a aparecer como disponibles. Esta acción no se puede deshacer."
    />
  );
}
