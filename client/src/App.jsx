import { lazy } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import { LoadError, Loading } from './components/ui.jsx';
import { useAuth } from './lib/auth.jsx';
import { Login, Recover } from './pages/Access.jsx';

const Dashboard = lazy(() => import('./pages/Dashboard.jsx'));
const Machines = lazy(() => import('./pages/Machines.jsx'));
const Clients = lazy(() => import('./pages/Clients.jsx'));
const Expenses = lazy(() => import('./pages/Expenses.jsx'));
const Lands = lazy(() => import('./pages/Lands.jsx'));
const Items = lazy(() => import('./pages/Items.jsx'));
const Reports = lazy(() => import('./pages/Reports.jsx'));
const Settings = lazy(() => import('./pages/Settings.jsx'));

export default function App() {
  const { user, isPending, error, refetch } = useAuth();
  const location = useLocation();
  if (isPending) return <Loading />;
  if (error) return <LoadError error={error} onRetry={refetch} />;
  if (!user) {
    return (
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/recuperar" element={<Recover />} />
        <Route path="*" element={<Navigate to="/login" replace state={{ from: location.pathname + location.search }} />} />
      </Routes>
    );
  }
  const from = location.state?.from;
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="maquinarias" element={<Machines />} />
        <Route path="clientes" element={<Clients />} />
        <Route path="gastos" element={<Expenses />} />
        <Route path="terrenos" element={<Lands />} />
        <Route path="articulos" element={<Items />} />
        <Route path="reportes" element={<Reports />} />
        <Route path="ajustes" element={<Settings />} />
        <Route path="login" element={<Navigate to={from ?? '/'} replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
