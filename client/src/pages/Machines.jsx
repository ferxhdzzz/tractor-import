import { ChevronLeft, ChevronRight, ImageOff, Tractor, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { FaBox } from 'react-icons/fa6';
import ResourcePage, { FormShell, save } from '../components/ResourcePage.jsx';
import { Button, cx, Details, FormSection, IconButton, Input, Note, Tag, TotalField } from '../components/ui.jsx';
import { alertWarning } from '../lib/alerts.js';
import { api, imageUrl } from '../lib/api.js';
import { amountText, day, dayLong, money, total } from '../lib/format.js';
import { useForm } from '../lib/useForm.js';

const COSTS = [
  ['machineCost', 'Costo Maquinaria'],
  ['originTransport', 'Costo Transporte Origen'],
  ['seaTransport', 'Costo Transporte Marítimo'],
  ['taxes', 'Impuestos'],
  ['customsFees', 'Costos Trámites Aduaneros'],
  ['localTransport', 'Transporte Local'],
  ['unloadingCost', 'Costo de Descarga Destino Final'],
];
const AMOUNTS = COSTS.map(([k]) => k);
const MAX_IMAGES = 12;
const TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export const Thumb = ({ id, className }) =>
  id ? <img src={imageUrl(id, 'thumb')} alt="" loading="lazy" className={cx('shrink-0 rounded-md bg-mint object-cover', className)} />
    : <span className={cx('grid shrink-0 place-items-center rounded-md bg-mint text-field', className)}><Tractor className="size-5" aria-hidden /></span>;

export const MachineStatus = ({ buyer }) => (buyer ? <Tag tone="maize">Vendida</Tag> : <Tag tone="green">Disponible</Tag>);

function PhotoPicker({ images, onRemoveSaved, files, setFiles }) {
  const input = useRef(null);
  const [over, setOver] = useState(false);
  const previews = useMemo(() => files.map((f) => URL.createObjectURL(f)), [files]);
  useEffect(() => () => previews.forEach((u) => URL.revokeObjectURL(u)), [previews]);
  const count = images.length + files.length;

  const add = (list) => {
    const incoming = [...list];
    const valid = incoming.filter((f) => TYPES.includes(f.type) && f.size <= 10 * 1024 * 1024);
    if (valid.length < incoming.length) alertWarning('Imagen no válida', 'Solo se aceptan imágenes JPG, PNG o WebP de hasta 10 MB.');
    const room = MAX_IMAGES - count;
    if (valid.length > room) alertWarning('Demasiadas imágenes', `Cada maquinaria admite hasta ${MAX_IMAGES} imágenes.`);
    if (room > 0 && valid.length) setFiles([...files, ...valid.slice(0, room)]);
  };
  const tile = (key, src, onRemove, label) => (
    <li key={key} className="relative size-36">
      <img src={src} alt={label} className="size-full rounded-lg border border-line object-cover" />
      <button type="button" onClick={onRemove} aria-label={`Quitar ${label}`} className="absolute top-1.5 right-1.5 grid size-8 place-items-center rounded-full bg-danger text-white shadow hover:bg-danger-dark"><X className="size-4" aria-hidden /></button>
    </li>
  );
  return (
    <div
      onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); add(e.dataTransfer.files); }}
      className={cx('col-span-full rounded-xl border-2 border-dashed p-5 transition-colors', over ? 'border-field bg-mint' : 'border-line')}
    >
      {count > 0 && (
        <ul className="mb-5 flex flex-wrap gap-4">
          {images.map((id, i) => tile(id, imageUrl(id, 'thumb'), () => onRemoveSaved(id), `imagen ${i + 1}`))}
          {files.map((f, i) => tile(previews[i], previews[i], () => setFiles(files.filter((x) => x !== f)), f.name))}
        </ul>
      )}
      <div className="flex flex-wrap items-center gap-4">
        <Button onClick={() => input.current.click()} disabled={count >= MAX_IMAGES}>Subir Imágenes</Button>
        <p className="text-muted">{count === 0 ? 'Puedes elegir o arrastrar varias. JPG, PNG o WebP.' : `${count} de ${MAX_IMAGES} imágenes`}</p>
      </div>
      <input ref={input} type="file" accept={TYPES.join(',')} multiple className="hidden" onChange={(e) => { add(e.target.files); e.target.value = ''; }} />
    </div>
  );
}

