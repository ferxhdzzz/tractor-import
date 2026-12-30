/** Suma en centavos para no arrastrar errores de punto flotante. */
export const toCents = (n) => Math.round((Number(n) || 0) * 100);
export const sum = (...values) => values.reduce((acc, v) => acc + toCents(v), 0) / 100;
export const subtract = (a, b) => (toCents(a) - toCents(b)) / 100;
export const multiply = (qty, price) => Math.round((Number(qty) || 0) * toCents(price)) / 100;
