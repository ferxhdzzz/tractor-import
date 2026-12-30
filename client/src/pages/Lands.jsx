import { LandPlot } from 'lucide-react';
import ResourcePage, { FormDrawer, Primary, save } from '../components/ResourcePage.jsx';
import { Details, FormSection, Input, Note, Segmented, Tag, TotalBar } from '../components/ui.jsx';
import { amountText, day, minus, money, parseAmount, today } from '../lib/format.js';
import { useForm } from '../lib/useForm.js';
import { Balance } from './Clients.jsx';

const MODE = { contado: 'Venta al contado', promesa: 'Promesa de venta' };

function LandForm({ doc, title, onClose, onSaved }) {
  const form = useForm(
    {
      mode: doc?.mode ?? 'contado', clientName: doc?.clientName ?? '', phone: doc?.phone ?? '', address: doc?.address ?? '',
      dimension: doc?.dimension ?? '', date: doc?.date ?? today(), cost: amountText(doc?.cost), paid: amountText(doc?.paid),
      installments: doc?.installments ? String(doc.installments) : '', monthlyPayment: amountText(doc?.monthlyPayment), notes: doc?.notes ?? '',
    },
    { amounts: ['cost', 'paid', 'installments', 'monthlyPayment'] },
  );
  const { values: v, set } = form;
  const promise = v.mode === 'promesa';
  const balance = minus(v.cost, v.paid);
  const count = parseAmount(v.installments);
  const suggested = count > 0 && balance > 0 ? Math.ceil((balance / count) * 100) / 100 : 0;
  return (
    <FormDrawer
      title={title} subtitle={doc?.code} form={form} onClose={onClose}
      onSubmit={form.submit(async (p) => onSaved(await save('terrenos', doc, promise ? p : { ...p, installments: 0, monthlyPayment: 0 })))}
    >
      <Segmented label="Tipo de venta" value={v.mode} onChange={(m) => set('mode', m)} options={Object.entries(MODE)} />
      <FormSection title="Cliente">
        <Input form={form} name="clientName" label="Nombre del cliente" required maxLength={160} />
        <Input form={form} name="phone" label="Teléfono de contacto" type="tel" required maxLength={40} />
      </FormSection>
      <FormSection title="Terreno">
        <Input form={form} name="address" label="Dirección del terreno" required className="sm:col-span-2" maxLength={300} />
        <Input form={form} name="dimension" label="Dimensión del terreno" required placeholder="Ej. 20 × 30 m" maxLength={80} />
        <Input form={form} name="date" label={promise ? 'Fecha de la promesa' : 'Fecha de venta'} type="date" required />
      </FormSection>
      <FormSection title="Pago">
        <Input form={form} name="cost" label="Costo del terreno" type="money" required />
        <Input form={form} name="paid" label="Monto abonado" type="money" />
        {promise && (
          <>
            <Input form={form} name="installments" label="Número de cuotas" type="number" required />
            <div>
              <Input form={form} name="monthlyPayment" label="Monto de cuota mensual" type="money" required />
              {suggested > 0 && amountText(suggested) !== v.monthlyPayment && (
                <button type="button" onClick={() => set('monthlyPayment', amountText(suggested))} className="mt-1.5 text-[13px] font-semibold text-field underline underline-offset-2">Usar {money(suggested)} (saldo entre cuotas)</button>
              )}
            </div>
          </>
        )}
        <Input form={form} name="notes" label="Observaciones" type="textarea" className="sm:col-span-2" />
      </FormSection>
      <TotalBar label="Saldo remanente" note={balance < 0 ? 'El abono supera el costo' : 'Costo del terreno menos monto abonado'} value={balance} tone={balance < 0 ? 'warn' : undefined} />
    </FormDrawer>
  );
}

const LandDetail = ({ doc }) => (
  <>
    <Details rows={[
      ['Tipo', MODE[doc.mode]],
      ['Teléfono', <a href={`tel:${doc.phone.replace(/[^\d+]/g, '')}`} className="font-semibold text-field underline underline-offset-2">{doc.phone}</a>],
      ['Dirección', doc.address],
      ['Dimensión', doc.dimension],
      [doc.mode === 'promesa' ? 'Fecha de la promesa' : 'Fecha de venta', day(doc.date)],
      ['Costo del terreno', money(doc.cost)],
      ['Monto abonado', money(doc.paid)],
      doc.mode === 'promesa' && ['Plan de cuotas', `${doc.installments} de ${money(doc.monthlyPayment)}`],
      ['Saldo remanente', money(doc.balance), true],
    ]} />
    <Note label="Observaciones">{doc.notes}</Note>
  </>
);

export default function Lands() {
  return (
    <ResourcePage
      path="terrenos" title="Terrenos" intro="Ventas al contado y promesas de venta con su plan de cuotas."
      noun={['terreno', 'terrenos']} newLabel="Nuevo terreno" formTitle={['Nuevo terreno', 'Editar terreno']}
      searchHint="Buscar por código, cliente, teléfono o dirección" filters={[['contado', 'Al contado'], ['promesa', 'Promesas']]}
      summary={(t) => `${money(t.balance)} por cobrar`} nameOf={(d) => `terreno de ${d.clientName}`}
      columns={[
        { label: 'Cliente', sort: 'clientName', cell: (r) => <Primary title={r.clientName} sub={r.code} /> },
        { label: 'Terreno', cell: (r) => <Primary title={<span className="font-normal">{r.address}</span>} sub={r.dimension} /> },
        { label: 'Tipo', cell: (r) => <Tag tone={r.mode === 'promesa' ? 'maize' : 'green'}>{r.mode === 'promesa' ? 'Promesa' : 'Contado'}</Tag> },
        { label: 'Fecha', sort: 'date', cell: (r) => day(r.date), hide: 'hidden lg:table-cell' },
        { label: 'Costo', sort: 'cost', right: true, cell: (r) => money(r.cost) },
        { label: 'Saldo', sort: 'balance', right: true, cell: (r) => <Balance value={r.balance} /> },
      ]}
      Form={LandForm} Detail={LandDetail} emptyIcon={LandPlot}
      emptyText="Registra una venta al contado o una promesa de venta con sus cuotas."
      deleteNote="La venta dejará de contar en los reportes. Esta acción no se puede deshacer."
    />
  );
}
