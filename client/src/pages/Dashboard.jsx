import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ArrowRight, LandPlot, Receipt, Tractor, Users } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Furrows } from '../components/Brand.jsx';
import { cx, LoadError, Loading } from '../components/ui.jsx';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { money, moneyCompact, MONTHS, MONTHS_LONG, number, PAYMENT, total } from '../lib/format.js';

const SERIES = [['machines', 'Maquinaria', '#2f7d3b'], ['lands', 'Terrenos', '#d99a1c']];
const ICONS = { clientes: Users, maquinarias: Tractor, terrenos: LandPlot, gastos: Receipt };
const ADDED = { clientes: 'Venta a', maquinarias: 'Maquinaria', terrenos: 'Terreno de', gastos: 'Gasto' };

const Swatch = ({ color }) => <span className="size-2.5 shrink-0 rounded-[3px]" style={{ background: color }} aria-hidden />;

function ChartTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload;
  return (
    <div className="num min-w-48 rounded-lg border border-line bg-white p-3 text-sm shadow-lg">
      <p className="mb-1.5 font-bold">{MONTHS_LONG[row.month]}</p>
      {SERIES.map(([k, label, color]) => <p key={k} className="flex items-center gap-2 py-0.5"><Swatch color={color} /><span className="text-muted">{label}</span><span className="ml-auto pl-4 font-semibold">{money(row[k])}</span></p>)}
      <p className="mt-1.5 flex justify-between border-t border-line pt-1.5 font-bold"><span>Total</span>{money(total(row.machines, row.lands))}</p>
    </div>
  );
}

// Redondea solo el extremo superior del tramo que queda arriba y deja 2 px entre tramos.
const segment = (key) => function Segment({ x, y, width, height, payload, fill }) {
  if (!height || height <= 0) return null;
  const top = key === 'lands' || !payload.lands;
  const h = key === 'lands' && payload.machines ? Math.max(1, height - 2) : height;
  const r = top ? Math.min(4, h, width / 2) : 0;
  return <path fill={fill} d={`M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + width - r}Q${x + width},${y} ${x + width},${y + r}V${y + h}Z`} />;
};
const shapes = { machines: segment('machines'), lands: segment('lands') };

