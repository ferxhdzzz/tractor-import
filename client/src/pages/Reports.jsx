import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { FileSpreadsheet, Printer } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Button, cx, LoadError, Loading } from '../components/ui.jsx';
import { alertError, alertSuccess } from '../lib/alerts.js';
import { api, query } from '../lib/api.js';
import { day, isoDay, money, number, PAYMENT } from '../lib/format.js';

const code = ['code', 'Código'];
const REPORTS = {
  resumen: { label: 'Resumen', columns: [['concept', 'Concepto'], ['count', 'Registros', 'count'], ['amount', 'Monto', 'money']], total: 'Resultado del periodo' },
  ventas: { label: 'Ventas', columns: [code, ['name', 'Cliente'], ['machines', 'Maquinarias'], ['purchaseDate', 'Fecha', 'date'], ['paymentMethod', 'Pago', 'method'], ['finalPrice', 'Precio final', 'money'], ['cost', 'Costo', 'money'], ['profit', 'Ganancia', 'money'], ['balance', 'Saldo', 'money']] },
  maquinarias: { label: 'Maquinarias', columns: [code, ['name', 'Maquinaria'], ['serialNumber', 'Serie'], ['purchaseDate', 'Compra', 'date'], ['status', 'Estado'], ['machineCost', 'Costo', 'money'], ['shipping', 'Transporte y descarga', 'money'], ['duties', 'Impuestos y aduana', 'money'], ['finalPrice', 'Precio final', 'money']] },
  gastos: { label: 'Gastos', columns: [code, ['name', 'Gasto'], ['date', 'Fecha', 'date'], ['labor', 'Días u horas', 'money'], ['fuel', 'Combustible', 'money'], ['fares', 'Pasajes', 'money'], ['transportRental', 'Alquiler', 'money'], ['lodging', 'Hospedaje', 'money'], ['total', 'Total', 'money']] },
  terrenos: { label: 'Terrenos', columns: [code, ['clientName', 'Cliente'], ['address', 'Dirección'], ['dimension', 'Dimensión'], ['mode', 'Tipo', 'landMode'], ['date', 'Fecha', 'date'], ['cost', 'Costo', 'money'], ['paid', 'Abonado', 'money'], ['balance', 'Saldo', 'money']] },
  cobros: { label: 'Por cobrar', undated: 'Muestra todos los saldos pendientes a la fecha.', columns: [code, ['name', 'Cliente'], ['origin', 'Origen'], ['date', 'Fecha', 'date'], ['amount', 'Precio', 'money'], ['paid', 'Abonado', 'money'], ['balance', 'Saldo', 'money']] },
  articulos: { label: 'Artículos', undated: 'Muestra todos los artículos registrados.', columns: [code, ['name', 'Artículo'], ['unitPrice', 'Precio unitario', 'money'], ['taxes', 'Impuestos', 'money'], ['transport', 'Transporte', 'money'], ['finalPrice', 'Precio final', 'money']] },
};
const show = (v, type) => {
  if (v === null || v === undefined || v === '') return '—';
  if (type === 'money') return money(v);
  if (type === 'count') return number(v);
  if (type === 'date') return day(v);
  if (type === 'method') return PAYMENT[v];
  if (type === 'landMode') return v === 'promesa' ? 'Promesa de venta' : 'Contado';
  return v;
};
const isNumber = (t) => t === 'money' || t === 'count';

const presets = () => {
  const n = new Date();
  const [y, m] = [n.getFullYear(), n.getMonth()];
  const range = (a, b) => [isoDay(a), isoDay(b)];
  return [
    ['Este mes', ...range(new Date(y, m, 1), new Date(y, m + 1, 0))],
    ['Mes pasado', ...range(new Date(y, m - 1, 1), new Date(y, m, 0))],
    ['Este año', ...range(new Date(y, 0, 1), new Date(y, 11, 31))],
    ['Año pasado', ...range(new Date(y - 1, 0, 1), new Date(y - 1, 11, 31))],
    ['Todo', '', ''],
  ];
};

