import { ChevronLeft, ChevronRight, ImagePlus, ImageOff, Tractor, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import ResourcePage, { FormDrawer, Primary, save } from '../components/ResourcePage.jsx';
import { cx, Details, FormSection, IconButton, Input, Note, Tag, TotalBar, useToast } from '../components/ui.jsx';
import { api, imageUrl } from '../lib/api.js';
import { amountText, day, money, total } from '../lib/format.js';
import { useForm } from '../lib/useForm.js';

const COSTS = [
  ['machineCost', 'Costo de maquinaria'],
  ['originTransport', 'Transporte de origen'],
  ['seaTransport', 'Transporte marítimo'],
  ['taxes', 'Impuestos'],
  ['customsFees', 'Trámites aduaneros'],
  ['localTransport', 'Transporte local'],
  ['unloadingCost', 'Descarga en destino final'],
];
const AMOUNTS = COSTS.map(([k]) => k);
const MAX_IMAGES = 12;
const TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export const Thumb = ({ id, className }) =>
  id ? <img src={imageUrl(id, 'thumb')} alt="" loading="lazy" className={cx('shrink-0 rounded-md bg-canvas object-cover', className)} />
    : <span className={cx('grid shrink-0 place-items-center rounded-md bg-sprout text-field', className)}><Tractor className="size-5" aria-hidden /></span>;

export const MachineStatus = ({ buyer }) => (buyer ? <Tag tone="maize">Vendida</Tag> : <Tag tone="green">Disponible</Tag>);

function PhotoPicker({ images, onRemoveSaved, files, setFiles }) {
  const toast = useToast();
  const input = useRef(null);
  const [over, setOver] = useState(false);
  const previews = useMemo(() => files.map((f) => URL.createObjectURL(f)), [files]);
  useEffect(() => () => previews.forEach((u) => URL.revokeObjectURL(u)), [previews]);
  const count = images.length + files.length;

  const add = (list) => {
    const incoming = [...list];
    const valid = incoming.filter((f) => TYPES.includes(f.type) && f.size <= 10 * 1024 * 1024);
    if (valid.length < incoming.length) toast('Solo se aceptan imágenes JPG, PNG o WebP de hasta 10 MB.', 'error');
    const room = MAX_IMAGES - count;
    if (valid.length > room) toast(`Cada maquinaria admite hasta ${MAX_IMAGES} imágenes.`, 'error');
    if (room > 0 && valid.length) setFiles([...files, ...valid.slice(0, room)]);
  };
  const tile = (key, src, onRemove, label) => (
    <li key={key} className="relative aspect-[4/3]">
      <img src={src} alt={label} className="size-full rounded-lg border border-line object-cover" />
      <button type="button" onClick={onRemove} aria-label={`Quitar ${label}`} className="absolute top-1.5 right-1.5 grid size-8 place-items-center rounded-full bg-forest-950/80 text-white hover:bg-danger"><X className="size-4" aria-hidden /></button>
    </li>
  );
  return (
    <div className="sm:col-span-2">
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {images.map((id, i) => tile(id, imageUrl(id, 'thumb'), () => onRemoveSaved(id), `imagen ${i + 1}`))}
        {files.map((f, i) => tile(previews[i], previews[i], () => setFiles(files.filter((x) => x !== f)), f.name))}
        {count < MAX_IMAGES && (
          <li className={cx(count === 0 && 'col-span-full')}>
            <button
              type="button" onClick={() => input.current.click()}
              onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
              onDrop={(e) => { e.preventDefault(); setOver(false); add(e.dataTransfer.files); }}
              className={cx('flex w-full flex-col items-center justify-center gap-1.5 rounded-lg border-2 border-dashed px-3 text-center text-sm font-semibold transition-colors', count === 0 ? 'py-8' : 'aspect-[4/3]', over ? 'border-field bg-sprout' : 'border-[#bccbb8] hover:border-field hover:bg-canvas')}
            >
              <ImagePlus className="size-6 text-field" aria-hidden />
              {count === 0 ? 'Agregar imágenes' : 'Agregar más'}
              {count === 0 && <span className="font-normal text-muted">Puedes elegir o arrastrar varias. JPG, PNG o WebP.</span>}
            </button>
          </li>
        )}
      </ul>
      <input ref={input} type="file" accept={TYPES.join(',')} multiple className="hidden" onChange={(e) => { add(e.target.files); e.target.value = ''; }} />
    </div>
  );
}

function MachineForm({ doc, title, onClose, onSaved }) {
  const toast = useToast();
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
    onSaved(saved);
    if (failed) toast(`La maquinaria se guardó, pero ${failed === 1 ? 'falló 1 cambio' : `fallaron ${failed} cambios`} de imágenes. Edítala para reintentar.`, 'error');
  };

  return (
    <FormDrawer title={title} subtitle={doc?.code} form={form} dirty={form.dirty || files.length > 0 || removed.length > 0} onSubmit={form.submit(send)} onClose={onClose}>
      <FormSection title="Datos de la maquinaria">
        <Input form={form} name="name" label="Nombre de la maquinaria" required className="sm:col-span-2" maxLength={160} />
        <Input form={form} name="serialNumber" label="Número de serie" maxLength={80} />
        <Input form={form} name="purchaseDate" label="Fecha de compra" type="date" />
      </FormSection>
      <FormSection title="Costos de importación">
        {COSTS.map(([k, label]) => <Input key={k} form={form} name={k} label={label} type="money" />)}
      </FormSection>
      <TotalBar label="Precio final" note="Suma de todos los costos" value={sumOfCosts} />
      <FormSection title="Imágenes">
        <PhotoPicker images={(doc?.images ?? []).filter((id) => !removed.includes(id))} onRemoveSaved={(id) => setRemoved([...removed, id])} files={files} setFiles={setFiles} />
      </FormSection>
      <FormSection title="Notas">
        <Input form={form} name="description" label="Descripción" type="textarea" className="sm:col-span-2" />
        <Input form={form} name="notes" label="Observaciones" type="textarea" className="sm:col-span-2" />
      </FormSection>
    </FormDrawer>
  );
}

