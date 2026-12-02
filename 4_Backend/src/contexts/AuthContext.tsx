import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { authService } from '../services/client';
import { useLive } from '../hooks/useLive';
import type { User, UserRole } from '../types';

export type ActiveRole = UserRole | 'admin';

interface AuthState {
  user: User | null;
  activeRole: ActiveRole | null;
  setActiveRole: (r: ActiveRole) => void;
  login: (email: string, password: string) => Promise<User>;
  register: typeof authService.register;
  registerContractor: typeof authService.registerContractor;
  logout: () => Promise<void>;
}

const Ctx = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  // A sessão é lida do localStorage e revalidada a cada mudança (ex.: usuário bloqueado pelo ADM).
  const user = useLive(() => authService.getSessionUser());
  const [pref, setPref] = useState<ActiveRole | null>(() => authService.getActiveRolePref());

  const activeRole: ActiveRole | null = useMemo(() => {
    if (!user) return null;
    if (user.kind === 'admin') return 'admin';
    if (pref && pref !== 'admin' && user.roles.includes(pref)) return pref;
    return user.roles[0] ?? null;
  }, [user, pref]);

  useEffect(() => {
    if (activeRole) authService.setActiveRolePref(activeRole);
  }, [activeRole]);

  const setActiveRole = useCallback((r: ActiveRole) => setPref(r), []);
  const login = useCallback(async (email: string, password: string) => {
    const u = await authService.login(email, password);
    setPref(authService.getActiveRolePref());
    return u;
  }, []);
  const logout = useCallback(async () => {
    await authService.logout();
    setPref(null);
  }, []);

  const value = useMemo<AuthState>(
    () => ({ user, activeRole, setActiveRole, login, register: authService.register.bind(authService), registerContractor: authService.registerContractor.bind(authService), logout }),
    [user, activeRole, setActiveRole, login, logout],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthState {
  const c = useContext(Ctx);
  if (!c) throw new Error('useAuth fora do AuthProvider');
  return c;
}
