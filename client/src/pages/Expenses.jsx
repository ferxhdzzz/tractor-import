import { Receipt } from 'lucide-react';
import ResourcePage, { FormDrawer, Primary, save } from '../components/ResourcePage.jsx';
import { Details, FormSection, Input, Note, Segmented, Tag, TotalBar } from '../components/ui.jsx';
import { amountText, day, money, number, parseAmount, today, total } from '../lib/format.js';
import { useForm } from '../lib/useForm.js';

const EXTRAS = [
  ['fuel', 'Combustible'], ['landFare', 'Pasaje terrestre'], ['airFare', 'Pasaje aéreo'],
  ['seaFare', 'Pasaje marítimo'], ['transportRental', 'Alquiler de transporte'], ['lodging', 'Hospedaje'],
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
    <FormDrawer title={title} subtitle={doc?.code} form={form} onClose={onClose} onSubmit={form.submit(async (p) => onSaved(await save('gastos', doc, p)))}>
      <Segmented label="Tipo de cálculo" value={v.mode} onChange={(m) => form.set('mode', m)} options={[['dias', 'Cálculo por días'], ['horas', 'Cálculo por horas']]} />
      <FormSection title="Datos del gasto">
        <Input form={form} name="name" label="Nombre del gasto" required placeholder="Ej. Viaje a revisar excavadora" className="sm:col-span-2" maxLength={160} />
        <Input form={form} name="quantity" label={`Cantidad de ${plural.toLowerCase()}`} type="number" required />
        <Input form={form} name="unitCost" label={`Costo por ${singular}`} type="money" hint={labor > 0 ? `Subtotal: ${money(labor)}` : undefined} />
        <Input form={form} name="date" label="Fecha del gasto" type="date" required />
      </FormSection>
      <FormSection title="Viaje y transporte">
        {EXTRAS.map(([k, label]) => <Input key={k} form={form} name={k} label={label} type="money" />)}
        <Input form={form} name="notes" label="Observaciones / detalles" type="textarea" className="sm:col-span-2" />
      </FormSection>
      <TotalBar label="Total general del gasto" note={`${plural} más viaje y transporte`} value={total(labor, ...EXTRAS.map(([k]) => v[k]))} />
    </FormDrawer>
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
      path="gastos" title="Gastos operativos" intro="Trabajo por día o por hora, viajes, combustible y hospedaje."
      noun={['gasto', 'gastos']} newLabel="Nuevo gasto" formTitle={['Nuevo gasto', 'Editar gasto']}
      searchHint="Buscar por código o nombre" filters={[['dias', 'Por días'], ['horas', 'Por horas']]}
      summary={(t) => money(t.total)} nameOf={(d) => d.name}
      columns={[
        { label: 'Gasto', sort: 'name', cell: (r) => <Primary title={r.name} sub={r.code} /> },
        { label: 'Cálculo', cell: (r) => <Tag tone={r.mode === 'dias' ? 'green' : 'gray'}>{number(r.quantity)} {r.quantity === 1 ? unit(r.mode)[1] : unit(r.mode)[0].toLowerCase()}</Tag> },
        { label: 'Fecha', sort: 'date', cell: (r) => day(r.date) },
        { label: 'Total', sort: 'total', right: true, cell: (r) => <strong className="font-semibold">{money(r.total)}</strong> },
      ]}
      Form={ExpenseForm} Detail={ExpenseDetail} emptyIcon={Receipt}
      emptyText="Registra viajes, combustible y jornadas para conocer el costo real de operar."
      deleteNote="El gasto dejará de contar en los reportes. Esta acción no se puede deshacer."
    />
  );
}
