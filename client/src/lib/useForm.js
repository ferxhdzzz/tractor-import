import { useCallback, useRef, useState } from 'react';
import { parseAmount } from './format.js';

/** Estado de formulario: valores como texto, errores por campo y conversión de montos al enviar. */
export function useForm(initial, { amounts = [] } = {}) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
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
    setFormError('');
    if (Object.keys(bad).length) return focusError();
    setBusy(true);
    try {
      await send(payload);
    } catch (err) {
      setErrors(err.fields ?? {});
      setFormError(err.message);
      focusError();
    } finally {
      setBusy(false);
    }
  };

  return { values, set, errors, formError, busy, submit, dirty: JSON.stringify(values) !== start.current };
}
