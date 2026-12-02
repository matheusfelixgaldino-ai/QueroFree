import { Link, Navigate } from 'react-router-dom';
import { Briefcase, CheckCircle2, FileSignature, FileText, MessagesSquare, Star, Users } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useLive } from '../../hooks/useLive';
import { userService } from '../../services/client';
import { reviewService } from '../../services/client';
import { jobService } from '../../services/client';
import { applicationService } from '../../services/client';
import { negotiationService } from '../../services/client';
import { contractService } from '../../services/client';
import { notificationService } from '../../services/client';
import { ACTIVE_CONTRACT_STATUSES, APPLICATION_STATUS } from '../../data/constants';
import { Avatar, Badge, EmptyState, ReputationBadge, Section, StatCard } from '../../components/ui/Misc';
import { Button } from '../../components/ui/Button';
import { JobCard } from '../../components/JobCard';
import { ContractRow, NegotiationRow } from '../../components/Rows';
import { formatDate, timeAgo } from '../../utils/date';
import { db } from '../../services/db';
import type { User } from '../../types';

function RecentNotifications({ userId }: { userId: string }) {
  const items = useLive(() => notificationService.listForUser(userId).slice(0, 4), [userId]);
  return (
    <Section title="Notificações recentes" action={<Link to="/notificacoes" className="text-sm font-semibold text-brand-600 hover:underline">Ver todas</Link>}>
      {items.length === 0 ? <p className="card p-5 text-sm text-ink-500">Sem notificações por enquanto.</p> : (
        <ul className="card divide-y divide-ink-100">
          {items.map((n) => (
            <li key={n.id}><Link to={n.link ?? '/notificacoes'} onClick={async () => await notificationService.markRead(n.id)} className="flex gap-3 px-4 py-3 hover:bg-paper">
              <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.read ? 'bg-ink-200' : 'bg-brand-600'}`} />
              <span className="min-w-0"><span className="block text-sm font-semibold">{n.title}</span><span className="line-clamp-2 text-xs text-ink-500">{n.message}</span></span>
              <span className="ml-auto shrink-0 text-[11px] text-ink-400">{timeAgo(n.createdAt)}</span>
            </Link></li>
          ))}
        </ul>
      )}
    </Section>
  );
}

function FreelancerDashboard({ user }: { user: User }) {
  const profile = useLive(() => userService.getFreelancerProfile(user.id), [user.id]);
  const rep = useLive(() => reviewService.reputation(user.id), [user.id]);
  const apps = useLive(() => applicationService.listByFreelancer(user.id), [user.id]);
  const negs = useLive(() => negotiationService.listForUser(user.id).filter((n) => n.freelancerId === user.id), [user.id]);
  const contracts = useLive(() => contractService.listForUser(user.id).filter((c) => c.freelancerId === user.id), [user.id]);
  const completeness = userService.profileCompleteness(profile);
  const recommended = useLive(() => {
    const cats = profile?.categories ?? [];
    return jobService.search().filter((j) => j.contractorId !== user.id).sort((a, b) => Number(cats.includes(b.category)) - Number(cats.includes(a.category))).slice(0, 3);
  }, [profile?.categories.join('|'), user.id]);
  const activeNegs = negs.filter((n) => n.status === 'aguardando_resposta' || n.status === 'em_negociacao');
  const activeContracts = contracts.filter((c) => ACTIVE_CONTRACT_STATUSES.includes(c.status));

  return (
    <div className="space-y-8">
      <div className="card flex flex-wrap items-center gap-5 p-5 sm:p-6">
        <Avatar name={user.name} photo={profile?.photo} size={64} />
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-bold">{user.name}</h1>
          <p className="truncate text-sm text-ink-500">{profile?.headline || 'Complete seu currículo para se destacar'}</p>
          <div className="mt-1.5"><ReputationBadge average={rep.average} count={rep.count} /></div>
        </div>
        <div className="w-full sm:w-56">
          <div className="mb-1 flex justify-between text-xs"><span className="font-medium">Currículo completo</span><span className="font-bold">{completeness}%</span></div>
          <div className="h-2 overflow-hidden rounded-full bg-ink-100"><div className="h-full rounded-full bg-brand-600" style={{ width: `${completeness}%` }} /></div>
          <Link to="/curriculo/editar" className="mt-2 inline-block text-xs font-semibold text-brand-600 hover:underline">{completeness < 100 ? 'Completar currículo' : 'Editar currículo'}</Link>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StatCard label="Candidaturas" value={apps.length} icon={<FileText className="h-5 w-5" />} to="/candidaturas" />
        <StatCard label="Negociações em andamento" value={activeNegs.length} icon={<MessagesSquare className="h-5 w-5" />} tone="signal" to="/negociacoes" />
        <StatCard label="Contratos ativos" value={activeContracts.length} icon={<FileSignature className="h-5 w-5" />} to="/contratos" />
        <StatCard label="Serviços concluídos" value={contracts.filter((c) => c.status === 'concluido').length} icon={<CheckCircle2 className="h-5 w-5" />} tone="ok" to="/contratos" />
        <StatCard label="Avaliação média" value={rep.count ? rep.average.toFixed(1).replace('.', ',') : '—'} icon={<Star className="h-5 w-5" />} tone="signal" to="/avaliacoes" />
      </div>

      <Section title="Vagas para você" action={<Link to="/vagas" className="text-sm font-semibold text-brand-600 hover:underline">Ver todas</Link>}>
        <div className="space-y-3">{recommended.length ? recommended.map((j) => <JobCard key={j.id} job={j} />) : <EmptyState title="Sem vagas abertas agora" text="Volte mais tarde ou ajuste suas categorias no currículo." />}</div>
      </Section>

      <div className="grid gap-8 lg:grid-cols-2">
        <Section title="Negociações em andamento">
          <div className="space-y-3">{activeNegs.length ? activeNegs.slice(0, 3).map((n) => <NegotiationRow key={n.id} neg={n} viewerId={user.id} />) : <p className="card p-5 text-sm text-ink-500">Nenhuma negociação ativa. Quando um contratante aceitar sua candidatura, a conversa começa aqui.</p>}</div>
        </Section>
        <Section title="Contratos ativos">
          <div className="space-y-3">{activeContracts.length ? activeContracts.slice(0, 3).map((c) => <ContractRow key={c.id} contract={c} viewerId={user.id} />) : <p className="card p-5 text-sm text-ink-500">Nenhum contrato ativo.</p>}</div>
        </Section>
        <Section title="Candidaturas realizadas" action={<Link to="/candidaturas" className="text-sm font-semibold text-brand-600 hover:underline">Ver todas</Link>}>
          {apps.length === 0 ? <p className="card p-5 text-sm text-ink-500">Você ainda não se candidatou a nenhuma vaga.</p> : (
            <ul className="card divide-y divide-ink-100">
              {apps.slice(0, 4).map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0"><Link to={`/vagas/${a.jobId}`} className="block truncate text-sm font-semibold hover:underline">{jobService.get(a.jobId)?.title ?? 'Vaga removida'}</Link><span className="text-xs text-ink-400">{formatDate(a.createdAt)}</span></div>
                  <Badge tone={APPLICATION_STATUS[a.status].tone}>{APPLICATION_STATUS[a.status].label}</Badge>
                </li>))}
            </ul>)}
        </Section>
        <RecentNotifications userId={user.id} />
      </div>
    </div>
  );
}

function ContractorDashboard({ user }: { user: User }) {
  const profile = useLive(() => userService.getContractorProfile(user.id), [user.id]);
  const rep = useLive(() => reviewService.reputation(user.id), [user.id]);
  const jobs = useLive(() => jobService.listByContractor(user.id), [user.id]);
  const apps = useLive(() => db.applications.filter((a) => jobs.some((j) => j.id === a.jobId)), [jobs]);
  const negs = useLive(() => negotiationService.listForUser(user.id).filter((n) => n.contractorId === user.id), [user.id]);
  const contracts = useLive(() => contractService.listForUser(user.id).filter((c) => c.contractorId === user.id), [user.id]);
  const activeNegs = negs.filter((n) => n.status === 'aguardando_resposta' || n.status === 'em_negociacao');
  const activeContracts = contracts.filter((c) => ACTIVE_CONTRACT_STATUSES.includes(c.status));
  const pending = apps.filter((a) => a.status === 'enviada');
  const name = profile?.displayName || user.name;

  return (
    <div className="space-y-8">
      <div className="card flex flex-wrap items-center gap-5 p-5 sm:p-6">
        <Avatar name={name} photo={profile?.photo} size={64} />
        <div className="min-w-0 flex-1"><h1 className="text-2xl font-bold">{name}</h1><p className="text-sm text-ink-500">{profile?.segment || 'Complete o perfil do contratante'}</p><div className="mt-1.5"><ReputationBadge average={rep.average} count={rep.count} /></div></div>
        <Button to="/minhas-vagas/nova" variant="accent" size="lg" icon={<Briefcase className="h-5 w-5" />}>Publicar vaga</Button>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard label="Vagas publicadas" value={jobs.length} icon={<Briefcase className="h-5 w-5" />} to="/minhas-vagas" />
        <StatCard label="Vagas abertas" value={jobs.filter((j) => j.status === 'aberta' || j.status === 'em_negociacao').length} icon={<Briefcase className="h-5 w-5" />} tone="ok" to="/minhas-vagas" />
        <StatCard label="Candidaturas recebidas" value={apps.length} icon={<Users className="h-5 w-5" />} tone="signal" />
        <StatCard label="Negociações em andamento" value={activeNegs.length} icon={<MessagesSquare className="h-5 w-5" />} to="/negociacoes" />
        <StatCard label="Contratos ativos" value={activeContracts.length} icon={<FileSignature className="h-5 w-5" />} to="/contratos" />
        <StatCard label="Serviços concluídos" value={contracts.filter((c) => c.status === 'concluido').length} icon={<CheckCircle2 className="h-5 w-5" />} tone="ok" to="/contratos" />
      </div>

      {pending.length > 0 && (
        <Section title={`Candidaturas aguardando sua resposta (${pending.length})`}>
          <ul className="card divide-y divide-ink-100">
            {pending.slice(0, 5).map((a) => {
              const j = jobService.get(a.jobId);
              return (
                <li key={a.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                  <Avatar name={userService.displayName(a.freelancerId)} photo={userService.photo(a.freelancerId, 'freelancer')} size={36} />
                  <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{userService.displayName(a.freelancerId)}</p><p className="truncate text-xs text-ink-500">{j?.title}</p></div>
                  <Button size="sm" variant="secondary" to={`/minhas-vagas/${a.jobId}/candidatos`}>Analisar</Button>
                </li>);
            })}
          </ul>
        </Section>
      )}

      <div className="grid gap-8 lg:grid-cols-2">
        <Section title="Negociações em andamento">
          <div className="space-y-3">{activeNegs.length ? activeNegs.slice(0, 3).map((n) => <NegotiationRow key={n.id} neg={n} viewerId={user.id} />) : <p className="card p-5 text-sm text-ink-500">Nenhuma negociação ativa. Aceite uma candidatura para enviar uma proposta.</p>}</div>
        </Section>
        <Section title="Contratos ativos">
          <div className="space-y-3">{activeContracts.length ? activeContracts.slice(0, 3).map((c) => <ContractRow key={c.id} contract={c} viewerId={user.id} />) : <p className="card p-5 text-sm text-ink-500">Nenhum contrato ativo.</p>}</div>
        </Section>
      </div>
      <Section title="Vagas recentes" action={<Link to="/minhas-vagas" className="text-sm font-semibold text-brand-600 hover:underline">Gerenciar vagas</Link>}>
        <div className="space-y-3">{jobs.length ? jobs.slice(0, 3).map((j) => <JobCard key={j.id} job={j} showStatus />) : <EmptyState icon={<Briefcase className="h-6 w-6" />} title="Você ainda não publicou vagas" action={<Button to="/minhas-vagas/nova">Publicar primeira vaga</Button>} />}</div>
      </Section>
      <RecentNotifications userId={user.id} />
    </div>
  );
}

export default function Dashboard() {
  const { user, activeRole } = useAuth();
  if (!user) return null;
  if (user.kind === 'admin') return <Navigate to="/admin" replace />;
  return activeRole === 'contractor' ? <ContractorDashboard user={user} /> : <FreelancerDashboard user={user} />;
}

