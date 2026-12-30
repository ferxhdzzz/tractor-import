import { Router } from 'express';
import { HttpError } from '../lib/http.js';
import { subtract, sum } from '../lib/money.js';
import { isDay } from '../lib/schemas.js';
import { Client, Expense, EXPENSE_EXTRAS, Item, Land, Machine } from '../models/index.js';
import { withBuyer, withMachines } from './records.js';

const add = (rows, key) => sum(...rows.map((r) => r[key]));
const total = async (Model, field, match = {}) => {
  const [r] = await Model.aggregate([{ $match: match }, { $group: { _id: null, v: { $sum: `$${field}` }, n: { $sum: 1 } } }]);
  return { value: sum(r?.v), count: r?.n ?? 0 };
};
const between = (field, from, to) => ({ [field]: { $gte: from, $lte: to } });

/** Ventas de maquinaria con su costo de importación y ganancia (nula si la venta no tiene maquinarias asignadas). */
async function salesWithProfit(match) {
  const clients = await withMachines(await Client.find(match).sort({ purchaseDate: 1 }).lean());
  return clients.map((c) => {
    const cost = c.machines.length ? add(c.machines, 'finalPrice') : null;
    return { ...c, cost, profit: cost === null ? null : subtract(c.finalPrice, cost) };
  });
}

async function dashboard(req, res) {
  const year = /^(19|20)\d{2}$/.test(req.query.year) ? req.query.year : String(new Date().getUTCFullYear());
  const [from, to] = [`${year}-01-01`, `${year}-12-31`];
  const byMonth = (Model, dateField, field) =>
    Model.aggregate([
      { $match: between(dateField, from, to) },
      { $group: { _id: { $substrBytes: [`$${dateField}`, 5, 2] }, v: { $sum: `$${field}` } } },
    ]).then((rows) => new Map(rows.map((r) => [r._id, sum(r.v)])));
  const recent = (Model, fields) => Model.find({}, `code createdAt ${fields}`).sort({ createdAt: -1 }).limit(6).lean();

  const [
    clients, machines, lands, items, soldIds, sales, landSales, expenses,
    machineMonths, landMonths, expenseMonths, clientDebt, landDebt, debtors, landDebtors, years,
    rClients, rMachines, rLands, rExpenses,
  ] = await Promise.all([
    Client.countDocuments(), Machine.countDocuments(), Land.countDocuments(), Item.countDocuments(),
    Client.distinct('machines'),
    salesWithProfit(between('purchaseDate', from, to)),
    total(Land, 'cost', between('date', from, to)),
    total(Expense, 'total', between('date', from, to)),
    byMonth(Client, 'purchaseDate', 'finalPrice'), byMonth(Land, 'date', 'cost'), byMonth(Expense, 'date', 'total'),
    total(Client, 'balance', { balance: { $gt: 0 } }), total(Land, 'balance', { balance: { $gt: 0 } }),
    Client.find({ balance: { $gt: 0 } }, 'code name balance finalPrice').sort({ balance: -1 }).limit(5).lean(),
    Land.find({ balance: { $gt: 0 } }, 'code clientName balance cost').sort({ balance: -1 }).limit(5).lean(),
    Promise.all([Client.distinct('purchaseDate'), Land.distinct('date'), Expense.distinct('date')]),
    recent(Client, 'name finalPrice'), recent(Machine, 'name finalPrice'),
    recent(Land, 'clientName cost'), recent(Expense, 'name total'),
  ]);
  const stock = await total(Machine, 'finalPrice', { _id: { $nin: soldIds } });

  const methods = {};
  for (const s of sales) methods[s.paymentMethod] = sum(methods[s.paymentMethod], s.finalPrice);
  const activity = (rows, type, name, amount) =>
    rows.map((r) => ({ id: r._id, type, code: r.code, name: r[name], amount: r[amount], at: r.createdAt }));
  const machineSales = add(sales, 'finalPrice');

  res.json({
    year,
    years: [...new Set([String(new Date().getUTCFullYear()), year, ...years.flat().map((d) => d.slice(0, 4))])].sort().reverse(),
    counts: { clients, machines, lands, items, available: stock.count, sold: machines - stock.count },
    sales: { total: sum(machineSales, landSales.value), machines: machineSales, lands: landSales.value, count: sales.length + landSales.count },
    machineProfit: add(sales.filter((s) => s.profit !== null), 'profit'),
    salesWithoutMachines: sales.filter((s) => s.profit === null).length,
    expenses: expenses.value,
    stockValue: stock.value,
    receivable: { total: sum(clientDebt.value, landDebt.value), count: clientDebt.count + landDebt.count },
    debtors: [
      ...debtors.map((d) => ({ id: d._id, type: 'clientes', code: d.code, name: d.name, balance: d.balance, total: d.finalPrice })),
      ...landDebtors.map((d) => ({ id: d._id, type: 'terrenos', code: d.code, name: d.clientName, balance: d.balance, total: d.cost })),
    ].sort((a, b) => b.balance - a.balance).slice(0, 5),
    months: Array.from({ length: 12 }, (_, i) => {
      const m = String(i + 1).padStart(2, '0');
      return { month: i, machines: machineMonths.get(m) ?? 0, lands: landMonths.get(m) ?? 0, expenses: expenseMonths.get(m) ?? 0 };
    }),
    paymentMethods: Object.entries(methods).map(([method, value]) => ({ method, value })).sort((a, b) => b.value - a.value),
    activity: [
      ...activity(rClients, 'clientes', 'name', 'finalPrice'), ...activity(rMachines, 'maquinarias', 'name', 'finalPrice'),
      ...activity(rLands, 'terrenos', 'clientName', 'cost'), ...activity(rExpenses, 'gastos', 'name', 'total'),
    ].sort((a, b) => b.at - a.at).slice(0, 6),
  });
}

