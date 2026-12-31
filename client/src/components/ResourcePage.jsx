import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { alertSuccess, confirmAction, confirmDelete } from '../lib/alerts.js';
import { api, query } from '../lib/api.js';
import { number } from '../lib/format.js';
import { Button, cx, Dialog, LoadError, Loading } from './ui.jsx';

/**
 * Pantalla común de cada módulo: tarjetas, búsqueda, filtros, orden, detalle, formulario y borrado.
 * La búsqueda, el filtro, el orden, la página y el formulario de agregar viven en la URL.
 */
export default function ResourcePage({
  path, title, noun, newLabel, savedLabel, searchHint, filters, sorts, summary, card,
  Form, editTitle, Detail, nameOf, deleteNote, emptyIcon: EmptyIcon, emptyText,
}) {
  const [params, setParams] = useSearchParams();
  const client = useQueryClient();
  const [editing, setEditing] = useState(null);

  const p = Object.fromEntries(['q', 'status', 'sort', 'page'].map((k) => [k, params.get(k) ?? '']));
  const adding = params.get('nuevo') === '1';
  const viewId = params.get('ver');
  const update = (changes, replace = false) =>
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      for (const [k, v] of Object.entries(changes)) v ? next.set(k, v) : next.delete(k);
      return next;
    }, { replace });

  const [text, setText] = useState(p.q);
  const typed = useRef(p.q);
  useEffect(() => { if (p.q !== typed.current) { typed.current = p.q; setText(p.q); } }, [p.q]);
  useEffect(() => {
    const q = text.trim();
    if (q === typed.current) return undefined;
    const t = setTimeout(() => { typed.current = q; update({ q, page: '' }, true); }, 250);
    return () => clearTimeout(t);
  });

  const list = useQuery({
    queryKey: [path, 'list', p],
    queryFn: () => api(`/${path}${query(p)}`),
    placeholderData: keepPreviousData,
  });
  const data = list.data;
  // Si se borra el último registro de la última página, vuelve a la anterior.
  useEffect(() => { if (data && !list.isPlaceholderData && data.page > data.pages) update({ page: String(data.pages) }, true); }, [data]);

  const detail = useQuery({ queryKey: [path, 'one', viewId], queryFn: () => api(`/${path}/${viewId}`), enabled: !!viewId });
  const refresh = () => client.invalidateQueries({ predicate: (q) => q.queryKey[0] !== 'me' });

  const created = (doc) => {
    // Vuelve al listado sin filtros para que el registro nuevo quede a la vista.
    setParams({}, { replace: true });
    refresh();
    alertSuccess(`¡${savedLabel[0]}!`, `Se guardó ${nameOf(doc)}.`);
  };
  const updated = (doc) => {
    setEditing(null);
    refresh();
    alertSuccess(`¡${savedLabel[1]}!`, `Se guardaron los cambios de ${nameOf(doc)}.`);
  };
  const remove = async (doc) => {
    const done = await confirmDelete({
      title: `¿Eliminar ${nameOf(doc)}?`, text: deleteNote, run: () => api(`/${path}/${doc._id}`, { method: 'DELETE' }),
    });
    if (!done) return;
    client.removeQueries({ queryKey: [path, 'one', doc._id] });
    if (viewId) update({ ver: '' });
    refresh();
    alertSuccess(`¡${savedLabel[2]}!`, `Se eliminó ${nameOf(doc)}.`);
  };

  if (adding) return <Form doc={null} title={newLabel} onClose={() => update({ nuevo: '' })} onSaved={created} />;

  const filtered = !!(p.q || p.status);
  return (
    <>
      <h1 className="sr-only">{title}</h1>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Button variant="dark" icon={Plus} onClick={() => update({ nuevo: '1' })}>{newLabel}</Button>
        <input type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder={`${searchHint}...`} aria-label={searchHint} className="control border-white py-3 sm:max-w-md" />
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
        {filters && (
          <div role="group" aria-label="Filtrar" className="flex gap-1">
            {[['', 'Todos'], ...filters].map(([v, l]) => (
              <button key={v} type="button" aria-pressed={p.status === v} onClick={() => update({ status: v, page: '' })} className={cx('min-h-10 rounded-lg px-3.5 font-semibold transition-colors', p.status === v ? 'bg-white text-forest shadow-sm' : 'text-[#33463a] hover:bg-white/50')}>{l}</button>
            ))}
          </div>
        )}
        <label className="flex items-center gap-2 text-[#33463a]">Ordenar por
          <select value={p.sort} onChange={(e) => update({ sort: e.target.value, page: '' })} className="min-h-10 rounded-lg bg-white px-3 font-semibold text-ink">
            <option value="">Más recientes</option>
            {sorts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
        {data && <p className="num text-[#33463a] sm:ml-auto">{number(data.total)} {data.total === 1 ? noun[0] : noun[1]}{summary && data.total > 0 && <>, {summary(data.totals)}</>}</p>}
      </div>

      <section className="mt-6" aria-label={title}>
        {list.isPending ? <Loading /> : list.error && !data ? <div className="panel"><LoadError error={list.error} onRetry={list.refetch} /></div> : data.items.length === 0 ? (
          <div className="panel flex flex-col items-center px-6 py-16 text-center">
            <EmptyIcon className="size-10 text-field" aria-hidden />
            <p className="mt-4 text-xl font-bold text-forest">{filtered ? 'Sin resultados' : `Aún no hay ${noun[1]}`}</p>
            <p className="mt-1 max-w-sm text-muted">{filtered ? 'Prueba con otra búsqueda o quita los filtros.' : emptyText}</p>
            {filtered && <Button variant="secondary" className="mt-5" onClick={() => { typed.current = ''; setText(''); update({ q: '', status: '', page: '' }); }}>Quitar filtros</Button>}
          </div>
        ) : (
          <ul className={cx('space-y-7', list.isPlaceholderData && 'opacity-60')}>
            {data.items.map((doc) => <Card key={doc._id} {...card(doc)} code={doc.code} name={nameOf(doc)} onOpen={() => update({ ver: doc._id })} onEdit={() => setEditing(doc)} onRemove={() => remove(doc)} />)}
          </ul>
        )}
        {data?.pages > 1 && (
          <nav aria-label="Páginas" className="mt-7 flex items-center justify-between">
            <Button variant="secondary" icon={ChevronLeft} disabled={data.page <= 1} onClick={() => update({ page: String(data.page - 1) })}>Anterior</Button>
            <span className="num">Página {data.page} de {data.pages}</span>
            <Button variant="secondary" disabled={data.page >= data.pages} onClick={() => update({ page: String(data.page + 1) })}>Siguiente<ChevronRight className="size-4" aria-hidden /></Button>
          </nav>
        )}
      </section>

      {viewId && !editing && (
        <Dialog
          title={detail.data ? nameOf(detail.data) : 'Detalle'} subtitle={detail.data?.code} onClose={() => update({ ver: '' })}
          footer={detail.data && <><Button onClick={() => setEditing(detail.data)}>Editar</Button><Button onClick={() => remove(detail.data)}>Eliminar</Button></>}
        >
          {detail.isPending ? <Loading /> : detail.error ? <LoadError error={detail.error} onRetry={detail.refetch} /> : <Detail doc={detail.data} />}
        </Dialog>
      )}
      {editing && <Form doc={editing} title={editTitle} onClose={() => { setEditing(null); refresh(); }} onSaved={updated} />}
    </>
  );
}

