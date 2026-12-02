import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3, Briefcase, Building2, Crown, FileSignature, FileText, Flag, LayoutDashboard, LogOut, Menu, MessagesSquare,
  PlusCircle, Search, Settings, ShieldCheck, ShieldAlert, Star, UserSquare, Users, X, Bell, MailCheck, Repeat,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Logo } from '../components/Logo';
import { Avatar } from '../components/ui/Misc';
import { Button } from '../components/ui/Button';
import { NotificationBell } from '../components/NotificationBell';
import { useAuth } from '../contexts/AuthContext';
import type { ActiveRole } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { useLive } from '../hooks/useLive';
import { authService } from '../services/client';
import { userService } from '../services/client';
import { notificationService } from '../services/client';

interface NavItem { to: string; label: string; icon: LucideIcon; end?: boolean }

const NAV: Record<ActiveRole, NavItem[]> = {
  freelancer: [
    { to: '/painel', label: 'Painel', icon: LayoutDashboard, end: true },
    { to: '/vagas', label: 'Buscar vagas', icon: Search },
    { to: '/candidaturas', label: 'Candidaturas', icon: FileText },
    { to: '/negociacoes', label: 'Negociações', icon: MessagesSquare },
    { to: '/contratos', label: 'Contratos', icon: FileSignature },
    { to: '/curriculo', label: 'Meu currículo', icon: UserSquare },
    { to: '/avaliacoes', label: 'Reputação', icon: Star },
  ],
  contractor: [
    { to: '/painel', label: 'Painel', icon: LayoutDashboard, end: true },
    { to: '/minhas-vagas', label: 'Minhas vagas', icon: Briefcase, end: true },
    { to: '/minhas-vagas/nova', label: 'Publicar vaga', icon: PlusCircle },
    { to: '/negociacoes', label: 'Negociações', icon: MessagesSquare },
    { to: '/contratos', label: 'Contratos', icon: FileSignature },
    { to: '/plano', label: 'Plano mensal', icon: Crown },
    { to: '/perfil-contratante', label: 'Meu perfil', icon: Building2 },
    { to: '/avaliacoes', label: 'Reputação', icon: Star },
  ],
  admin: [
    { to: '/admin', label: 'Painel', icon: LayoutDashboard, end: true },
    { to: '/admin/usuarios', label: 'Usuários', icon: Users },
    { to: '/admin/verificacoes', label: 'Verificações', icon: ShieldCheck },
    { to: '/admin/vagas', label: 'Vagas', icon: Briefcase },
    { to: '/admin/contratos', label: 'Contratos', icon: FileSignature },
    { to: '/admin/denuncias', label: 'Denúncias', icon: Flag },
    { to: '/admin/relatorios', label: 'Relatórios', icon: BarChart3 },
  ],
};
const COMMON: NavItem[] = [
  { to: '/notificacoes', label: 'Notificações', icon: Bell },
  { to: '/configuracoes', label: 'Configurações', icon: Settings },
];

