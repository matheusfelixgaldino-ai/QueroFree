import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { BadgeCheck, Banknote, Calendar, Clock, MapPin, Users } from 'lucide-react';
import { useLive } from '../hooks/useLive';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { jobService } from '../services/client';
import { applicationService } from '../services/client';
import { reviewService } from '../services/client';
import { userService } from '../services/client';
import { AppError, errorMessage } from '../services/errors';
import { APPLICATION_STATUS, JOB_STATUS, PAYMENT_METHOD, VALUE_UNIT } from '../data/constants';
import { formatDate } from '../utils/date';
import { formatMoney } from '../utils/format';
import { Avatar, Badge, EmptyState, ReputationBadge } from '../components/ui/Misc';
import { Button } from '../components/ui/Button';
import { Textarea } from '../components/ui/Form';
import { ReportButton } from '../components/ReportModal';

export default function JobDetail() {
  const { id } = useParams();
  const { user, activeRole } = useAuth();
  const toast = useToast();
  const job = useLive(() => jobService.get(id), [id]);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const myApp = useLive(() => applicationService.lastFor(user?.id, id ?? ''), [user?.id, id]);
  const activeApp = useLive(() => applicationService.activeFor(user?.id, id ?? ''), [user?.id, id]);
  const rep = useLive(() => (job ? reviewService.reputation(job.contractorId) : null), [job?.contractorId]);

  if (!job) return <div className="mx-auto max-w-3xl px-4 py-12"><EmptyState title="Vaga não encontrada" text="Ela pode ter sido removida." action={<Button to="/vagas">Ver vagas</Button>} /></div>;
  const owner = userService.displayName(job.contractorId, 'contractor');
  const accepting = jobService.isAcceptingApplications(job);
  const isOwner = user?.id === job.contractorId;
  const isFreelancer = user?.kind === 'user' && user.roles.includes('freelancer');

  const apply = async () => {
    if (!user) return;
    setBusy(true); setError('');
    try {
      await applicationService.apply(user.id, job.id, message);
      toast.success('Candidatura enviada! O contratante foi notificado.');
      setMessage('');
    } catch (e) {
      setError(e instanceof AppError && e.fields?.message ? e.fields.message : errorMessage(e));
      toast.error(errorMessage(e));
    } finally { setBusy(false); }
  };

  const applyBox = () => {
    if (isOwner) return (<><p className="text-sm text-ink-500">Esta é a sua vaga.</p><Button to={`/minhas-vagas/${job.id}/candidatos`} block className="mt-3">Gerenciar candidatos</Button></>);
    if (user?.kind === 'admin') return <p className="text-sm text-ink-500">Contas de administrador não se candidatam.</p>;
    if (activeApp) return (
      <div className="space-y-3"><p className="text-sm">Você já se candidatou em {formatDate(activeApp.createdAt)}.</p>
        <Badge tone={APPLICATION_STATUS[activeApp.status].tone}>Candidatura {APPLICATION_STATUS[activeApp.status].label.toLowerCase()}</Badge>
        <Button to="/candidaturas" variant="secondary" block>Acompanhar candidaturas</Button></div>);
    if (!accepting) return <p className="rounded-xl bg-ink-100 p-3 text-sm text-ink-700">Esta vaga está <strong>{JOB_STATUS[job.status].label.toLowerCase()}</strong>{job.status === 'aberta' && job.date < new Date().toISOString().slice(0, 10) ? ' e a data já passou' : ''} e não aceita novas candidaturas.</p>;
    if (!user) return (<><p className="text-sm text-ink-500">Entre como freelancer para enviar sua candidatura.</p><Button to="/entrar" state={{ from: `/vagas/${job.id}` }} block className="mt-3">Entrar para se candidatar</Button><Button to="/cadastro" variant="secondary" block className="mt-2">Criar conta</Button></>);
    if (!isFreelancer) return (<><p className="text-sm text-ink-500">Sua conta não tem perfil de freelancer.</p><Button to="/configuracoes" variant="secondary" block className="mt-3">Habilitar nas configurações</Button></>);
    if (!userService.isVerifiedFreelancer(user.id)) {
      const pend = userService.verificationOfFreelancer(userService.getFreelancerProfile(user.id)) === 'pending';
      return (<><p className="rounded-xl bg-signal-50 p-3 text-sm text-signal-700">{pend ? 'Seu cadastro está em análise. Você poderá se candidatar assim que a administração aprovar.' : 'Para se candidatar, comprove sua identidade (CPF, documento e selfie).'}</p><Button to="/curriculo" variant="secondary" block className="mt-3">{pend ? 'Ver situação' : 'Enviar documentos'}</Button></>);
    }
    return (
      <div className="space-y-3">
        {myApp && myApp.status !== 'enviada' && myApp.status !== 'aceita' && <p className="text-xs text-ink-500">Sua candidatura anterior foi {APPLICATION_STATUS[myApp.status].label.toLowerCase()}.</p>}
        <Textarea label="Mensagem de apresentação" required value={message} onChange={(e) => setMessage(e.target.value)} error={error} maxLength={600} placeholder="Conte brevemente sua experiência e disponibilidade" hint={`${message.length}/600`} />
        <Button variant="accent" size="lg" block loading={busy} onClick={apply}>Candidatar-se</Button>
      </div>
    );
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <Link to={activeRole && user ? (isOwner ? '/minhas-vagas' : '/vagas') : '/vagas'} className="mb-4 inline-block text-sm font-medium text-brand-600 hover:underline">← Voltar</Link>
      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <article className="card p-6 sm:p-8">
          <div className="mb-3 flex flex-wrap items-center gap-2"><Badge tone="brand">{job.category}</Badge><Badge tone={JOB_STATUS[job.status].tone}>{JOB_STATUS[job.status].label}</Badge></div>
          <h1 className="text-3xl font-extrabold">{job.title}</h1>
          <ul className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
            <li className="flex items-center gap-2.5"><Calendar className="h-5 w-5 text-brand-600" />{formatDate(job.date)}</li>
            <li className="flex items-center gap-2.5"><Clock className="h-5 w-5 text-brand-600" />{job.startTime} às {job.endTime}</li>
            <li className="flex items-start gap-2.5"><MapPin className="mt-0.5 h-5 w-5 shrink-0 text-brand-600" /><span>{job.address ? `${job.address} — ` : ''}{job.city}/{job.state}</span></li>
            <li className="flex items-center gap-2.5"><Banknote className="h-5 w-5 text-brand-600" />{PAYMENT_METHOD[job.paymentMethod]}</li>
            <li className="flex items-center gap-2.5"><Users className="h-5 w-5 text-brand-600" />{job.positions} {job.positions === 1 ? 'profissional' : 'profissionais'}</li>
          </ul>
          <h2 className="mt-8 text-lg font-semibold">Descrição</h2>
          <p className="mt-2 max-w-prose whitespace-pre-line text-sm leading-relaxed text-ink-700">{job.description}</p>
          <div className="mt-6 grid gap-6 sm:grid-cols-2">
            <div><h2 className="text-lg font-semibold">Requisitos</h2><ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink-700">{job.requirements.map((r) => <li key={r}>{r}</li>)}</ul></div>
            <div><h2 className="text-lg font-semibold">Benefícios</h2>{job.benefits.length ? <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink-700">{job.benefits.map((r) => <li key={r}>{r}</li>)}</ul> : <p className="mt-2 text-sm text-ink-500">Nenhum informado.</p>}</div>
          </div>
          <div className="mt-8 border-t border-ink-100 pt-4"><ReportButton targetType="job" targetId={job.id} label="Denunciar vaga" /></div>
        </article>

        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <div className="card p-5">
            <p className="font-display text-3xl font-extrabold">{formatMoney(job.value)}</p>
            <p className="mb-4 text-sm text-ink-500">{VALUE_UNIT[job.valueUnit]}</p>
            {applyBox()}
          </div>
          <div className="card p-5">
            <p className="mb-3 text-xs font-medium text-ink-500">Contratante</p>
            <Link to={`/perfil/${job.contractorId}`} className="flex items-center gap-3">
              <Avatar name={owner} photo={userService.photo(job.contractorId, 'contractor')} size={44} />
              <div className="min-w-0"><p className="truncate font-semibold hover:underline">{owner}{userService.isVerifiedContractor(job.contractorId) && <BadgeCheck className="ml-1 inline h-4 w-4 text-ok-700" aria-label="Identidade verificada" />}</p>{rep && <ReputationBadge average={rep.average} count={rep.count} />}</div>
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
