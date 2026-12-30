import { ArrowLeft, Eye, EyeOff } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Furrows, Logo } from '../components/Brand.jsx';
import { Button, FormError, Input, useToast } from '../components/ui.jsx';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { useForm } from '../lib/useForm.js';

const Shell = ({ children }) => (
  <div className="grid min-h-dvh bg-white lg:grid-cols-[1.15fr_1fr]">
    <div className="relative flex min-h-52 flex-col overflow-hidden bg-forest-900 p-6 text-white sm:p-10 lg:min-h-0 lg:p-14">
      <Furrows className="absolute inset-0 size-full text-forest-800" horizon={0.42} />
      <br /><br /><br /><br /><br /><br />
      <Logo className="relative" />
    </div>
    <main className="flex items-start justify-center px-5 py-10 sm:px-10 lg:items-center"><div className="w-full max-w-sm">{children}</div></main>
  </div>
);
const Heading = ({ title, children }) => <div className="mb-7"><h1 className="wide text-2xl font-extrabold tracking-tight">{title}</h1><p className="mt-1.5 text-muted">{children}</p></div>;

function PasswordInput({ form, name, label, autoComplete, hint }) {
  const [show, setShow] = useState(false);
  const Icon = show ? EyeOff : Eye;
  return (
    <div className="relative">
      <Input form={form} name={name} label={label} type={show ? 'text' : 'password'} required autoComplete={autoComplete} hint={hint} style={{ paddingRight: 48 }} />
      <button type="button" onClick={() => setShow(!show)} aria-label={show ? 'Ocultar contraseña' : 'Mostrar contraseña'} className="absolute top-[26px] right-0.5 grid size-11 place-items-center text-muted hover:text-ink"><Icon className="size-[18px]" aria-hidden /></button>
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
        <FormError>{form.formError}</FormError>
        <Button type="submit" busy={form.busy} className="w-full">Entrar</Button>
      </form>
      <Link to="/recuperar" className="mt-5 inline-block text-[15px] font-semibold text-field underline-offset-4 hover:underline">Olvidé mi contraseña</Link>
    </Shell>
  );
}

function ResendButton({ email, seconds, onSent }) {
  const [left, setLeft] = useState(seconds);
  const toast = useToast();
  useEffect(() => { if (left <= 0) return undefined; const t = setTimeout(() => setLeft(left - 1), 1000); return () => clearTimeout(t); }, [left]);
  const resend = async () => {
    try {
      const r = await api('/auth/forgot', { method: 'POST', body: { email } });
      setLeft(r.resendIn);
      onSent();
    } catch (e) { toast(e.message, 'error'); }
  };
  return left > 0 ? <p className="num text-sm text-muted">Puedes pedir otro código en {left} s.</p> : <button type="button" onClick={resend} className="text-sm font-semibold text-field underline-offset-4 hover:underline">Enviar otro código</button>;
}

export function Recover() {
  const [step, setStep] = useState({ name: 'email' });
  const navigate = useNavigate();
  const toast = useToast();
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
            <FormError>{email.formError}</FormError>
            <Button type="submit" busy={email.busy} className="w-full">Enviar código</Button>
          </form>
        </>
      )}
      {step.name === 'code' && (
        <>
          <Heading title="Revisa tu correo">Si {step.email} está registrado, recibirás un código de 6 dígitos. Vence en 15 minutos.</Heading>
          <form noValidate className="space-y-5" onSubmit={code.submit(async (p) => { const r = await api('/auth/verify-code', { method: 'POST', body: { email: step.email, code: p.code } }); setStep({ ...step, name: 'password', token: r.token }); })}>
            <Input form={code} name="code" label="Código" inputMode="numeric" autoComplete="one-time-code" maxLength={6} autoFocus required className="[&_input]:num [&_input]:py-3 [&_input]:text-center [&_input]:text-2xl [&_input]:font-bold [&_input]:tracking-[0.4em]" />
            <FormError>{code.formError}</FormError>
            <Button type="submit" busy={code.busy} className="w-full">Validar código</Button>
            <ResendButton email={step.email} seconds={step.resendIn} onSent={() => toast('Pedimos un código nuevo.')} />
          </form>
        </>
      )}
      {step.name === 'password' && (
        <>
          <Heading title="Crea tu contraseña nueva">Después volverás a iniciar sesión con ella.</Heading>
          <form noValidate className="space-y-5" onSubmit={pass.submit(async ({ password, confirm }) => {
            if (password !== confirm) throw Object.assign(new Error('Las contraseñas no coinciden.'), { fields: { confirm: 'Escribe la misma contraseña.' } });
            await api('/auth/reset', { method: 'POST', body: { token: step.token, password } });
            toast('Contraseña actualizada. Ya puedes entrar.');
            navigate('/login', { state: { email: step.email } });
          })}>
            <input type="email" autoComplete="username" value={step.email} readOnly hidden />
            <PasswordInput form={pass} name="password" label="Contraseña nueva" autoComplete="new-password" hint="Mínimo 8 caracteres." />
            <PasswordInput form={pass} name="confirm" label="Confirmar contraseña" autoComplete="new-password" />
            <FormError>{pass.formError}</FormError>
            <Button type="submit" busy={pass.busy} className="w-full">Guardar contraseña</Button>
          </form>
        </>
      )}
      <Link to="/login" className="mt-6 inline-flex items-center gap-1.5 text-[15px] font-semibold text-muted hover:text-ink"><ArrowLeft className="size-4" aria-hidden />Volver a iniciar sesión</Link>
    </Shell>
  );
}
