import { FaCirclePlus } from 'react-icons/fa6';
import ResourcePage, { FormShell, save } from '../components/ResourcePage.jsx';
import { Details, FormSection, Input, TotalField } from '../components/ui.jsx';
import { amountText, money, total } from '../lib/format.js';
import { useForm } from '../lib/useForm.js';

const AMOUNTS = ['unitPrice', 'taxes', 'transport'];

function ItemForm({ doc, title, onClose, onSaved }) {
  const form = useForm({ name: doc?.name ?? '', ...Object.fromEntries(AMOUNTS.map((k) => [k, amountText(doc?.[k])])) }, { amounts: AMOUNTS });
  return (
    <FormShell doc={doc} title={title} form={form} onClose={onClose} onSubmit={form.submit(async (p) => onSaved(await save('articulos', doc, p)))}>
      <FormSection cols={2}>
        <Input form={form} name="name" label="Nombre del Artículo" required maxLength={160} placeholder="Ej. Filtro de aceite" className="in-[dialog]:col-span-full" />
      </FormSection>
      <FormSection cols={4}>
        <Input form={form} name="unitPrice" label="Precio Unitario" type="money" required />
        <Input form={form} name="taxes" label="Impuestos" type="money" />
        <Input form={form} name="transport" label="Transporte" type="money" />
        <TotalField label="Precio Final Calculado" value={total(...AMOUNTS.map((k) => form.values[k]))} />
      </FormSection>
    </FormShell>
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
      path="articulos" title="Artículos Varios" noun={['artículo', 'artículos']} newLabel="Agregar Artículo" editTitle="Editar Artículo"
      savedLabel={['Artículo guardado', 'Artículo actualizado', 'Artículo eliminado']}
      searchHint="Buscar por código o nombre del artículo" summary={(t) => money(t.finalPrice)} nameOf={(d) => d.name}
      sorts={[['name', 'Nombre'], ['-finalPrice', 'Precio más alto'], ['finalPrice', 'Precio más bajo']]}
      card={(d) => ({
        title: d.name,
        rows: [],
        amounts: [['Precio unitario', money(d.unitPrice)], ['Impuestos', money(d.taxes)], ['Transporte', money(d.transport)]],
        total: ['Precio Final', money(d.finalPrice)],
      })}
      Form={ItemForm} Detail={ItemDetail} emptyIcon={FaCirclePlus}
      emptyText="Agrega repuestos o herramientas con su precio, impuestos y transporte."
      deleteNote="Esta acción no se puede deshacer."
    />
  );
}
