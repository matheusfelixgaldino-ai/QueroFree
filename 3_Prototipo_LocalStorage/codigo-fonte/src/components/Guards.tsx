import { useEffect } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { authService } from '../services/client';
import { Button } from './ui/Button';
import { EmptyState } from './ui/Misc';
import { ShieldAlert } from 'lucide-react';
import type { UserRole } from '../types';

/** Exige sessão ativa. */
export function RequireAuth() {
  const { user } = useAuth();
  const loc = useLocation();
  if (!user) return <Navigate to="/entrar" replace state={{ from: loc.pathname + loc.search }} />;
  return <Outlet />;
}

/** Exige um perfil (freelancer/contratante) ou o ADM; oferece habilitar o perfil se o usuário não o tiver. */
export function RequireRole({ role }: { role: UserRole | 'admin' }) {
  const { user, activeRole, setActiveRole } = useAuth();
  const toast = useToast();
  const allowed = !!user && (role === 'admin' ? user.kind === 'admin' : user.kind === 'user' && user.roles.includes(role));

  useEffect(() => {
    if (allowed && activeRole !== role) setActiveRole(role);
  }, [allowed, activeRole, role, setActiveRole]);

  if (!user) return <Navigate to="/entrar" replace />;
  if (allowed) return <Outlet />;
  if (role === 'admin' || user.kind === 'admin') {
    return <EmptyState icon={<ShieldAlert className="h-6 w-6" />} title="Acesso restrito" text="Esta área não está disponível para o seu tipo de conta." action={<Button to="/painel">Ir para o painel</Button>} />;
  }
  const label = role === 'freelancer' ? 'freelancer' : 'contratante';
  return (
    <EmptyState
      icon={<ShieldAlert className="h-6 w-6" />}
      title={`Você ainda não tem o perfil de ${label}`}
      text="Você pode usar a mesma conta como freelancer e como contratante. Habilite o perfil para acessar esta área."
      action={<Button onClick={async () => { await authService.enableRole(user.id, role); toast.success(`Perfil de ${label} habilitado.`); }}>Habilitar perfil de {label}</Button>}
    />
  );
}
