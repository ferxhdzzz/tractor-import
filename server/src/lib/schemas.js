import { z } from 'zod';

const MAX_MONEY = 1_000_000_000;
const blank = (v) => (v === '' || v === null || v === undefined ? undefined : v);
const twoDecimals = (n) => Math.round(n * 100) / 100;

const moneyBase = (label) =>
  z.coerce
    .number({ error: `${label}: escribe un número válido.` })
    .min(0, `${label}: no puede ser negativo.`)
    .max(MAX_MONEY, `${label}: el monto es demasiado grande.`)
    .transform(twoDecimals);

const money = (label) => z.preprocess((v) => blank(v) ?? 0, moneyBase(label));
const requiredMoney = (label) =>
  z.preprocess(
    (v) => blank(v) ?? 0,
    moneyBase(label).refine((n) => n > 0, `${label}: es obligatorio.`),
  );
const quantity = (label) =>
  z.preprocess(
    (v) => blank(v) ?? 0,
    z.coerce
      .number({ error: `${label}: escribe un número válido.` })
      .positive(`${label}: es obligatorio.`)
      .max(100_000, `${label}: el valor es demasiado grande.`)
      .transform(twoDecimals)
      .refine((n) => n > 0, `${label}: es obligatorio.`),
  );

const required = (label, max = 160) =>
  z.preprocess(
    (v) => v ?? '',
    z.string(`${label}: texto no válido.`).trim().min(1, `${label}: es obligatorio.`).max(max, `${label}: máximo ${max} caracteres.`),
  );
const text = (label, max = 3000) =>
  z.preprocess((v) => v ?? '', z.string(`${label}: texto no válido.`).trim().max(max, `${label}: máximo ${max} caracteres.`));

// Las fechas son días de calendario ("2026-05-14"), sin zona horaria.
export const isDay = (s) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s && s >= '1950-01-01' && s <= '2100-12-31';
};
const day = (label) =>
  z.preprocess((v) => v ?? '', z.string().min(1, `${label}: es obligatoria.`).refine((s) => !s || isDay(s), `${label}: fecha no válida.`));
const optionalDay = (label) =>
  z.preprocess((v) => v ?? '', z.string().refine((s) => !s || isDay(s), `${label}: fecha no válida.`));

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Identificador no válido.');

export const machineSchema = z.object({
  name: required('Nombre de la maquinaria'),
  serialNumber: text('Número de serie', 80),
  purchaseDate: optionalDay('Fecha de compra'),
  machineCost: money('Costo de maquinaria'),
  originTransport: money('Transporte de origen'),
  seaTransport: money('Transporte marítimo'),
  taxes: money('Impuestos'),
  customsFees: money('Trámites aduaneros'),
  localTransport: money('Transporte local'),
  unloadingCost: money('Descarga en destino'),
  description: text('Descripción'),
  notes: text('Observaciones'),
});

export const PAYMENT_METHODS = ['transferencia', 'efectivo', 'tarjeta', 'cheque', 'money_order'];

export const clientSchema = z
  .object({
    name: required('Nombre del cliente'),
    machines: z.preprocess(
      (v) => v ?? [],
      z.array(objectId).max(100, 'Máximo 100 maquinarias por cliente.').transform((ids) => [...new Set(ids)]),
    ),
    purchaseDate: day('Fecha de compra'),
    finalPrice: requiredMoney('Precio final total'),
    paymentMethod: z.enum(PAYMENT_METHODS, 'Selecciona un método de pago.'),
    hasDeposit: z.preprocess((v) => v ?? false, z.boolean()),
    depositAmount: money('Abono inicial'),
    depositDate: optionalDay('Fecha de abono'),
    notes: text('Observaciones'),
  })
  .superRefine((v, ctx) => {
    if (!v.hasDeposit) return;
    const fail = (path, message) => ctx.addIssue({ code: 'custom', path: [path], message });
    if (!v.depositAmount) fail('depositAmount', 'Abono inicial: es obligatorio.');
    if (v.depositAmount > v.finalPrice) fail('depositAmount', 'El abono no puede ser mayor que el precio final.');
    if (!v.depositDate) fail('depositDate', 'Fecha de abono: es obligatoria.');
  })
  .transform((v) => (v.hasDeposit ? v : { ...v, depositAmount: 0, depositDate: '' }));

