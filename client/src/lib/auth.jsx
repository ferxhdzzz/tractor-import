const full = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const compact = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 1 });
export const money = (n) => full.format(n ?? 0);
export const moneyCompact = (n) => compact.format(n ?? 0);
export const number = (n) => new Intl.NumberFormat('en-US').format(n ?? 0);

export const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
export const MONTHS_LONG = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

/** "2026-05-04" → "4 may 2026". Se arma a mano para que la zona horaria no mueva el día. */
export const day = (s) => {
  if (!s) return '—';
  const [y, m, d] = s.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
};
/** "2026-05-11" → "11 de mayo de 2026" */
export const dayLong = (s) => {
  if (!s) return '';
  const [y, m, d] = s.split('-').map(Number);
  return `${d} de ${MONTHS_LONG[m - 1].toLowerCase()} de ${y}`;
};
export const isoDay = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const today = () => isoDay(new Date());

/**
 * Lee montos escritos a mano: "1,250.50", "1.250,50", "1250,5" y "$1250.50".
 * Una coma seguida de uno o dos dígitos al final se toma como decimal. Devuelve NaN si no es un número.
 */
export function parseAmount(raw) {
  let s = String(raw ?? '').replace(/[$\s]/g, '');
  if (!s) return 0;
  s = /,\d{1,2}$/.test(s) ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  return /^\d*\.?\d*$/.test(s) && s !== '.' ? Math.round(Number(s) * 100) / 100 : NaN;
}
export const amountText = (n) => (n ? n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '');
const cents = (v) => Math.round((parseAmount(v) || 0) * 100);
export const total = (...values) => values.reduce((a, v) => a + cents(v), 0) / 100;
export const minus = (a, b) => (cents(a) - cents(b)) / 100;

export const PAYMENT = {
  transferencia: 'Transferencia', efectivo: 'Efectivo', tarjeta: 'Tarjeta', cheque: 'Cheque', money_order: 'Money order',
};
