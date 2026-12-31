import { ArrowLeft, Eye, EyeOff } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Logo } from '../components/Brand.jsx';
import { Button, Input } from '../components/ui.jsx';
import { alertError, alertSuccess } from '../lib/alerts.js';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { useForm } from '../lib/useForm.js';

const Shell = ({ children }) => (
  <main className="grid min-h-dvh place-items-center px-4 py-8">
    <div className="w-full max-w-md rounded-3xl bg-white p-7 shadow-card sm:p-10">
      <Logo className="mx-auto mb-7" />
      {children}
    </div>
  </main>
);
const Heading = ({ title, children }) => <div className="mb-6 text-center"><h1 className="text-2xl font-bold text-forest">{title}</h1><p className="mt-1 text-muted">{children}</p></div>;

function PasswordInput({ form, name, label, autoComplete, hint }) {
  const [show, setShow] = useState(false);
  const Icon = show ? EyeOff : Eye;
  return (
    <div className="relative">
      <Input form={form} name={name} label={label} type={show ? 'text' : 'password'} required autoComplete={autoComplete} hint={hint} style={{ paddingRight: 48 }} />
      <button type="button" onClick={() => setShow(!show)} aria-label={show ? 'Ocultar contraseña' : 'Mostrar contraseña'} className="absolute top-7 right-0.5 grid size-11 place-items-center text-muted hover:text-ink"><Icon className="size-[18px]" aria-hidden /></button>
    </div>
  );
}

export function Login() {
  const { setUser } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const form = useForm({ email: location.state?.email ?? '', password: '' });
  return (
    <Shell>
      <Heading title="Iniciar sesión">Entra con tu cuenta de administración.</Heading>
      <form noValidate className="space-y-5" onSubmit={form.submit(async (p) => { const r = await api('/auth/login', { method: 'POST', body: p }); navigate(location.state?.from ?? '/', { replace: true }); setUser(r.user); })}>
        <Input form={form} name="email" label="Correo" type="email" required autoComplete="username" autoFocus />
        <PasswordInput form={form} name="password" label="Contraseña" autoComplete="current-password" />
        <Button type="submit" busy={form.busy} className="w-full">Entrar</Button>
      </form>
      <Link to="/recuperar" className="mx-auto mt-5 block w-fit font-semibold text-field-dark underline-offset-4 hover:underline">Olvidé mi contraseña</Link>
    </Shell>
  );
}

function ResendButton({ email, seconds, onSent }) {
  const [left, setLeft] = useState(seconds);
  useEffect(() => { if (left <= 0) return undefined; const t = setTimeout(() => setLeft(left - 1), 1000); return () => clearTimeout(t); }, [left]);
  const resend = async () => {
    try {
      const r = await api('/auth/forgot', { method: 'POST', body: { email } });
      setLeft(r.resendIn);
      onSent();
    } catch (e) { alertError(e.message); }
  };
  return left > 0 ? <p className="num text-sm text-muted">Puedes pedir otro código en {left} s.</p> : <button type="button" onClick={resend} className="text-sm font-semibold text-field-dark underline-offset-4 hover:underline">Enviar otro código</button>;
}

export function Recover() {
  const [step, setStep] = useState({ name: 'email' });
  const navigate = useNavigate();
  const email = useForm({ email: '' });
  const code = useForm({ code: '' });
  const pass = useForm({ password: '', confirm: '' });
  return (
    <Shell>
      {step.name === 'email' && (
        <>
          <Heading title="Recuperar contraseña">Escribe el correo de tu cuenta y te enviaremos un código.</Heading>
          <form noValidate className="space-y-5" onSubmit={email.submit(async (p) => { const r = await api('/auth/forgot', { method: 'POST', body: p }); setStep({ name: 'code', email: p.email.trim(), resendIn: r.resendIn }); })}>
            <Input form={email} name="email" label="Correo" type="email" required autoComplete="email" autoFocus />
            <Button type="submit" busy={email.busy} className="w-full">Enviar código</Button>
          </form>
        </>
      )}
      {step.name === 'code' && (
        <>
          <Heading title="Revisa tu correo">Si {step.email} está registrado, recibirás un código de 6 dígitos. Vence en 15 minutos.</Heading>
          <form noValidate className="space-y-5" onSubmit={code.submit(async (p) => { const r = await api('/auth/verify-code', { method: 'POST', body: { email: step.email, code: p.code } }); setStep({ ...step, name: 'password', token: r.token }); })}>
            <Input form={code} name="code" label="Código" inputMode="numeric" autoComplete="one-time-code" maxLength={6} autoFocus required className="[&_input]:py-3 [&_input]:text-center [&_input]:text-2xl [&_input]:font-bold [&_input]:tracking-[0.4em]" />
            <Button type="submit" busy={code.busy} className="w-full">Validar código</Button>
            <ResendButton email={step.email} seconds={step.resendIn} onSent={() => alertSuccess('Código enviado', 'Revisa tu correo de nuevo.')} />
          </form>
        </>
      )}
      {step.name === 'password' && (
        <>
          <Heading title="Crea tu contraseña nueva">Después volverás a iniciar sesión con ella.</Heading>
          <form noValidate className="space-y-5" onSubmit={pass.submit(async ({ password, confirm }) => {
            if (password !== confirm) throw Object.assign(new Error('Las contraseñas no coinciden.'), { fields: { confirm: 'Escribe la misma contraseña.' } });
            await api('/auth/reset', { method: 'POST', body: { token: step.token, password } });
            alertSuccess('¡Contraseña actualizada!', 'Ya puedes entrar con ella.');
            navigate('/login', { state: { email: step.email } });
          })}>
            <input type="email" autoComplete="username" value={step.email} readOnly hidden />
            <PasswordInput form={pass} name="password" label="Contraseña nueva" autoComplete="new-password" hint="Mínimo 8 caracteres." />
            <PasswordInput form={pass} name="confirm" label="Confirmar contraseña" autoComplete="new-password" />
            <Button type="submit" busy={pass.busy} className="w-full">Guardar contraseña</Button>
          </form>
        </>
      )}
      <Link to="/login" className="mx-auto mt-6 flex w-fit items-center gap-1.5 font-semibold text-muted hover:text-ink"><ArrowLeft className="size-4" aria-hidden />Volver a iniciar sesión</Link>
    </Shell>
  );
}
