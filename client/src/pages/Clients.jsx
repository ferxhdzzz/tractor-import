import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Check, Search, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { FaUsers } from 'react-icons/fa6';
import ResourcePage, { FormShell, save } from '../components/ResourcePage.jsx';
import { cx, Details, FormSection, IconButton, Input, LoadError, Loading, Note, TotalField } from '../components/ui.jsx';
import { api, query } from '../lib/api.js';
import { amountText, day, dayLong, minus, money, PAYMENT, today, total } from '../lib/format.js';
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
    <div className="col-span-full">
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
      <div className="rounded-lg border border-[#c3ccd3]">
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
                  <label className="flex min-h-11 cursor-pointer items-center gap-3 px-3 py-2 hover:bg-mint has-focus-visible:bg-mint">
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
    <FormShell
      doc={doc} title={title} form={form} onClose={onClose}
      onSubmit={form.submit(async (p) => onSaved(await save('clientes', doc, { ...p, machines: p.machines.map((m) => m._id) })))}
    >
      <FormSection cols={3}>
        <Input form={form} name="name" label="Nombre del Cliente" required maxLength={160} className="in-[dialog]:col-span-full" />
        <Input form={form} name="purchaseDate" label="Fecha de Compra" type="date" required />
        <Input form={form} name="paymentMethod" label="Método de Pago" type="select" required options={Object.entries(PAYMENT)} />
      </FormSection>
      <FormSection title="Maquinarias Compradas">
        <MachinePicker selected={v.machines} onChange={(m) => set('machines', m)} error={form.errors.machines} />
      </FormSection>
      <FormSection title="Pago" cols={4}>
        <label className="col-span-full flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-line bg-box px-4 py-3 has-focus-visible:outline-2 has-focus-visible:outline-field">
          <input
            type="checkbox" className="size-5 accent-field" checked={v.hasDeposit}
            onChange={(e) => { set('hasDeposit', e.target.checked); if (e.target.checked && !v.depositDate) set('depositDate', v.purchaseDate); }}
          />
          Aplica abono inicial
        </label>
        <Input
          form={form} name="finalPrice" label="Precio Final Total" type="money" required
          hint={cost > 0 ? `Costo de lo elegido: ${money(cost)}.${total(v.finalPrice) > 0 ? ` ${profit < 0 ? 'Pérdida' : 'Ganancia'}: ${money(Math.abs(profit))}.` : ''}` : undefined}
        />
        {v.hasDeposit && (
          <>
            <Input form={form} name="depositAmount" label="Abono Inicial Pagado" type="money" required />
            <Input form={form} name="depositDate" label="Fecha de Abono" type="date" required />
          </>
        )}
        <TotalField label="Saldo Remanente" note={balance < 0 ? 'El abono supera el precio final.' : undefined} value={balance} tone={balance < 0 ? 'warn' : undefined} />
      </FormSection>
      <FormSection>
        <Input form={form} name="notes" label="Observaciones" type="textarea" placeholder="Notas adicionales o requerimientos del cliente" className="in-[dialog]:col-span-full" />
      </FormSection>
    </FormShell>
  );
}

const ClientDetail = ({ doc }) => (
  <>
    <h3 className="text-lg font-bold text-forest">Maquinarias Compradas</h3>
    {doc.machines.length === 0 ? <p className="mt-2 text-[15px] text-muted">Sin maquinaria asignada.</p> : (
      <ul className="mt-3 space-y-3">
        {doc.machines.map((m) => <li key={m._id} className="flex items-center gap-3"><Thumb id={m.images[0]} className="h-14 w-20" /><span className="min-w-0"><span className="block font-semibold">{m.name}</span><span className="num block text-sm text-muted">{m.code} · Costo {money(m.finalPrice)}</span></span></li>)}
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

export default function Clients() {
  return (
    <ResourcePage
      path="clientes" title="Clientes" noun={['cliente', 'clientes']} newLabel="Agregar Cliente" editTitle="Editar Cliente"
      savedLabel={['Cliente guardado', 'Cliente actualizado', 'Cliente eliminado']}
      searchHint="Buscar por código o nombre del cliente" filters={[['pendiente', 'Con saldo'], ['pagado', 'Pagados']]}
      sorts={[['name', 'Nombre'], ['-purchaseDate', 'Fecha de compra'], ['-finalPrice', 'Precio más alto'], ['-balance', 'Saldo más alto']]}
      summary={(t) => `${money(t.balance)} por cobrar`} nameOf={(d) => d.name}
      card={(d) => ({
        title: d.name,
        badge: `Compra: ${dayLong(d.purchaseDate)}`,
        media: d.machines[0]?.images[0] && <Thumb id={d.machines[0].images[0]} className="aspect-[4/3] w-full md:w-48" />,
        rows: [
          ['Maquinarias', d.machines.map((m) => m.name).join(', ') || 'Sin maquinaria asignada'],
          ['Método de pago', PAYMENT[d.paymentMethod]],
          d.hasDeposit && ['Fecha de abono', dayLong(d.depositDate)],
          d.notes && ['Observaciones', d.notes],
        ],
        amounts: [['Precio final', money(d.finalPrice)], ['Abono inicial', money(d.depositAmount)]],
        total: ['Saldo', money(d.balance)],
      })}
      Form={ClientForm} Detail={ClientDetail} emptyIcon={FaUsers}
      emptyText="Registra una venta y elige las maquinarias directamente del inventario."
      deleteNote="Sus maquinarias volverán a aparecer como disponibles. Esta acción no se puede deshacer."
    />
  );
}
