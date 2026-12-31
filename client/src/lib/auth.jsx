import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect } from 'react';
import { alertError, confirmAction } from './alerts.js';
import { api, setUnauthorizedHandler } from './api.js';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const client = useQueryClient();
  const { data: user, isPending, error, refetch } = useQuery({
    queryKey: ['me'],
    queryFn: () => api('/auth/me').then((r) => r.user, (e) => { if (e.status === 401) return null; throw e; }),
    staleTime: Infinity,
  });
  const setUser = useCallback((u) => client.setQueryData(['me'], u), [client]);
  const clear = useCallback(() => {
    client.removeQueries({ predicate: (q) => q.queryKey[0] !== 'me' });
    setUser(null);
  }, [client, setUser]);
  useEffect(() => setUnauthorizedHandler(clear), [clear]);

  const logout = async () => {
    if (!(await confirmAction({ icon: 'question', title: '¿Cerrar sesión?', text: 'Tendrás que escribir tu contraseña para volver a entrar.', action: 'Cerrar sesión' }))) return;
    try {
      await api('/auth/logout', { method: 'POST' });
      clear();
    } catch (e) {
      alertError(e.message, 'No se cerró la sesión');
    }
  };
  return <AuthContext.Provider value={{ user, isPending, error, refetch, setUser, logout }}>{children}</AuthContext.Provider>;
}
