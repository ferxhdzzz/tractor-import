import { LogOut } from 'lucide-react';
import { Button, Input } from '../components/ui.jsx';
import { alertSuccess } from '../lib/alerts.js';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { useForm } from '../lib/useForm.js';
import { useState } from 'react';

const Row = ({ title, note, children }) => (
  <section className="grid gap-5 border-t border-line py-8 first:border-0 first:pt-0 last:pb-0 lg:grid-cols-[260px_1fr] lg:gap-10">
    <div><h2 className="text-xl font-bold text-forest">{title}</h2><p className="mt-1 text-muted">{note}</p></div>
    {children}
  </section>
);

function Profile() {
  const { user, setUser } = useAuth();
  const form = useForm({ name: user.name, email: user.email, currentPassword: '' });
  const emailChanged = form.values.email.trim().toLowerCase() !== user.email;
  return (
    <form noValidate className="max-w-lg space-y-4" onSubmit={form.submit(async (p) => { const r = await api('/auth/profile', { method: 'PUT', body: p }); setUser(r.user); form.set('currentPassword', ''); alertSuccess('¡Datos guardados!', 'Tu perfil quedó actualizado.'); })}>
      <Input form={form} name="name" label="Nombre" required autoComplete="name" />
      <Input form={form} name="email" label="Correo" type="email" required autoComplete="email" />
      {emailChanged && <Input form={form} name="currentPassword" label="Contraseña actual" type="password" required autoComplete="current-password" hint="La pedimos porque este correo sirve para entrar y recuperar la cuenta." />}
      <Button type="submit" busy={form.busy}>Guardar Cambios</Button>
    </form>
  );
}

function Password({ onDone }) {
  const form = useForm({ currentPassword: '', password: '', confirm: '' });
  const mismatch = form.values.confirm && form.values.password !== form.values.confirm;
  return (
    <form noValidate className="max-w-lg space-y-4" onSubmit={form.submit(async ({ confirm, ...p }) => {
      if (p.password !== confirm) throw Object.assign(new Error('Las contraseñas no coinciden.'), { fields: { confirm: 'Escribe la misma contraseña.' } });
      await api('/auth/password', { method: 'PUT', body: p });
      alertSuccess('¡Contraseña actualizada!', 'Las demás sesiones se cerraron.');
      onDone();
    })}>
      <Input form={form} name="currentPassword" label="Contraseña actual" type="password" required autoComplete="current-password" />
      <Input form={form} name="password" label="Contraseña nueva" type="password" required autoComplete="new-password" hint="Mínimo 8 caracteres." />
      <Input form={form} name="confirm" label="Confirmar contraseña nueva" type="password" required autoComplete="new-password" hint={mismatch ? 'Aún no coincide con la contraseña nueva.' : undefined} />
      <Button type="submit" busy={form.busy}>Cambiar contraseña</Button>
    </form>
  );
}

export default function Settings() {
  const { logout } = useAuth();
  const [version, setVersion] = useState(0);
  return (
    <>
      <h1 className="text-3xl font-bold text-forest">Ajustes</h1>
      <div className="panel mt-6 p-5 sm:p-8">
        <Row title="Perfil" note="El nombre y el correo con el que entras."><Profile /></Row>
        <Row title="Contraseña" note="Al cambiarla se cierran las sesiones abiertas en otros equipos."><Password key={version} onDone={() => setVersion((v) => v + 1)} /></Row>
        <Row title="Sesión" note="Sal del sistema en este equipo."><div><Button variant="secondary" icon={LogOut} onClick={logout}>Cerrar sesión</Button></div></Row>
      </div>
    </>
  );
}
