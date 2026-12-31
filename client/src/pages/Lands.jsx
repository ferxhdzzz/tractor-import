import { FaTags } from 'react-icons/fa6';
import ResourcePage, { FormShell, save } from '../components/ResourcePage.jsx';
import { Details, FormSection, Input, Note, Segmented, Tag, TotalField } from '../components/ui.jsx';
import { amountText, day, dayLong, minus, money, parseAmount, today } from '../lib/format.js';
import { useForm } from '../lib/useForm.js';

const MODE = { contado: 'Venta al Contado', promesa: 'Promesa de Venta' };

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
    <FormShell
      doc={doc} title={title} form={form} onClose={onClose}
      onSubmit={form.submit(async (p) => onSaved(await save('terrenos', doc, promise ? p : { ...p, installments: 0, monthlyPayment: 0 })))}
    >
      <Segmented label="Tipo de venta" value={v.mode} onChange={(m) => set('mode', m)} options={Object.entries(MODE)} />
      <FormSection cols={3}>
        <Input form={form} name="clientName" label="Nombre del Cliente" required maxLength={160} />
        <Input form={form} name="phone" label="Teléfono de Contacto" type="tel" required maxLength={40} />
        <Input form={form} name="date" label={promise ? 'Fecha de la Promesa' : 'Fecha de Venta'} type="date" required />
        <Input form={form} name="address" label="Dirección del Terreno" required className="xl:col-span-2 in-[dialog]:col-span-full" maxLength={300} />
        <Input form={form} name="dimension" label="Dimensión del Terreno" required placeholder="Ej. 20 × 30 m" maxLength={80} />
      </FormSection>
      <FormSection cols={3}>
        <Input form={form} name="cost" label="Costo del Terreno" type="money" required />
        <Input form={form} name="paid" label="Monto Abonado" type="money" />
        {promise && (
          <>
            <Input form={form} name="installments" label="Número de Cuotas" type="number" required placeholder="0" />
            <div>
              <Input form={form} name="monthlyPayment" label="Monto Cuota Mensual" type="money" required />
              {suggested > 0 && amountText(suggested) !== v.monthlyPayment && (
                <button type="button" onClick={() => set('monthlyPayment', amountText(suggested))} className="mt-1.5 text-left text-sm font-semibold text-field-dark underline underline-offset-2">Usar {money(suggested)} (saldo entre cuotas)</button>
              )}
            </div>
          </>
        )}
        <TotalField label="Saldo Remanente Calculado" note={balance < 0 ? 'El abono supera el costo.' : undefined} value={balance} tone={balance < 0 ? 'warn' : undefined} />
      </FormSection>
      <FormSection>
        <Input form={form} name="notes" label="Observaciones" type="textarea" placeholder="Acuerdos, linderos o documentos pendientes" className="in-[dialog]:col-span-full" />
      </FormSection>
    </FormShell>
  );
}

const LandDetail = ({ doc }) => (
  <>
    <Details rows={[
      ['Tipo', MODE[doc.mode]],
      ['Teléfono', <a href={`tel:${doc.phone.replace(/[^\d+]/g, '')}`} className="font-semibold text-field-dark underline underline-offset-2">{doc.phone}</a>],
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
      path="terrenos" title="Terrenos" noun={['terreno', 'terrenos']} newLabel="Agregar Terreno" editTitle="Editar Terreno"
      savedLabel={['Terreno guardado', 'Terreno actualizado', 'Terreno eliminado']}
      searchHint="Buscar por cliente, teléfono o dirección" filters={[['contado', 'Al contado'], ['promesa', 'Promesas']]}
      sorts={[['clientName', 'Cliente'], ['-date', 'Fecha'], ['-cost', 'Costo más alto'], ['-balance', 'Saldo más alto']]}
      summary={(t) => `${money(t.balance)} por cobrar`} nameOf={(d) => `terreno de ${d.clientName}`}
      card={(d) => ({
        title: d.clientName,
        badge: `${d.mode === 'promesa' ? 'Promesa' : 'Venta'}: ${dayLong(d.date)}`,
        rows: [
          ['Tipo', <Tag tone={d.mode === 'promesa' ? 'maize' : 'green'}>{MODE[d.mode]}</Tag>],
          ['Dirección', d.address],
          ['Dimensión', d.dimension],
          ['Teléfono', <a href={`tel:${d.phone.replace(/[^\d+]/g, '')}`} className="underline underline-offset-2">{d.phone}</a>],
          d.mode === 'promesa' && ['Cuotas', `${d.installments} de ${money(d.monthlyPayment)}`],
        ],
        amounts: [['Costo del terreno', money(d.cost)], ['Monto abonado', money(d.paid)]],
        total: ['Saldo', money(d.balance)],
      })}
      Form={LandForm} Detail={LandDetail} emptyIcon={FaTags}
      emptyText="Registra una venta al contado o una promesa de venta con sus cuotas."
      deleteNote="La venta dejará de contar en los reportes. Esta acción no se puede deshacer."
    />
  );
}
