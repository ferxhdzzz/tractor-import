import { Package } from 'lucide-react';
import ResourcePage, { FormDrawer, Primary, save } from '../components/ResourcePage.jsx';
import { Details, FormSection, Input, TotalBar } from '../components/ui.jsx';
import { amountText, money, total } from '../lib/format.js';
import { useForm } from '../lib/useForm.js';

const AMOUNTS = ['unitPrice', 'taxes', 'transport'];

function ItemForm({ doc, title, onClose, onSaved }) {
  const form = useForm({ name: doc?.name ?? '', ...Object.fromEntries(AMOUNTS.map((k) => [k, amountText(doc?.[k])])) }, { amounts: AMOUNTS });
  return (
    <FormDrawer title={title} subtitle={doc?.code} form={form} onClose={onClose} onSubmit={form.submit(async (p) => onSaved(await save('articulos', doc, p)))}>
      <FormSection title="Datos del artículo">
        <Input form={form} name="name" label="Nombre del artículo" required className="sm:col-span-2" maxLength={160} />
        <Input form={form} name="unitPrice" label="Precio unitario" type="money" required className="sm:col-span-2" />
        <Input form={form} name="taxes" label="Impuestos" type="money" />
        <Input form={form} name="transport" label="Transporte" type="money" />
      </FormSection>
      <TotalBar label="Precio final" note="Precio unitario, impuestos y transporte" value={total(...AMOUNTS.map((k) => form.values[k]))} />
    </FormDrawer>
  );
}

const ItemDetail = ({ doc }) => (
  <Details rows={[
    ['Precio unitario', money(doc.unitPrice)], ['Impuestos', money(doc.taxes)], ['Transporte', money(doc.transport)], ['Precio final', money(doc.finalPrice), true],
  ]} />
);

export default function Items() {
  return (
    <ResourcePage
      path="articulos" title="Artículos varios" intro="Repuestos, herramientas y todo lo que no es maquinaria."
      noun={['artículo', 'artículos']} newLabel="Nuevo artículo" formTitle={['Nuevo artículo', 'Editar artículo']}
      searchHint="Buscar por código o nombre" summary={(t) => money(t.finalPrice)} nameOf={(d) => d.name}
      columns={[
        { label: 'Artículo', sort: 'name', cell: (r) => <Primary title={r.name} sub={r.code} /> },
        { label: 'Precio unitario', sort: 'unitPrice', right: true, cell: (r) => money(r.unitPrice) },
        { label: 'Impuestos', right: true, cell: (r) => money(r.taxes) },
        { label: 'Transporte', right: true, cell: (r) => money(r.transport) },
        { label: 'Precio final', sort: 'finalPrice', right: true, cell: (r) => <strong className="font-semibold">{money(r.finalPrice)}</strong> },
      ]}
      Form={ItemForm} Detail={ItemDetail} emptyIcon={Package}
      emptyText="Agrega repuestos o herramientas con su precio, impuestos y transporte."
      deleteNote="Esta acción no se puede deshacer."
    />
  );
}