function SalesChart({ data }) {
  const [table, setTable] = useState(false);
  const empty = data.sales.total === 0;
  return (
    <section className="panel flex min-w-0 flex-col p-5 sm:p-6 xl:col-span-2" aria-labelledby="ventas">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="ventas" className="text-lg font-bold">Ventas por mes, {data.year}</h2>
          <p className="mt-0.5 text-sm text-muted">Precio total acordado, incluidas las promesas de venta.</p>
        </div>
        <button type="button" onClick={() => setTable(!table)} className="min-h-9 rounded-lg px-2 text-sm font-semibold text-field hover:bg-sprout">{table ? 'Ver gráfica' : 'Ver tabla'}</button>
      </div>
      <ul className="mt-3 flex gap-5 text-sm">{SERIES.map(([k, label, color]) => <li key={k} className="flex items-center gap-2"><Swatch color={color} />{label}</li>)}</ul>
      {table ? (
        <div className="mt-4 overflow-x-auto">
          <table className="num w-full text-sm">
            <thead className="text-muted"><tr className="border-b border-line">{['Mes', 'Maquinaria', 'Terrenos', 'Ventas', 'Gastos'].map((h, i) => <th key={h} scope="col" className={cx('py-2 font-semibold', i ? 'pl-3 text-right' : 'text-left')}>{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-line">{data.months.map((m) => <tr key={m.month}><th scope="row" className="py-1.5 text-left font-medium">{MONTHS_LONG[m.month]}</th>{[m.machines, m.lands, total(m.machines, m.lands), m.expenses].map((v, i) => <td key={i} className="pl-3 text-right">{money(v)}</td>)}</tr>)}</tbody>
          </table>
        </div>
      ) : empty ? <p className="grid min-h-64 flex-1 place-items-center text-center text-muted">No hay ventas registradas en {data.year}.</p> : (
        <div className="mt-4 min-h-72 flex-1">
          <ResponsiveContainer width="100%" height="100%" minHeight={288}>
            <BarChart data={data.months} margin={{ top: 8, right: 0, bottom: 0, left: 0 }} accessibilityLayer>
              <CartesianGrid vertical={false} stroke="#e6ece3" />
              <XAxis dataKey="month" tickFormatter={(m) => MONTHS[m]} tickLine={false} axisLine={{ stroke: '#bccbb8' }} tick={{ fill: '#55685b', fontSize: 13 }} />
              <YAxis tickFormatter={moneyCompact} tickLine={false} axisLine={false} width={56} tick={{ fill: '#55685b', fontSize: 13 }} />
              <Tooltip content={<ChartTooltip />} cursor={{ fill: '#e2efde', opacity: 0.6 }} isAnimationActive={false} />
              {SERIES.map(([k, label, color]) => <Bar key={k} dataKey={k} name={label} stackId="v" fill={color} maxBarSize={24} shape={shapes[k]} isAnimationActive={false} />)}
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}

const Count = ({ to, icon: Icon, label, value, note }) => (
  <Link to={to} className="group panel flex items-center gap-4 p-5 transition-colors hover:border-field">
    <span className="grid size-12 shrink-0 place-items-center rounded-lg bg-sprout text-field"><Icon className="size-6" aria-hidden /></span>
    <span className="min-w-0"><span className="block text-sm text-muted">{label}</span><span className="wide num block text-3xl leading-tight font-extrabold">{number(value)}</span></span>
    <span className="ml-auto text-right text-sm text-muted">{note}</span>
  </Link>
);

const Figure = ({ label, value, note }) => (
  <div className="p-5"><p className="text-sm text-muted">{label}</p><p className="wide num mt-1 text-xl font-bold sm:text-2xl">{money(value)}</p><p className="mt-1 text-[13px] text-muted">{note}</p></div>
);

export default function Dashboard() {
  const { user } = useAuth();
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const q = useQuery({ queryKey: ['dashboard', year], queryFn: () => api(`/dashboard?year=${year}`), placeholderData: keepPreviousData });
  if (q.isPending) return <Loading />;
  if (q.error && !q.data) return <LoadError error={q.error} onRetry={q.refetch} />;
  const d = q.data;
  const maxMethod = Math.max(...d.paymentMethods.map((m) => m.value), 1);
  const years = d.years.includes(year) ? d.years : [year, ...d.years];

  return (
    <div className="space-y-5">
      <h1 className="sr-only">Dashboard</h1>
      <section className="relative overflow-hidden rounded-2xl bg-forest-900 p-6 text-white sm:p-8" aria-label={`Ventas totales de ${d.year}`}>
        <Furrows className="absolute inset-0 size-full text-forest-800" horizon={0.12} />
        <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-forest-300">Hola, {user.name.split(' ')[0]}. Ventas totales de {d.year}</p>
            <p className="wide num mt-2 text-4xl font-extrabold tracking-tight sm:text-6xl">{money(d.sales.total)}</p>
            <p className="num mt-3 text-[15px] text-[#d5e4d6]">{d.sales.count === 1 ? '1 venta' : `${number(d.sales.count)} ventas`}: {money(d.sales.machines)} en maquinaria y {money(d.sales.lands)} en terrenos</p>
          </div>
          <label className="flex items-center gap-2 text-sm font-medium">Año
            <select value={year} onChange={(e) => setYear(e.target.value)} className="num min-h-10 rounded-lg border border-[#4b7459] bg-forest-900 px-3 font-semibold focus-visible:outline-maize">{years.map((y) => <option key={y}>{y}</option>)}</select>
          </label>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        <Count to="/clientes" icon={Users} label="Total de clientes" value={d.counts.clients} />
        <Count to="/maquinarias" icon={Tractor} label="Total de maquinaria" value={d.counts.machines} note={<><strong className="num text-ink">{d.counts.available}</strong> disponibles<br /><strong className="num text-ink">{d.counts.sold}</strong> vendidas</>} />
        <Count to="/terrenos" icon={LandPlot} label="Total de terrenos" value={d.counts.lands} />
      </div>

      <section className="panel grid divide-line max-sm:divide-y sm:grid-cols-2 sm:[&>*:nth-child(even)]:border-l sm:[&>*:nth-child(n+3)]:border-t xl:grid-cols-4 xl:[&>*]:border-line xl:[&>*+*]:border-l xl:[&>*:nth-child(n+3)]:border-t-0" aria-label="Cifras clave">
        <Figure label={`Ganancia en maquinaria, ${d.year}`} value={d.machineProfit} note={d.salesWithoutMachines ? `No incluye ${d.salesWithoutMachines} ${d.salesWithoutMachines === 1 ? 'venta sin maquinaria asignada' : 'ventas sin maquinaria asignada'}` : 'Precio de venta menos costo de importación'} />
        <Figure label={`Gastos operativos, ${d.year}`} value={d.expenses} note="Jornadas, viajes, combustible y hospedaje" />
        <Figure label="Por cobrar" value={d.receivable.total} note={d.receivable.count === 1 ? '1 cuenta con saldo' : `${number(d.receivable.count)} cuentas con saldo`} />
        <Figure label="Inventario disponible" value={d.stockValue} note={`Costo de ${number(d.counts.available)} ${d.counts.available === 1 ? 'equipo' : 'equipos'} sin vender`} />
      </section>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <SalesChart data={d} />
        <section className="panel min-w-0 p-5 sm:p-6" aria-labelledby="cobros">
          <div className="flex items-center justify-between"><h2 id="cobros" className="text-lg font-bold">Mayores saldos</h2><Link to="/reportes?tipo=cobros" className="flex min-h-9 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-field hover:bg-sprout">Ver todos<ArrowRight className="size-4" aria-hidden /></Link></div>
          {d.debtors.length === 0 ? <p className="py-10 text-center text-muted">Nadie tiene saldo pendiente.</p> : (
            <ul className="mt-3 divide-y divide-line">
              {d.debtors.map((x) => {
                const paid = x.total ? Math.round((1 - x.balance / x.total) * 100) : 0;
                return (
                  <li key={x.id}><Link to={`/${x.type}?ver=${x.id}`} className="-mx-2 block rounded-lg px-2 py-3 hover:bg-canvas">
                    <span className="flex justify-between gap-3"><span className="truncate font-semibold">{x.name}</span><span className="num font-semibold">{money(x.balance)}</span></span>
                    <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-sprout"><span className="block h-full rounded-full bg-field" style={{ width: `${paid}%` }} /></span>
                    <span className="num mt-1.5 block text-[13px] text-muted">{x.code} · pagó {paid} % de {money(x.total)}</span>
                  </Link></li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <section className="panel min-w-0 p-5 sm:p-6" aria-labelledby="metodos">
          <h2 id="metodos" className="text-lg font-bold">Métodos de pago, {d.year}</h2>
          <p className="mt-0.5 text-sm text-muted">Ventas de maquinaria según su método.</p>
          {d.paymentMethods.length === 0 ? <p className="py-10 text-center text-muted">Sin ventas este año.</p> : (
            <ul className="mt-4 space-y-4">
              {d.paymentMethods.map((m) => (
                <li key={m.method}>
                  <span className="flex justify-between text-[15px]"><span>{PAYMENT[m.method]}</span><span className="num font-semibold">{money(m.value)}</span></span>
                  <span className="mt-1.5 block h-3"><span className="block h-full rounded-r bg-field" style={{ width: `${(m.value / maxMethod) * 100}%` }} /></span>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="panel min-w-0 p-5 sm:p-6 xl:col-span-2" aria-labelledby="actividad">
          <h2 id="actividad" className="text-lg font-bold">Últimos registros</h2>
          {d.activity.length === 0 ? <p className="py-10 text-center text-muted">Lo que registres aparecerá aquí. <Link to="/maquinarias" className="font-semibold text-field underline underline-offset-2">Empieza por la maquinaria</Link>.</p> : (
            <ul className="mt-2 divide-y divide-line">
              {d.activity.map((a) => {
                const Icon = ICONS[a.type];
                return (
                  <li key={a.id}><Link to={`/${a.type}?ver=${a.id}`} className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-2.5 hover:bg-canvas">
                    <Icon className="size-5 shrink-0 text-field" aria-hidden />
                    <span className="min-w-0 flex-1"><span className="block truncate text-[15px]"><span className="text-muted">{ADDED[a.type]}</span> <span className="font-semibold">{a.name}</span></span><span className="block text-[13px] text-muted">{a.code} · {new Date(a.at).toLocaleDateString('es', { day: 'numeric', month: 'short', year: 'numeric' })}</span></span>
                    <span className="num text-[15px] font-semibold">{money(a.amount)}</span>
                  </Link></li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