function MachineForm({ doc, title, onClose, onSaved }) {
  const form = useForm(
    {
      name: doc?.name ?? '', serialNumber: doc?.serialNumber ?? '', purchaseDate: doc?.purchaseDate ?? '',
      ...Object.fromEntries(AMOUNTS.map((k) => [k, amountText(doc?.[k])])),
      description: doc?.description ?? '', notes: doc?.notes ?? '',
    },
    { amounts: AMOUNTS },
  );
  const [files, setFiles] = useState([]);
  const [removed, setRemoved] = useState([]);
  const sumOfCosts = total(...AMOUNTS.map((k) => form.values[k]));

  const send = async (payload) => {
    const saved = await save('maquinarias', doc, payload);
    // Las imágenes van de una en una para no saturar la memoria del servidor.
    let failed = 0;
    for (const id of removed) await api(`/maquinarias/${saved._id}/images/${id}`, { method: 'DELETE' }).catch(() => { failed += 1; });
    for (const file of files) {
      const body = new FormData();
      body.append('image', file);
      await api(`/maquinarias/${saved._id}/images`, { method: 'POST', body }).catch(() => { failed += 1; });
    }
    if (failed) await alertWarning('Faltaron imágenes', `La maquinaria se guardó, pero ${failed === 1 ? 'falló 1 cambio' : `fallaron ${failed} cambios`} de imágenes. Edítala para reintentar.`);
    onSaved(saved);
  };

  return (
    <FormShell doc={doc} title={title} form={form} dirty={form.dirty || files.length > 0 || removed.length > 0} onSubmit={form.submit(send)} onClose={onClose}>
      <FormSection cols={3}>
        <Input form={form} name="name" label="Nombre de la Maquinaria" required maxLength={160} placeholder="Ej. Tractor agrícola 90 HP" />
        <Input form={form} name="serialNumber" label="Número de Serie" maxLength={80} placeholder="Ej. CONT-987654" />
        <Input form={form} name="purchaseDate" label="Fecha de Compra" type="date" />
      </FormSection>
      <FormSection cols={4}>
        {COSTS.map(([k, label]) => <Input key={k} form={form} name={k} label={label} type="money" />)}
        <TotalField label="Precio Final Calculado" value={sumOfCosts} />
      </FormSection>
      <FormSection>
        <Input form={form} name="description" label="Descripción" type="textarea" placeholder="Detalles sobre especificaciones o estado de la maquinaria" className="in-[dialog]:col-span-full" />
        <Input form={form} name="notes" label="Observaciones" type="textarea" placeholder="Notas adicionales sobre el estado, traslado o negociación" className="in-[dialog]:col-span-full" />
      </FormSection>
      <FormSection title="Imágenes de Maquinaria">
        <PhotoPicker images={(doc?.images ?? []).filter((id) => !removed.includes(id))} onRemoveSaved={(id) => setRemoved([...removed, id])} files={files} setFiles={setFiles} />
      </FormSection>
    </FormShell>
  );
}

