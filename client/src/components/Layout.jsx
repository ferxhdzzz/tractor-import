import { ChartNoAxesColumn, LandPlot, LayoutDashboard, LogOut, Menu, Package, Receipt, Settings, Tractor, Users, X } from 'lucide-react';
import { Suspense, useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../lib/auth.jsx';
import { Logo } from './Brand.jsx';
import { cx, Loading } from './ui.jsx';

export const NAV = [
  ['/', 'Dashboard', LayoutDashboard],
  ['/maquinarias', 'Maquinarias', Tractor],
  ['/clientes', 'Clientes', Users],
  ['/gastos', 'Gastos operativos', Receipt],
  ['/terrenos', 'Terrenos', LandPlot],
  ['/articulos', 'Artículos varios', Package],
  ['/reportes', 'Reportes', ChartNoAxesColumn],
  ['/ajustes', 'Ajustes', Settings],
];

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
    <div className="lg:pl-64 print:pl-0">
      <a href="#contenido" className="sr-only z-50 rounded-lg bg-white px-4 py-2 focus:not-sr-only focus:fixed focus:top-3 focus:left-3">Ir al contenido</a>
      <header className="sticky top-0 z-20 flex items-center justify-between bg-forest-900 px-4 py-3 text-white lg:hidden print:hidden">
        <Logo />
        <button type="button" onClick={() => setOpen(true)} aria-label="Abrir menú" aria-expanded={open} className="grid size-11 place-items-center rounded-lg hover:bg-forest-800"><Menu aria-hidden /></button>
      </header>
      {open && <div className="fixed inset-0 z-30 bg-forest-950/60 lg:hidden" onClick={() => setOpen(false)} />}
      <aside className={cx('fixed inset-y-0 left-0 z-40 flex w-64 flex-col overflow-y-auto bg-forest-900 text-white transition-[translate,visibility] duration-200 lg:visible lg:translate-x-0 print:hidden', open ? 'visible translate-x-0' : 'invisible -translate-x-full')}>
        <div className="flex items-center justify-between px-5 pt-6 pb-7">
          <Logo />
          <button type="button" onClick={() => setOpen(false)} aria-label="Cerrar menú" className="grid size-10 place-items-center rounded-lg hover:bg-forest-800 lg:hidden"><X aria-hidden /></button>
        </div>
        <nav aria-label="Principal" className="flex-1 space-y-1 px-3">
          {NAV.map(([to, label, Icon]) => (
            <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => cx('flex min-h-11 items-center gap-3 rounded-lg px-3 text-[15px] font-medium transition-colors focus-visible:outline-maize', isActive ? 'bg-field text-white' : 'text-[#d5e4d6] hover:bg-forest-800')}>
              <Icon className="size-5" aria-hidden />{label}
            </NavLink>
          ))}
        </nav>
        <div className="m-3 border-t border-forest-800 pt-3">
          <div className="px-3 pb-2"><p className="truncate text-sm font-semibold">{user.name}</p><p className="truncate text-[13px] text-forest-300">{user.email}</p></div>
          <button type="button" onClick={logout} className="flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-[15px] font-medium text-[#d5e4d6] hover:bg-forest-800"><LogOut className="size-5" aria-hidden />Cerrar sesión</button>
        </div>
      </aside>
      <main id="contenido" className="mx-auto max-w-[1360px] px-4 py-6 sm:px-6 lg:px-10 lg:py-9 print:max-w-none print:p-0">
        <Suspense fallback={<Loading />}><Outlet /></Suspense>
      </main>
    </div>
  );
}