export const expenseSchema = z.object({
  name: required('Nombre del gasto'),
  mode: z.enum(['dias', 'horas'], 'Selecciona el tipo de cálculo.'),
  quantity: quantity('Cantidad'),
  unitCost: money('Costo por unidad'),
  date: day('Fecha del gasto'),
  fuel: money('Combustible'),
  landFare: money('Pasaje terrestre'),
  airFare: money('Pasaje aéreo'),
  seaFare: money('Pasaje marítimo'),
  transportRental: money('Alquiler de transporte'),
  lodging: money('Hospedaje'),
  notes: text('Observaciones'),
});

export const landSchema = z
  .object({
    mode: z.enum(['contado', 'promesa'], 'Selecciona el tipo de venta.'),
    clientName: required('Nombre del cliente'),
    phone: required('Teléfono de contacto', 40),
    address: required('Dirección del terreno', 300),
    dimension: required('Dimensión del terreno', 80),
    date: day('Fecha'),
    cost: requiredMoney('Costo del terreno'),
    paid: money('Monto abonado'),
    installments: z.preprocess((v) => blank(v) ?? 0, z.coerce.number({ error: 'Número de cuotas: escribe un número válido.' }).int('Número de cuotas: debe ser un número entero.').min(0, 'Número de cuotas: no puede ser negativo.').max(600, 'Número de cuotas: máximo 600.')),
    monthlyPayment: money('Cuota mensual'),
    notes: text('Observaciones'),
  })
  .superRefine((v, ctx) => {
    const fail = (path, message) => ctx.addIssue({ code: 'custom', path: [path], message });
    if (v.paid > v.cost) fail('paid', 'El monto abonado no puede ser mayor que el costo.');
    if (v.mode === 'promesa') {
      if (!v.installments) fail('installments', 'Número de cuotas: es obligatorio.');
      if (!v.monthlyPayment) fail('monthlyPayment', 'Cuota mensual: es obligatoria.');
    }
  })
  .transform((v) => (v.mode === 'promesa' ? v : { ...v, installments: 0, monthlyPayment: 0 }));

export const itemSchema = z.object({
  name: required('Nombre del artículo'),
  unitPrice: requiredMoney('Precio unitario'),
  taxes: money('Impuestos'),
  transport: money('Transporte'),
});

const email = z.preprocess(
  (v) => (typeof v === 'string' ? v.trim().toLowerCase() : ''),
  z.email('Escribe un correo válido.').max(200),
);
// bcrypt solo usa los primeros 72 bytes, así que no se aceptan claves más largas.
const password = z
  .string('Escribe una contraseña.')
  .min(8, 'La contraseña debe tener al menos 8 caracteres.')
  .refine((s) => Buffer.byteLength(s) <= 72, 'La contraseña es demasiado larga.');
const someString = (message) => z.string(message).min(1, message).max(1000, message);

export const adminSchema = z.object({ name: required('Nombre', 100), email, password });
export const loginSchema = z.object({ email, password: someString('Escribe tu contraseña.') });
export const profileSchema = z.object({
  name: required('Nombre', 100),
  email,
  currentPassword: z.string().max(1000).optional(),
});
export const passwordSchema = z.object({ currentPassword: someString('Escribe tu contraseña actual.'), password });
export const forgotSchema = z.object({ email });
export const verifySchema = z.object({
  email,
  code: z.string('Escribe el código.').trim().regex(/^\d{6}$/, 'El código tiene 6 dígitos.'),
});
export const resetSchema = z.object({ token: someString('Falta la validación del código.'), password });
