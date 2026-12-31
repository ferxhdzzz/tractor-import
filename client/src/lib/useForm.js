import { useCallback, useRef, useState } from 'react';
import { alertError, alertWarning } from './alerts.js';
import { parseAmount } from './format.js';
 
/** Estado de formulario: valores como texto, errores por campo y conversión de montos al enviar. */
export function useForm(initial, { amounts = [] } = {}) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const start = useRef(JSON.stringify(initial));
 
  const set = useCallback((name, value) => {
    setValues((v) => ({ ...v, [name]: value }));
    setErrors((e) => (e[name] ? { ...e, [name]: undefined } : e));
  }, []);
 
  const submit = (send) => async (event) => {
    event?.preventDefault();
    if (busy) return;
    const form = event?.currentTarget;
    const focusError = () => setTimeout(() => form?.querySelector('[aria-invalid="true"]')?.focus(), 0);
    const payload = { ...values };
    const bad = {};
    for (const k of amounts) {
      payload[k] = parseAmount(values[k]);
      if (Number.isNaN(payload[k])) bad[k] = 'Escribe un número válido, por ejemplo 1250.50.';
    }
    setErrors(bad);
    if (Object.keys(bad).length) {
      await alertWarning('Revisa el formulario', Object.values(bad)[0]);
      return focusError();
    }
    setBusy(true);
    try {
      await send(payload);
    } catch (err) {
      setErrors(err.fields ?? {});
      setBusy(false);
      await (err.fields && Object.keys(err.fields).length ? alertWarning('Revisa el formulario', err.message) : alertError(err.message, 'No se pudo completar'));
      focusError();
    } finally {
      setBusy(false);
    }
  };
 
  return { values, set, errors, busy, submit, dirty: JSON.stringify(values) !== start.current };
}
 