export function AppLayout() {
  const { user, activeRole, setActiveRole, logout } = useAuth();
  const toast = useToast();
  const nav = useNavigate();
  const loc = useLocation();
  const [open, setOpen] = useState(false);
  const unread = useLive(() => (user ? notificationService.unreadCount(user.id) : 0), [user?.id]);

  useEffect(() => { setOpen(false); }, [loc.pathname]);
  useEffect(() => { window.scrollTo(0, 0); }, [loc.pathname]);

  if (!user || !activeRole) return null;
  const vStatus = activeRole === 'contractor' ? userService.verificationOf(userService.getContractorProfile(user.id))
    : activeRole === 'freelancer' ? userService.verificationOfFreelancer(userService.getFreelancerProfile(user.id)) : 'approved';
  const gate = vStatus === 'approved' ? null : {
    to: activeRole === 'contractor' ? '/perfil-contratante' : '/curriculo',
    cta: vStatus === 'pending' ? 'Ver situação' : 'Enviar documentos',
    title: vStatus === 'pending' ? 'Cadastro em análise.' : vStatus === 'rejected' ? 'Verificação rejeitada.' : 'Verificação pendente.',
    text: vStatus === 'pending' ? `Assim que a administração aprovar, você poderá ${activeRole === 'contractor' ? 'publicar vagas' : 'se candidatar'}.` : `Para ${activeRole === 'contractor' ? 'publicar vagas' : 'se candidatar'} é preciso comprovar sua identidade.`,
  };
  const items = [...NAV[activeRole], ...COMMON];
  const dual = user.kind === 'user' && user.roles.length > 1;
  const name = userService.displayName(user.id, activeRole === 'contractor' ? 'contractor' : undefined);
  const roleLabel = activeRole === 'admin' ? 'Administrador' : activeRole === 'freelancer' ? 'Freelancer' : 'Contratante';

  const switchRole = () => {
    const next: ActiveRole = activeRole === 'freelancer' ? 'contractor' : 'freelancer';
    setActiveRole(next);
    nav('/painel');
    toast.info(`Você está usando o perfil de ${next === 'freelancer' ? 'freelancer' : 'contratante'}.`);
  };

  const sidebar = (
    <div className="flex h-full flex-col bg-ink text-white">
      <div className="flex h-16 items-center justify-between px-5"><Logo to={activeRole === 'admin' ? '/admin' : '/painel'} light /><button className="rounded-lg p-1.5 text-white/70 lg:hidden" aria-label="Fechar menu" onClick={() => setOpen(false)}><X /></button></div>
      <div className="px-3 pb-3">
        <div className="rounded-xl bg-white/5 p-3">
          <p className="text-[11px] font-medium text-white/60">Você está como</p>
          <p className="font-display text-base font-bold text-signal-400">{roleLabel}</p>
          {dual && <button onClick={switchRole} className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg bg-white/10 px-2 py-1.5 text-xs font-semibold hover:bg-white/20"><Repeat className="h-3.5 w-3.5" />Alternar para {activeRole === 'freelancer' ? 'contratante' : 'freelancer'}</button>}
        </div>
      </div>
      <nav className="flex-1 space-y-0.5 overflow-y-auto px-3" aria-label="Menu do painel">
        {items.map((i) => (
          <NavLink key={i.to} to={i.to} end={i.end} className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${isActive ? 'bg-brand-600 text-white' : 'text-white/75 hover:bg-white/10 hover:text-white'}`}>
            <i.icon className="h-[18px] w-[18px]" />{i.label}
            {i.to === '/notificacoes' && unread > 0 && <span className="ml-auto rounded-full bg-signal-400 px-1.5 text-[11px] font-bold text-ink">{unread}</span>}
          </NavLink>
        ))}
      </nav>
      <div className="border-t border-white/10 p-3">
        <div className="flex items-center gap-3 rounded-xl p-2">
          <Avatar name={name} photo={userService.photo(user.id, activeRole === 'admin' ? undefined : activeRole)} size={36} />
          <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{name}</p><p className="truncate text-xs text-white/60">{user.email}</p></div>
          <button aria-label="Sair da conta" title="Sair" onClick={async () => { await logout(); nav('/'); toast.info('Você saiu da sua conta.'); }} className="rounded-lg p-2 text-white/70 hover:bg-white/10 hover:text-white"><LogOut className="h-[18px] w-[18px]" /></button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen lg:pl-64">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 lg:block">{sidebar}</aside>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-ink/50" onClick={() => setOpen(false)} />
          <aside className="qf-pop absolute inset-y-0 left-0 w-72 max-w-[85vw]">{sidebar}</aside>
        </div>
      )}
      <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-ink-100 bg-paper/90 px-4 backdrop-blur sm:px-6">
        <button className="rounded-lg p-2 lg:hidden" aria-label="Abrir menu" onClick={() => setOpen(true)}><Menu /></button>
        <span className="hidden text-sm text-ink-500 lg:block">Olá, <strong className="text-ink">{user.name.split(' ')[0]}</strong></span>
        <div className="flex items-center gap-1">
          <NotificationBell userId={user.id} />
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        {user.kind === 'user' && !user.emailVerified && (
          <div className="mb-6 flex flex-wrap items-center gap-3 rounded-xl border border-signal-400/50 bg-signal-50 px-4 py-3 text-sm">
            <MailCheck className="h-5 w-5 text-signal-700" />
            <p className="flex-1 text-signal-700"><strong>Confirme seu e-mail.</strong> Como não há envio real nesta versão, a confirmação é simulada.</p>
            <Button size="sm" variant="accent" onClick={async () => { await authService.verifyEmail(user.id); toast.success('E-mail confirmado.'); }}>Confirmar e-mail</Button>
          </div>
        )}
        {gate && (
          <div className="mb-6 flex flex-wrap items-center gap-3 rounded-xl border border-danger-500/40 bg-danger-50 px-4 py-3 text-sm">
            <ShieldAlert className="h-5 w-5 text-danger-700" />
            <p className="flex-1 text-danger-700"><strong>{gate.title}</strong> {gate.text}</p>
            <Button size="sm" variant="secondary" to={gate.to}>{gate.cta}</Button>
          </div>
        )}
        <Outlet />
      </main>
    </div>
  );
}
