import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, query } from '../lib/api.js';
import { number } from '../lib/format.js';
import { Button, Confirm, cx, Dialog, FormError, IconButton, LoadError, Loading, useToast } from './ui.jsx';

/**
 * Pantalla común de cada módulo: listado, búsqueda, filtros, detalle, formulario y borrado.
 * La búsqueda, el filtro, el orden y la página viven en la URL.
 */
export default function ResourcePage({
  path, title, intro, noun, newLabel, searchHint, filters, columns, summary,
  Form, formTitle, Detail, nameOf, deleteNote, emptyIcon: EmptyIcon, emptyText,
}) {
  const [params, setParams] = useSearchParams();
  const client = useQueryClient();
  const toast = useToast();
  const [editing, setEditing] = useState(null); // null | 'nuevo' | registro
  const [removing, setRemoving] = useState(null);

  const p = Object.fromEntries(['q', 'status', 'sort', 'page'].map((k) => [k, params.get(k) ?? '']));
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

  const viewId = params.get('ver');
  const detail = useQuery({ queryKey: [path, 'one', viewId], queryFn: () => api(`/${path}/${viewId}`), enabled: !!viewId });
  const refresh = () => client.invalidateQueries({ predicate: (q) => q.queryKey[0] !== 'me' });

  const saved = (doc) => {
    const isNew = editing === 'nuevo';
    setEditing(null);
    refresh();
    toast(isNew ? `Se guardó ${nameOf(doc)}.` : `Se actualizó ${nameOf(doc)}.`);
  };
  const filtered = !!(p.q || p.status);
  const open = (id) => update({ ver: id });

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="wide text-2xl font-extrabold tracking-tight sm:text-3xl">{title}</h1>
          <p className="mt-1 max-w-2xl text-muted">{intro}</p>
        </div>
        <Button icon={Plus} onClick={() => setEditing('nuevo')}>{newLabel}</Button>
      </div>

      <section className="panel mt-6 overflow-hidden" aria-label={title}>
        <div className="flex flex-wrap items-center gap-3 border-b border-line p-4">
          <div className="relative min-w-56 flex-1 sm:max-w-md">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" aria-hidden />
            <input type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder={searchHint} aria-label={searchHint} className="control pl-9" />
          </div>
          {filters && (
            <div role="group" aria-label="Filtrar" className="flex gap-1">
              {[['', 'Todos'], ...filters].map(([v, l]) => (
                <button key={v} type="button" aria-pressed={p.status === v} onClick={() => update({ status: v, page: '' })} className={cx('min-h-10 rounded-lg px-3 text-sm font-semibold transition-colors', p.status === v ? 'bg-sprout text-field-dark' : 'text-muted hover:bg-canvas hover:text-ink')}>{l}</button>
              ))}
            </div>
          )}
          {data && <p className="num ml-auto text-sm text-muted">{number(data.total)} {data.total === 1 ? noun[0] : noun[1]}{summary && data.total > 0 && <> · {summary(data.totals)}</>}</p>}
        </div>

        {list.isPending ? <Loading /> : list.error && !data ? <LoadError error={list.error} onRetry={list.refetch} /> : data.items.length === 0 ? (
          <div className="flex flex-col items-center px-6 py-16 text-center">
            <EmptyIcon className="size-10 text-field" strokeWidth={1.5} aria-hidden />
            <p className="mt-4 text-lg font-bold">{filtered ? 'Sin resultados' : `Aún no hay ${noun[1]}`}</p>
            <p className="mt-1 max-w-sm text-muted">{filtered ? 'Prueba con otra búsqueda o quita los filtros.' : emptyText}</p>
            <div className="mt-5">
              {filtered ? <Button variant="secondary" onClick={() => { typed.current = ''; setText(''); update({ q: '', status: '', page: '' }); }}>Quitar filtros</Button> : <Button icon={Plus} onClick={() => setEditing('nuevo')}>{newLabel}</Button>}
            </div>
          </div>
        ) : (
          <>
            <table className={cx('hidden w-full text-left text-[15px] md:table', list.isPlaceholderData && 'opacity-60')}>
              <thead className="border-b border-line text-[13px] text-muted">
                <tr>
                  {columns.map((c) => {
                    const active = p.sort.replace('-', '') === c.sort && c.sort;
                    const desc = p.sort.startsWith('-');
                    const Arrow = desc ? ArrowDown : ArrowUp;
                    return (
                      <th key={c.label} scope="col" aria-sort={active ? (desc ? 'descending' : 'ascending') : undefined} className={cx('px-4 py-3 font-semibold first:pl-5', c.right && 'text-right', c.hide)}>
                        {c.sort ? (
                          <button type="button" onClick={() => update({ sort: active && !desc ? `-${c.sort}` : c.sort, page: '' })} className="inline-flex items-center gap-1 hover:text-ink">
                            {c.label}<Arrow className={cx('size-3.5', !active && 'invisible')} aria-hidden />
                          </button>
                        ) : c.label}
                      </th>
                    );
                  })}
                  <th className="w-24"><span className="sr-only">Acciones</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.items.map((row) => (
                  <tr key={row._id} onClick={() => open(row._id)} className="cursor-pointer hover:bg-[#f7faf5]">
                    {columns.map((c, i) => (
                      <td key={c.label} className={cx('px-4 py-3 first:pl-5', c.right && 'num text-right whitespace-nowrap', c.hide)}>
                        {i === 0 ? <button type="button" onClick={(e) => { e.stopPropagation(); open(row._id); }} className="block max-w-full text-left">{c.cell(row)}</button> : c.cell(row)}
                      </td>
                    ))}
                    <td className="pr-3" onClick={(e) => e.stopPropagation()}>
                      <div className="flex justify-end">
                        <IconButton label={`Editar ${nameOf(row)}`} icon={Pencil} onClick={() => setEditing(row)} />
                        <IconButton label={`Eliminar ${nameOf(row)}`} icon={Trash2} onClick={() => setRemoving(row)} className="hover:bg-danger-soft hover:text-danger" />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <ul className={cx('divide-y divide-line md:hidden', list.isPlaceholderData && 'opacity-60')}>
              {data.items.map((row) => (
                <li key={row._id}>
                  <button type="button" onClick={() => open(row._id)} className="block w-full px-4 py-4 text-left active:bg-canvas">
                    {columns[0].cell(row)}
                    <span className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2">
                      {columns.slice(1).map((c) => (
                        <span key={c.label} className="min-w-0"><span className="block text-[13px] text-muted">{c.label}</span><span className="num block text-[15px] break-words">{c.cell(row)}</span></span>
                      ))}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
        {data?.pages > 1 && (
          <nav aria-label="Páginas" className="flex items-center justify-between border-t border-line px-4 py-3 text-sm">
            <Button variant="ghost" icon={ChevronLeft} disabled={data.page <= 1} onClick={() => update({ page: String(data.page - 1) })}>Anterior</Button>
            <span className="num text-muted">Página {data.page} de {data.pages}</span>
            <Button variant="ghost" disabled={data.page >= data.pages} onClick={() => update({ page: String(data.page + 1) })}>Siguiente<ChevronRight className="size-4" aria-hidden /></Button>
          </nav>
        )}
      </section>

      {viewId && !editing && (
        <Dialog
          drawer title={detail.data ? nameOf(detail.data) : 'Detalle'} subtitle={detail.data?.code} onClose={() => update({ ver: '' })}
          footer={detail.data && <><Button variant="dangerGhost" icon={Trash2} onClick={() => setRemoving(detail.data)} className="mr-auto">Eliminar</Button><Button icon={Pencil} onClick={() => setEditing(detail.data)}>Editar</Button></>}
        >
          {detail.isPending ? <Loading /> : detail.error ? <LoadError error={detail.error} onRetry={detail.refetch} /> : <Detail doc={detail.data} />}
        </Dialog>
      )}
      {editing && (
        <Form
          doc={editing === 'nuevo' ? null : editing} title={formTitle[editing === 'nuevo' ? 0 : 1]}
          onClose={() => { setEditing(null); refresh(); }} onSaved={saved}
        />
      )}
      {removing && (
        <Remove
          title={`¿Eliminar ${nameOf(removing)}?`} note={deleteNote} path={`/${path}/${removing._id}`} onClose={() => setRemoving(null)}
          onDone={() => {
            const name = nameOf(removing);
            setRemoving(null);
            client.removeQueries({ queryKey: [path, 'one', removing._id] });
            if (viewId) update({ ver: '' });
            refresh();
            toast(`Se eliminó ${name}.`);
          }}
        />
      )}
    </>
  );
}

function Remove({ title, note, path, onClose, onDone }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const run = async () => {
    setBusy(true);
    setError('');
    try {
      await api(path, { method: 'DELETE' });
      onDone();
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };
  return (
    <Confirm title={title} action="Eliminar" busy={busy} onConfirm={run} onClose={onClose}>
      <p>{note}</p>
      <FormError>{error}</FormError>
    </Confirm>
  );
}

/** Formulario lateral. Pide confirmación antes de descartar cambios. */
export function FormDrawer({ title, subtitle, form, dirty = form.dirty, onSubmit, onClose, children }) {
  const [asking, setAsking] = useState(false);
  const id = `form-${title.replace(/\W/g, '')}`;
  const close = () => (form.busy ? undefined : dirty ? setAsking(true) : onClose());
  return (
    <Dialog
      drawer title={title} subtitle={subtitle} onClose={close}
      footer={<><Button variant="secondary" onClick={close} disabled={form.busy}>Cancelar</Button><Button type="submit" form={id} busy={form.busy}>Guardar</Button></>}
    >
      <form id={id} onSubmit={onSubmit} noValidate className="space-y-6">
        {children}
        <FormError>{form.formError}</FormError>
      </form>
      {asking && <Confirm title="¿Descartar los cambios?" action="Descartar" cancel="Seguir editando" onConfirm={onClose} onClose={() => setAsking(false)}><p>Lo que escribiste en este formulario no se ha guardado.</p></Confirm>}
    </Dialog>
  );
}

export const save = (path, doc, body) =>
  api(doc ? `/${path}/${doc._id}` : `/${path}`, { method: doc ? 'PUT' : 'POST', body });

export const Primary = ({ title, sub }) => (
  <span className="block min-w-0"><span className="block font-semibold break-words">{title}</span>{sub && <span className="block text-[13px] text-muted">{sub}</span>}</span>
);
