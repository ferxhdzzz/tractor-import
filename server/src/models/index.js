import mongoose from 'mongoose';
import { multiply, subtract, sum } from '../lib/money.js';
import { normalize } from '../lib/text.js';

const { Schema, model } = mongoose;
const money = { type: Number, default: 0, min: 0 };
const text = { type: String, default: '' };

const Counter = model('Counter', new Schema({ _id: String, seq: { type: Number, default: 0 } }));

/** Campos comunes: código legible (MAQ-0001), texto de búsqueda y totales calculados aquí, nunca en el navegador. */
function record(fields, { prefix, search, compute }) {
  const schema = new Schema(
    { code: { type: String, unique: true }, search: { type: String, select: false }, ...fields },
    { timestamps: true },
  );
  schema.pre('validate', async function () {
    compute?.(this);
    if (!this.code) {
      const counter = await Counter.findOneAndUpdate(
        { _id: prefix },
        { $inc: { seq: 1 } },
        { upsert: true, returnDocument: 'after' },
      );
      this.code = `${prefix}-${String(counter.seq).padStart(4, '0')}`;
    }
    this.search = normalize([this.code, ...search.map((k) => this[k])].join(' '));
  });
  return schema;
}

export const MACHINE_COSTS = [
  'machineCost', 'originTransport', 'seaTransport', 'taxes', 'customsFees', 'localTransport', 'unloadingCost',
];
const machineSchema = record(
  {
    name: { type: String, required: true },
    serialNumber: text,
    purchaseDate: text,
    ...Object.fromEntries(MACHINE_COSTS.map((k) => [k, money])),
    finalPrice: money,
    description: text,
    notes: text,
    images: [{ type: Schema.Types.ObjectId, ref: 'Image' }],
  },
  {
    prefix: 'MAQ',
    search: ['name', 'serialNumber'],
    compute: (d) => { d.finalPrice = sum(...MACHINE_COSTS.map((k) => d[k])); },
  },
);
machineSchema.index(
  { serialNumber: 1 },
  { unique: true, partialFilterExpression: { serialNumber: { $gt: '' } } },
);
export const Machine = model('Machine', machineSchema);

const clientSchema = record(
  {
    name: { type: String, required: true },
    machines: [{ type: Schema.Types.ObjectId, ref: 'Machine' }],
    purchaseDate: { type: String, required: true, index: true },
    finalPrice: money,
    paymentMethod: { type: String, required: true },
    hasDeposit: { type: Boolean, default: false },
    depositAmount: money,
    depositDate: text,
    balance: money,
    notes: text,
  },
  {
    prefix: 'CLI',
    search: ['name'],
    compute: (d) => { d.balance = subtract(d.finalPrice, d.hasDeposit ? d.depositAmount : 0); },
  },
);
// La base garantiza que una maquinaria no se venda a dos clientes, aun con peticiones simultáneas.
clientSchema.index(
  { machines: 1 },
  { unique: true, partialFilterExpression: { 'machines.0': { $exists: true } } },
);
export const Client = model('Client', clientSchema);

export const EXPENSE_EXTRAS = ['fuel', 'landFare', 'airFare', 'seaFare', 'transportRental', 'lodging'];
export const Expense = model('Expense', record(
  {
    name: { type: String, required: true },
    mode: { type: String, enum: ['dias', 'horas'], required: true },
    quantity: { type: Number, required: true },
    unitCost: money,
    date: { type: String, required: true, index: true },
    ...Object.fromEntries(EXPENSE_EXTRAS.map((k) => [k, money])),
    labor: money,
    total: money,
    notes: text,
  },
  {
    prefix: 'GAS',
    search: ['name'],
    compute: (d) => {
      d.labor = multiply(d.quantity, d.unitCost);
      d.total = sum(d.labor, ...EXPENSE_EXTRAS.map((k) => d[k]));
    },
  },
));

export const Land = model('Land', record(
  {
    mode: { type: String, enum: ['contado', 'promesa'], required: true },
    clientName: { type: String, required: true },
    phone: { type: String, required: true },
    address: { type: String, required: true },
    dimension: { type: String, required: true },
    date: { type: String, required: true, index: true },
    cost: money,
    paid: money,
    balance: money,
    installments: { type: Number, default: 0 },
    monthlyPayment: money,
    notes: text,
  },
  {
    prefix: 'TER',
    search: ['clientName', 'phone', 'address'],
    compute: (d) => { d.balance = subtract(d.cost, d.paid); },
  },
));

export const Item = model('Item', record(
  { name: { type: String, required: true }, unitPrice: money, taxes: money, transport: money, finalPrice: money },
  {
    prefix: 'ART',
    search: ['name'],
    compute: (d) => { d.finalPrice = sum(d.unitPrice, d.taxes, d.transport); },
  },
));

export const Image = model('Image', new Schema(
  { machine: { type: Schema.Types.ObjectId, ref: 'Machine', index: true }, full: Buffer, thumb: Buffer },
  { timestamps: true },
));

export const User = model('User', new Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    passwordHash: { type: String, required: true, select: false },
    // Al cambiar la clave aumenta y todas las sesiones anteriores dejan de valer.
    sessionVersion: { type: Number, default: 0 },
    reset: {
      type: new Schema({ hash: String, expiresAt: Date, attempts: Number, sentAt: Date }, { _id: false }),
      select: false,
    },
  },
  { timestamps: true },
));