async function exportExcel(report, { rows, totals }, fileName) {
  const { default: writeExcelFile } = await import('write-excel-file/browser');
  const head = { fontWeight: 'bold', backgroundColor: '#143021', textColor: '#ffffff' };
  const cell = (v, type, extra) => {
    if (v === null || v === undefined || v === '') return { value: undefined, ...extra };
    if (type === 'money') return { type: Number, value: v, format: '$#,##0.00', ...extra };
    if (type === 'count') return { type: Number, value: v, ...extra };
    if (type === 'date') return { type: Date, value: new Date(`${v}T00:00:00Z`), format: 'dd/mm/yyyy', ...extra };
    return { type: String, value: String(show(v, type)), ...extra };
  };
  const data = [
    report.columns.map(([, label]) => ({ type: String, value: label, ...head })),
    ...rows.map((r) => report.columns.map(([k, , type]) => cell(r[k], type))),
    report.columns.map(([k, , type], i) => (i === 0 ? cell(report.total ?? 'Total', undefined, { fontWeight: 'bold' }) : cell(totals[k], type, { fontWeight: 'bold' }))),
  ];
  const width = ([k, label, type]) => ({ width: type ? Math.max(14, label.length + 3) : Math.min(48, Math.max(label.length + 3, (report.total ?? '').length * (k === 'concept'), ...rows.map((r) => String(r[k] ?? '').length + 2))) });
  await writeExcelFile(data, { sheet: report.label, columns: report.columns.map(width), stickyRowsCount: 1 }).toFile(fileName);
}