const REPORTS = {
  async resumen(from, to) {
    const [sales, lands, expenses] = await Promise.all([
      salesWithProfit(between('purchaseDate', from, to)),
      Land.find(between('date', from, to)).lean(),
      Expense.find(between('date', from, to)).lean(),
    ]);
    const withCost = sales.filter((s) => s.cost !== null);
    const rows = [
      { concept: 'Ventas de maquinaria', count: sales.length, amount: add(sales, 'finalPrice') },
      { concept: 'Terrenos vendidos al contado', count: lands.filter((l) => l.mode === 'contado').length, amount: add(lands.filter((l) => l.mode === 'contado'), 'cost') },
      { concept: 'Terrenos en promesa de venta', count: lands.filter((l) => l.mode === 'promesa').length, amount: add(lands.filter((l) => l.mode === 'promesa'), 'cost') },
      { concept: 'Costo de importación de la maquinaria vendida', count: withCost.reduce((n, s) => n + s.machines.length, 0), amount: -add(withCost, 'cost') },
      { concept: 'Gastos operativos', count: expenses.length, amount: -add(expenses, 'total') },
    ];
    return { rows, totals: { amount: sum(...rows.map((r) => r.amount)) } };
  },
  async ventas(from, to) {
    const rows = await salesWithProfit(between('purchaseDate', from, to));
    return {
      rows: rows.map((r) => ({ ...r, machines: r.machines.map((m) => m.name).join(', ') })),
      totals: { finalPrice: add(rows, 'finalPrice'), cost: add(rows, 'cost'), profit: add(rows, 'profit'), balance: add(rows, 'balance') },
    };
  },
  async maquinarias(from, to) {
    const rows = await withBuyer(await Machine.find(between('purchaseDate', from, to)).sort({ purchaseDate: 1 }).lean());
    return {
      rows: rows.map((r) => ({
        ...r,
        shipping: sum(r.originTransport, r.seaTransport, r.localTransport, r.unloadingCost),
        duties: sum(r.taxes, r.customsFees),
        status: r.buyer ? `Vendida a ${r.buyer.name}` : 'Disponible',
      })),
      totals: {
        machineCost: add(rows, 'machineCost'),
        shipping: sum(...['originTransport', 'seaTransport', 'localTransport', 'unloadingCost'].map((k) => add(rows, k))),
        duties: sum(add(rows, 'taxes'), add(rows, 'customsFees')),
        finalPrice: add(rows, 'finalPrice'),
      },
    };
  },
  async gastos(from, to) {
    const rows = await Expense.find(between('date', from, to)).sort({ date: 1 }).lean();
    const fares = (r) => sum(r.landFare, r.airFare, r.seaFare);
    return {
      rows: rows.map((r) => ({ ...r, fares: fares(r) })),
      totals: {
        ...Object.fromEntries(['labor', ...EXPENSE_EXTRAS, 'total'].map((k) => [k, add(rows, k)])),
        fares: sum(...rows.map(fares)),
      },
    };
  },
  async terrenos(from, to) {
    const rows = await Land.find(between('date', from, to)).sort({ date: 1 }).lean();
    return { rows, totals: { cost: add(rows, 'cost'), paid: add(rows, 'paid'), balance: add(rows, 'balance') } };
  },
  async cobros() {
    const [clients, lands] = await Promise.all([
      Client.find({ balance: { $gt: 0 } }).lean(), Land.find({ balance: { $gt: 0 } }).lean(),
    ]);
    const rows = [
      ...clients.map((c) => ({ _id: c._id, code: c.code, name: c.name, origin: 'Maquinaria', date: c.purchaseDate, amount: c.finalPrice, paid: c.depositAmount, balance: c.balance })),
      ...lands.map((l) => ({ _id: l._id, code: l.code, name: l.clientName, origin: 'Terreno', date: l.date, amount: l.cost, paid: l.paid, balance: l.balance })),
    ].sort((a, b) => b.balance - a.balance);
    return { rows, totals: { amount: add(rows, 'amount'), paid: add(rows, 'paid'), balance: add(rows, 'balance') } };
  },
  async articulos() {
    const rows = await Item.find().sort({ name: 1 }).lean();
    return { rows, totals: Object.fromEntries(['unitPrice', 'taxes', 'transport', 'finalPrice'].map((k) => [k, add(rows, k)])) };
  },
};

export function insightsRouter() {
  const router = Router();
  router.get('/dashboard', dashboard);
  router.get('/reports/:type', async (req, res) => {
    const type = req.params.type;
    if (!Object.hasOwn(REPORTS, type)) throw new HttpError(404, 'Ese reporte no existe.');
    // Sin fechas, el reporte cubre todo; así también aparecen las maquinarias sin fecha de compra.
    const { from = '', to = '' } = req.query;
    if ((from && !isDay(from)) || (to && !isDay(to))) throw new HttpError(400, 'Las fechas del reporte no son válidas.');
    if (from && to && from > to) throw new HttpError(400, 'La fecha inicial debe ser anterior a la final.');
    res.json(await REPORTS[type](from, to || '9999-12-31'));
  });
  return router;
}