function Gallery({ images, name }) {
  const [i, setI] = useState(0);
  if (!images.length) return <div className="flex items-center gap-2 rounded-xl bg-mint px-4 py-5 text-sm text-muted"><ImageOff className="size-5" aria-hidden />Sin imágenes. Edita la maquinaria para agregarlas.</div>;
  const at = Math.min(i, images.length - 1);
  const go = (n) => setI((at + n + images.length) % images.length);
  return (
    <div>
      <div className="relative overflow-hidden rounded-xl bg-forest-dark">
        <a href={imageUrl(images[at])} target="_blank" rel="noreferrer" aria-label="Abrir imagen completa"><img src={imageUrl(images[at])} alt={`${name}, imagen ${at + 1} de ${images.length}`} className="aspect-[4/3] w-full object-contain" /></a>
        {images.length > 1 && (
          <>
            <IconButton label="Imagen anterior" icon={ChevronLeft} onClick={() => go(-1)} className="absolute top-1/2 left-3 -translate-y-1/2 bg-white/90" />
            <IconButton label="Imagen siguiente" icon={ChevronRight} onClick={() => go(1)} className="absolute top-1/2 right-3 -translate-y-1/2 bg-white/90" />
          </>
        )}
      </div>
      {images.length > 1 && (
        <div className="mt-2 flex gap-2 overflow-x-auto p-1">
          {images.map((id, n) => <button key={id} type="button" onClick={() => setI(n)} aria-label={`Ver imagen ${n + 1}`} aria-current={n === at} className={cx('shrink-0 rounded-md', n === at && 'ring-2 ring-field ring-offset-1')}><Thumb id={id} className="h-12 w-16" /></button>)}
        </div>
      )}
    </div>
  );
}

const MachineDetail = ({ doc }) => (
  <>
    <Gallery key={doc._id} images={doc.images} name={doc.name} />
    <div className="mt-5">
      <Details rows={[
        ['Estado', <MachineStatus buyer={doc.buyer} />],
        doc.buyer && ['Comprador', doc.buyer.name],
        ['Número de serie', doc.serialNumber],
        ['Fecha de compra', day(doc.purchaseDate)],
        ...COSTS.map(([k, label]) => [label, money(doc[k])]),
        ['Precio Final', money(doc.finalPrice), true],
      ]} />
    </div>
    <Note label="Descripción">{doc.description}</Note>
    <Note label="Observaciones">{doc.notes}</Note>
  </>
);

export default function Machines() {
  return (
    <ResourcePage
      path="maquinarias" title="Maquinarias" noun={['maquinaria', 'maquinarias']} newLabel="Agregar Maquinaria" editTitle="Editar Maquinaria"
      savedLabel={['Maquinaria guardada', 'Maquinaria actualizada', 'Maquinaria eliminada']}
      searchHint="Buscar por código, maquinaria o serie" filters={[['disponible', 'Disponibles'], ['vendida', 'Vendidas']]}
      sorts={[['name', 'Nombre'], ['-purchaseDate', 'Fecha de compra'], ['-finalPrice', 'Precio más alto'], ['finalPrice', 'Precio más bajo']]}
      summary={(t) => money(t.finalPrice)} nameOf={(d) => d.name}
      card={(d) => ({
        title: d.name,
        badge: d.purchaseDate && `Compra: ${dayLong(d.purchaseDate)}`,
        media: <Thumb id={d.images[0]} className="aspect-[4/3] w-full md:w-60 lg:w-72" />,
        rows: [
          ['Serie', d.serialNumber || 'Sin número de serie'],
          ['Descripción', d.description || 'Sin descripción disponible.'],
          ['Estado', <><MachineStatus buyer={d.buyer} />{d.buyer && <> a {d.buyer.name}</>}</>],
        ],
        amounts: [
          ['Costo Maquinaria', money(d.machineCost)],
          ['Transporte y descarga', money(total(d.originTransport, d.seaTransport, d.localTransport, d.unloadingCost))],
          ['Impuestos', money(d.taxes)],
          ['Trámites aduaneros', money(d.customsFees)],
        ],
        total: ['Precio Final', money(d.finalPrice)],
      })}
      Form={MachineForm} Detail={MachineDetail} emptyIcon={FaBox}
      emptyText="Agrega tu primer equipo con sus costos y fotos para armar el inventario."
      deleteNote="Se borrarán también sus imágenes. Esta acción no se puede deshacer."
    />
  );
}