/** Tarjeta de un registro: título y fecha arriba, datos al centro y recuadro con los montos. */
function Card({ title, badge, media, rows, amounts, total, code, name, onOpen, onEdit, onRemove }) {
  return (
    <li className="panel p-5 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-sage pb-4">
        <h2 className="min-w-0 text-xl font-bold break-words text-forest sm:text-2xl"><button type="button" onClick={onOpen} className="text-left underline-offset-4 hover:underline">{title}</button></h2>
        {badge && <span className="rounded-md border border-sage bg-mint px-4 py-1.5 font-semibold text-forest">{badge}</span>}
      </div>
      <div className="flex flex-col gap-6 pt-5 md:flex-row">
        {media && <button type="button" onClick={onOpen} aria-label={`Ver detalle de ${name}`} className="shrink-0 self-start max-md:w-full">{media}</button>}
        <dl className="min-w-0 flex-1 space-y-2 text-[17px] text-[#3c4a5a]">
          {[['Código', code], ...rows].filter(Boolean).map(([label, value]) => (
            <div key={label} className="break-words"><dt className="inline font-bold">{label}: </dt><dd className="inline">{value}</dd></div>
          ))}
        </dl>
        <dl className="num h-fit w-full shrink-0 rounded-xl border border-line bg-box p-5 md:w-[300px]">
          {amounts.map(([label, value]) => <div key={label} className="flex justify-between gap-4 py-1 text-[#3c4a5a]"><dt>{label}:</dt><dd className="font-bold">{value}</dd></div>)}
          <div className="mt-3 flex justify-between gap-4 border-t border-dashed border-[#c3ccd3] pt-3 text-xl font-bold text-forest"><dt>{total[0]}:</dt><dd>{total[1]}</dd></div>
        </dl>
      </div>
      <div className="mt-6 flex justify-end gap-3 border-t border-line pt-5">
        <Button variant="ghost" onClick={onOpen} className="mr-auto max-sm:px-3" aria-label={`Ver detalle de ${name}`}>Ver detalle</Button>
        <Button onClick={onEdit} className="sm:min-w-32" aria-label={`Editar ${name}`}>Editar</Button>
        <Button onClick={onRemove} className="sm:min-w-32" aria-label={`Eliminar ${name}`}>Eliminar</Button>
      </div>
    </li>
  );
}