export default function Reports() {
  const [params, setParams] = useSearchParams();
  const [exporting, setExporting] = useState(false);
  const type = REPORTS[params.get('tipo')] ? params.get('tipo') : 'resumen';
  const report = REPORTS[type];
  const options = presets();
  const all = params.get('todo') === '1';
  const from = all ? '' : params.get('desde') ?? options[2][1];
  const to = all ? '' : params.get('hasta') ?? options[2][2];
  const setRange = (a, b) => setParams({ tipo: type, ...(a || b ? { desde: a, hasta: b } : { todo: '1' }) }, { replace: true });
  const pickType = (t) => setParams((prev) => { const n = new URLSearchParams(prev); n.set('tipo', t); return n; });

  const range = report.undated ? {} : { from, to };
  const q = useQuery({
    queryKey: ['reportes', type, range], queryFn: () => api(`/reports/${type}${query(range)}`),
    placeholderData: (prev, prevQuery) => (prevQuery?.queryKey[1] === type ? keepPreviousData(prev) : undefined),
  });
  const period = report.undated ? `Al ${day(isoDay(new Date()))}` : from && to ? `Del ${day(from)} al ${day(to)}` : from ? `Desde el ${day(from)}` : to ? `Hasta el ${day(to)}` : 'Todos los registros';
  const ready = q.data && !q.isPlaceholderData && !q.error && q.data.rows.length > 0;

  const download = async () => {
    setExporting(true);
    try {
      await exportExcel(report, q.data, `tractor-import-${type}-${isoDay(new Date())}.xlsx`);
      alertSuccess('Reporte descargado', 'Búscalo en tu carpeta de descargas.');
    } catch {
      alertError('No se pudo crear el archivo de Excel. Inténtalo de nuevo.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4 print:hidden">
        <div><h1 className="text-3xl font-bold text-forest">Reportes</h1><p className="mt-1 text-[#33463a]">Consulta un periodo y llévatelo a Excel o PDF.</p></div>
        <div className="flex gap-2">
          <Button variant="secondary" icon={Printer} disabled={!ready} onClick={() => window.print()}>Imprimir o PDF</Button>
          <Button icon={FileSpreadsheet} disabled={!ready} busy={exporting} onClick={download}>Excel</Button>
        </div>
      </div>

      <div role="group" aria-label="Tipo de reporte" className="mt-6 flex gap-1 overflow-x-auto border-b border-[#a9bba9] print:hidden">
        {Object.entries(REPORTS).map(([k, r]) => <button key={k} type="button" aria-pressed={k === type} onClick={() => pickType(k)} className={cx('-mb-px min-h-11 border-b-[3px] px-3.5 text-[15px] font-semibold whitespace-nowrap -outline-offset-2', k === type ? 'border-forest text-forest' : 'border-transparent text-[#33463a] hover:text-ink')}>{r.label}</button>)}
      </div>

      {report.undated ? <p className="mt-5 text-[#33463a] print:hidden">{report.undated}</p> : (
        <div className="mt-5 flex flex-wrap items-end gap-x-5 gap-y-3 print:hidden">
          <div className="flex gap-3">
            <label className="text-sm font-medium">Desde<input type="date" value={from} max={to || undefined} onChange={(e) => setRange(e.target.value, to)} className="control mt-1" /></label>
            <label className="text-sm font-medium">Hasta<input type="date" value={to} min={from || undefined} onChange={(e) => setRange(from, e.target.value)} className="control mt-1" /></label>
          </div>
          <div className="flex flex-wrap gap-1">
            {options.map(([label, a, b]) => { const on = a === from && b === to; return <button key={label} type="button" aria-pressed={on} onClick={() => setRange(a, b)} className={cx('min-h-10 rounded-lg px-3 text-sm font-semibold', on ? 'bg-white text-forest shadow-sm' : 'text-[#33463a] hover:bg-white/50')}>{label}</button>; })}
          </div>
        </div>
      )}

      <section className="panel mt-5 overflow-hidden" aria-label={`Reporte: ${report.label}`}>
        <div className="border-b border-line px-5 py-4 print:px-0">
          <p className="hidden text-sm font-bold print:block">Tractor Import</p>
          <h2 className="text-xl font-bold text-forest">{report.label}</h2>
          <p className="text-sm text-muted">{period}</p>
        </div>
        {q.isPending ? <Loading /> : q.error ? <LoadError error={q.error} onRetry={q.refetch} /> : q.data.rows.length === 0 ? <p className="py-16 text-center text-muted">No hay registros en este periodo.</p> : (
          <div className="overflow-x-auto print:overflow-visible">
            <table className={cx('num w-full text-left text-[15px] print:text-[11px]', q.isPlaceholderData && 'opacity-60')}>
              <thead className="border-b border-line text-[13px] text-muted print:text-[10px]"><tr>{report.columns.map(([k, label, t]) => <th key={k} scope="col" className={cx('px-3 py-3 font-semibold first:pl-5 last:pr-5 print:px-1 print:py-1.5 print:first:pl-0', isNumber(t) && 'text-right')}>{label}</th>)}</tr></thead>
              <tbody className="divide-y divide-line">
                {q.data.rows.map((r, i) => <tr key={r._id ?? i} className="break-inside-avoid">{report.columns.map(([k, , t]) => <td key={k} className={cx('px-3 py-2.5 first:pl-5 last:pr-5 print:px-1 print:py-1.5 print:first:pl-0', isNumber(t) && 'text-right whitespace-nowrap', t === 'date' && 'whitespace-nowrap', k === 'code' && 'whitespace-nowrap text-muted')}>{show(r[k], t)}</td>)}</tr>)}
              </tbody>
              <tfoot className="border-t-2 border-ink font-bold"><tr>{report.columns.map(([k, , t], i) => <td key={k} className={cx('px-3 py-3 whitespace-nowrap first:pl-5 last:pr-5 print:px-1 print:first:pl-0', isNumber(t) && 'text-right')}>{i === 0 ? report.total ?? 'Total' : k in q.data.totals ? show(q.data.totals[k], t) : ''}</td>)}</tr></tfoot>
            </table>
          </div>
        )}
      </section>
      {type === 'resumen' && ready && <p className="mt-3 max-w-3xl text-sm text-[#33463a]">El resultado usa el precio acordado de cada venta, no lo cobrado. Los terrenos cuentan por su precio completo porque el sistema no registra cuánto costó adquirirlos.</p>}
    </>
  );
}