function Gallery({ images, name }) {
  const [i, setI] = useState(0);
  if (!images.length) return <div className="flex items-center gap-2 rounded-xl bg-canvas px-4 py-5 text-sm text-muted"><ImageOff className="size-5" aria-hidden />Sin imágenes. Edita la maquinaria para agregarlas.</div>;
  const at = Math.min(i, images.length - 1);
  const go = (n) => setI((at + n + images.length) % images.length);
  return (
    <div>
      <div className="relative overflow-hidden rounded-xl bg-forest-950">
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
        ['Precio final', money(doc.finalPrice), true],
      ]} />
    </div>
    <Note label="Descripción">{doc.description}</Note>
    <Note label="Observaciones">{doc.notes}</Note>
  </>
);

export default function Machines() {
  return (
    <ResourcePage
      path="maquinarias" title="Maquinarias" intro="Inventario con el costo real de importar cada equipo."
      noun={['maquinaria', 'maquinarias']} newLabel="Nueva maquinaria" formTitle={['Nueva maquinaria', 'Editar maquinaria']}
      searchHint="Buscar por código, nombre o serie" filters={[['disponible', 'Disponibles'], ['vendida', 'Vendidas']]}
      summary={(t) => money(t.finalPrice)} nameOf={(d) => d.name}
      columns={[
        { label: 'Maquinaria', sort: 'name', cell: (r) => <span className="flex items-center gap-3"><Thumb id={r.images[0]} className="h-12 w-16" /><Primary title={r.name} sub={r.code} /></span> },
        { label: 'Número de serie', cell: (r) => r.serialNumber || '—', hide: 'hidden lg:table-cell' },
        { label: 'Compra', sort: 'purchaseDate', cell: (r) => day(r.purchaseDate), hide: 'hidden lg:table-cell' },
        { label: 'Estado', cell: (r) => <MachineStatus buyer={r.buyer} /> },
        { label: 'Precio final', sort: 'finalPrice', right: true, cell: (r) => <strong className="font-semibold">{money(r.finalPrice)}</strong> },
      ]}
      Form={MachineForm} Detail={MachineDetail} emptyIcon={Tractor}
      emptyText="Registra tu primer equipo con sus costos y fotos para armar el inventario."
      deleteNote="Se borrarán también sus imágenes. Esta acción no se puede deshacer."
    />
  );
}
