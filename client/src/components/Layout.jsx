import { Menu, X } from 'lucide-react';
import { Suspense, useEffect, useState } from 'react';
import { FaBox, FaChartColumn, FaCirclePlus, FaCompass, FaGear, FaRightFromBracket, FaTags, FaTruck, FaUsers } from 'react-icons/fa6';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../lib/auth.jsx';
import { Emblem, Logo } from './Brand.jsx';
import { cx, Loading } from './ui.jsx';
 
const NAV = [
  ['/', 'Menú', FaCompass],
  ['/maquinarias', 'Maquinarias', FaBox],
  ['/clientes', 'Clientes', FaUsers],
  ['/gastos', 'Gastos Operativos', FaTruck],
  ['/terrenos', 'Terrenos', FaTags],
  ['/articulos', 'Artículos Varios', FaCirclePlus],
  ['/reportes', 'Reportes', FaChartColumn],
  ['/ajustes', 'Ajustes', FaGear],
];
const item = 'flex min-h-11 w-full items-center gap-4 rounded-lg px-4 text-[17px] transition-colors';
 
export default function Layout() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => { setOpen(false); window.scrollTo(0, 0); }, [pathname]);
  useEffect(() => {
    if (!open) return undefined;
    const esc = (e) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [open]);
 
  return (
    <div className="lg:pl-[292px] print:pl-0">
      <a href="#contenido" className="sr-only z-50 rounded-lg bg-white px-4 py-2 focus:not-sr-only focus:fixed focus:top-3 focus:left-3">Ir al contenido</a>
      <header className="flex items-center justify-between gap-3 px-4 pt-4 sm:px-6 lg:px-9 lg:pt-6 print:hidden">
        <button type="button" onClick={() => setOpen(true)} aria-label="Abrir menú" aria-expanded={open} className="grid size-11 place-items-center rounded-lg bg-white shadow-card lg:hidden"><Menu aria-hidden /></button>
        <Link to="/ajustes" className="ml-auto flex min-w-0 items-center gap-3 rounded-lg px-2 py-1 font-bold hover:bg-white/50"><Emblem className="size-9 object-contain" /><span className="truncate">{user.name}</span></Link>
      </header>
      {open && <div className="fixed inset-0 z-30 bg-forest-dark/50 backdrop-blur-sm lg:hidden" onClick={() => setOpen(false)} />}
      <aside className={cx('fixed inset-y-3 left-3 z-40 flex w-[264px] flex-col overflow-y-auto rounded-3xl bg-white px-5 py-6 shadow-card transition-[translate,visibility] duration-200 lg:visible lg:inset-y-5 lg:left-5 lg:translate-x-0 print:hidden', open ? 'visible translate-x-0' : 'invisible -translate-x-[110%]')}>
        <div className="flex items-center gap-2.5 pb-6">
          <Logo className="w-[92px]" />
          <span className="border-l border-ink/60 pl-2 text-[15px] leading-4">Administrador</span>
          <button type="button" onClick={() => setOpen(false)} aria-label="Cerrar menú" className="absolute top-3 right-3 grid size-10 place-items-center rounded-lg hover:bg-mint lg:hidden"><X aria-hidden /></button>
        </div>
        <nav aria-label="Principal" className="flex-1 space-y-1.5">
          {NAV.map(([to, label, Icon]) => (
            <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => cx(item, isActive ? 'bg-forest text-white' : 'hover:bg-mint')}>
              <Icon className="size-[18px] shrink-0" aria-hidden />{label}
            </NavLink>
          ))}
        </nav>
        <button type="button" onClick={logout} className={cx(item, 'mt-6 shrink-0 hover:bg-mint')}><FaRightFromBracket className="size-[18px]" aria-hidden />Cerrar sesión</button>
      </aside>
      <main id="contenido" className="mx-auto max-w-[1360px] px-4 py-6 sm:px-6 lg:px-9 lg:pt-8 lg:pb-12 print:max-w-none print:p-0">
        <Suspense fallback={<Loading />}><Outlet /></Suspense>
      </main>
    </div>
  );
}
 