/** Al agregar ocupa la página; al editar se abre en una ventana. Pide confirmación antes de descartar cambios. */
export function FormShell({ doc, title, form, dirty = form.dirty, onSubmit, onClose, children }) {
  const id = doc ? 'form-editar' : 'form-agregar';
  useEffect(() => { if (!doc) window.scrollTo(0, 0); }, []);
  const close = async () => {
    if (form.busy) return;
    if (dirty && !(await confirmAction({ title: '¿Descartar los cambios?', text: 'Lo que escribiste en este formulario no se ha guardado.', action: 'Descartar', cancel: 'Seguir editando', danger: true }))) return;
    onClose();
  };
  const actions = <><Button variant="secondary" onClick={close} disabled={form.busy}>Cancelar</Button><Button type="submit" form={id} busy={form.busy}>{doc ? 'Guardar Cambios' : 'Guardar'}</Button></>;
  const body = <form id={id} onSubmit={onSubmit} noValidate className="space-y-7">{children}</form>;
  if (doc) return <Dialog title={title} subtitle={doc.code} onClose={close} footer={actions}>{body}</Dialog>;
  return (
    <>
      <Button variant="dark" icon={ArrowLeft} onClick={close}>Volver al listado</Button>
      <section className="panel mt-6 p-5 sm:p-9" aria-labelledby="titulo-form">
        <h1 id="titulo-form" className="mb-6 border-b-2 border-sage pb-4 text-2xl font-bold text-forest">{title}</h1>
        {body}
        <div className="mt-8 flex justify-end gap-3 border-t border-line pt-6">{actions}</div>
      </section>
    </>
  );
}

export const save = (path, doc, body) =>
  api(doc ? `/${path}/${doc._id}` : `/${path}`, { method: doc ? 'PUT' : 'POST', body });
