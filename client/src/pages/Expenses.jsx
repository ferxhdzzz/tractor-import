import { FaTruck } from 'react-icons/fa6';
import ResourcePage, { FormShell, save } from '../components/ResourcePage.jsx';
import { Details, FormSection, Input, Note, Segmented, TotalField } from '../components/ui.jsx';
import { amountText, day, dayLong, money, number, parseAmount, today, total } from '../lib/format.js';
import { useForm } from '../lib/useForm.js';

const EXTRAS = [
  ['fuel', 'Combustible'], ['landFare', 'Pasaje Terrestre'], ['airFare', 'Pasaje Aéreo'],
  ['seaFare', 'Pasaje Marítimo'], ['transportRental', 'Alquiler de Transporte'], ['lodging', 'Hospedaje'],
];
const unit = (mode) => (mode === 'dias' ? ['Días', 'día'] : ['Horas', 'hora']);

function ExpenseForm({ doc, title, onClose, onSaved }) {
  const form = useForm(
    {
      name: doc?.name ?? '', mode: doc?.mode ?? 'dias', quantity: doc?.quantity ? String(doc.quantity) : '', unitCost: amountText(doc?.unitCost),
      date: doc?.date ?? today(), ...Object.fromEntries(EXTRAS.map(([k]) => [k, amountText(doc?.[k])])), notes: doc?.notes ?? '',
    },
    { amounts: ['quantity', 'unitCost', ...EXTRAS.map(([k]) => k)] },
  );
  const { values: v } = form;
  const labor = Math.round((parseAmount(v.quantity) || 0) * Math.round((parseAmount(v.unitCost) || 0) * 100)) / 100;
  const [plural, singular] = unit(v.mode);
  return (
    <FormShell doc={doc} title={title} form={form} onClose={onClose} onSubmit={form.submit(async (p) => onSaved(await save('gastos', doc, p)))}>
      <Segmented label="Tipo de cálculo" value={v.mode} onChange={(m) => form.set('mode', m)} options={[['dias', 'Cálculo por Días'], ['horas', 'Cálculo por Horas']]} />
      <FormSection cols={4}>
        <Input form={form} name="name" label="Nombre del Gasto" required placeholder="Ej. Viaje a revisar maquinaria" maxLength={160} />
        <Input form={form} name="quantity" label={`Cantidad de ${plural}`} type="number" required placeholder="0" />
        <Input form={form} name="unitCost" label={`Costo por ${singular}`} type="money" hint={labor > 0 ? `Subtotal: ${money(labor)}` : undefined} />
        <Input form={form} name="date" label="Fecha del Gasto" type="date" required />
        {EXTRAS.map(([k, label]) => <Input key={k} form={form} name={k} label={label} type="money" />)}
        <TotalField label="Total General del Gasto" value={total(labor, ...EXTRAS.map(([k]) => v[k]))} className="xl:col-span-2 in-[dialog]:col-span-full" />
      </FormSection>
      <FormSection>
        <Input form={form} name="notes" label="Observaciones / Detalles" type="textarea" placeholder="Motivo del viaje, lugar o personas que participaron" className="in-[dialog]:col-span-full" />
      </FormSection>
    </FormShell>
  );
}

const ExpenseDetail = ({ doc }) => (
  <>
    <Details rows={[
      ['Fecha del gasto', day(doc.date)],
      [`Cantidad de ${unit(doc.mode)[0].toLowerCase()}`, number(doc.quantity)],
      [`Costo por ${unit(doc.mode)[1]}`, money(doc.unitCost)],
      ['Subtotal', money(doc.labor)],
      ...EXTRAS.map(([k, label]) => [label, money(doc[k])]),
      ['Total general', money(doc.total), true],
    ]} />
    <Note label="Observaciones">{doc.notes}</Note>
  </>
);

export default function Expenses() {
  return (
    <ResourcePage
      path="gastos" title="Gastos Operativos" noun={['gasto', 'gastos']} newLabel="Agregar Gasto" editTitle="Editar Gasto"
      savedLabel={['Gasto guardado', 'Gasto actualizado', 'Gasto eliminado']}
      searchHint="Buscar por código o nombre del gasto" filters={[['dias', 'Por días'], ['horas', 'Por horas']]}
      sorts={[['name', 'Nombre'], ['-date', 'Fecha del gasto'], ['-total', 'Total más alto'], ['total', 'Total más bajo']]}
      summary={(t) => money(t.total)} nameOf={(d) => d.name}
      card={(d) => ({
        title: d.name,
        badge: `Gasto: ${dayLong(d.date)}`,
        rows: [
          ['Cálculo', `${number(d.quantity)} ${d.quantity === 1 ? unit(d.mode)[1] : unit(d.mode)[0].toLowerCase()} a ${money(d.unitCost)}`],
          ['Observaciones', d.notes || 'Sin observaciones.'],
        ],
        amounts: [[unit(d.mode)[0], money(d.labor)], ...EXTRAS.filter(([k]) => d[k] > 0).map(([k, label]) => [label, money(d[k])])],
        total: ['Total', money(d.total)],
      })}
      Form={ExpenseForm} Detail={ExpenseDetail} emptyIcon={FaTruck}
      emptyText="Registra viajes, combustible y jornadas para conocer el costo real de operar."
      deleteNote="El gasto dejará de contar en los reportes. Esta acción no se puede deshacer."
    />
  );
}
