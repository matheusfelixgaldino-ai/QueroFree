import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Check, MessagesSquare, Users, X } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { useLive } from '../../hooks/useLive';
import { jobService } from '../../services/client';
import { applicationService } from '../../services/client';
import { negotiationService } from '../../services/client';
import { reviewService } from '../../services/client';
import { userService } from '../../services/client';
import { AppError, errorMessage } from '../../services/errors';
import { APPLICATION_STATUS, JOB_STATUS, NEGOTIATION_STATUS, VALUE_UNIT } from '../../data/constants';
import { formatDate } from '../../utils/date';
import { formatMoney } from '../../utils/format';
import { Avatar, Badge, ConfirmDialog, EmptyState, Modal, PageHeader, ReputationBadge } from '../../components/ui/Misc';
import { Button } from '../../components/ui/Button';
import { Input, Textarea } from '../../components/ui/Form';
import type { Application } from '../../types';

function ProposalModal({ app, onClose }: { app: Application | null; onClose: () => void }) {
  const { user } = useAuth();
  const toast = useToast();
  const nav = useNavigate();
  const job = app ? jobService.get(app.jobId) : undefined;
  const [value, setValue] = useState('');
  const [conditions, setConditions] = useState('');
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  if (!app || !job || !user) return null;
  const val = value === '' ? String(job.value).replace('.', ',') : value;

  const submit = async () => {
    setBusy(true);
    try {
      const neg = await negotiationService.start(user.id, app.id, { value: Number(val.replace(',', '.')), conditions, message });
      toast.success('Proposta enviada. O freelancer foi notificado.');
      nav(`/negociacoes/${neg.id}`);
    } catch (e) {
      setErrors(e instanceof AppError && e.fields ? e.fields : {});
      toast.error(errorMessage(e));
    } finally { setBusy(false); }
  };

  return (
    <Modal open onClose={onClose} title="Enviar proposta inicial"
      footer={<><Button variant="secondary" onClick={onClose}>Cancelar</Button><Button loading={busy} onClick={submit}>Enviar proposta</Button></>}>
      <div className="space-y-4">
        <p className="text-sm text-ink-500">Para <strong className="text-ink">{userService.displayName(app.freelancerId, 'freelancer')}</strong> · vaga “{job.title}”. O freelancer poderá aceitar, recusar ou enviar uma contraproposta.</p>
        <Input label={`Valor (R$) — ${VALUE_UNIT[job.valueUnit]}`} required inputMode="decimal" value={val} onChange={(e) => setValue(e.target.value)} error={errors.value} />
        <Textarea label="Condições" rows={3} value={conditions} onChange={(e) => setConditions(e.target.value)} error={errors.conditions} placeholder="Ex.: pagamento no mesmo dia; refeição inclusa" />
        <Textarea label="Mensagem" rows={2} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Opcional" />
      </div>
    </Modal>
  );
}

export default function JobCandidates() {
  const { id } = useParams();
  const { user } = useAuth();
  const toast = useToast();
  const job = useLive(() => jobService.get(id), [id]);
  const apps = useLive(() => applicationService.listByJob(id ?? ''), [id]);
  const negs = useLive(() => negotiationService.listByJob(id ?? ''), [id]);
  const [proposalFor, setProposalFor] = useState<Application | null>(null);
  const [rejecting, setRejecting] = useState<Application | null>(null);

  if (!user) return null;
  if (!job || job.contractorId !== user.id) return <EmptyState title="Vaga não encontrada" text="Ela não existe ou não pertence à sua conta." action={<Button to="/minhas-vagas">Minhas vagas</Button>} />;

  const decide = (a: Application, d: 'aceita' | 'rejeitada') => {
    try {
      applicationService.decide(user.id, a.id, d);
      toast.success(d === 'aceita' ? 'Candidatura aceita. Agora você pode enviar uma proposta.' : 'Candidatura rejeitada.');
    } catch (e) { toast.error(errorMessage(e)); }
    setRejecting(null);
  };

  const sorted = [...apps].sort((a, b) => {
    const rank = (s: Application['status']) => ({ enviada: 0, aceita: 1, rejeitada: 2, cancelada: 3 })[s];
    return rank(a.status) - rank(b.status) || b.createdAt.localeCompare(a.createdAt);
  });

  return (
    <>
      <PageHeader title="Candidatos" back={{ to: '/minhas-vagas', label: 'Minhas vagas' }}
        subtitle={<>{job.title} · {formatDate(job.date)} · {formatMoney(job.value)} · <Badge tone={JOB_STATUS[job.status].tone}>{JOB_STATUS[job.status].label}</Badge></>}
        actions={<Button variant="secondary" to={`/vagas/${job.id}`}>Ver vaga</Button>} />
      {job.status === 'preenchida' && <p className="mb-4 rounded-xl bg-ok-50 px-4 py-3 text-sm text-ok-700">Esta vaga já possui uma contratação confirmada. As demais negociações foram encerradas.</p>}
      {sorted.length === 0 ? (
        <EmptyState icon={<Users className="h-6 w-6" />} title="Nenhuma candidatura ainda" text="Quando freelancers se candidatarem, eles aparecerão aqui e você será notificado." />
      ) : (
        <ul className="space-y-4">
          {sorted.map((a) => {
            const name = userService.displayName(a.freelancerId, 'freelancer');
            const fp = userService.getFreelancerProfile(a.freelancerId);
            const rep = reviewService.reputation(a.freelancerId);
            const neg = negs.find((n) => n.applicationId === a.id);
            const canNegotiate = a.status === 'aceita' && !negotiationService.activeForApplication(a.id) && ['aberta', 'em_negociacao', 'pausada'].includes(job.status);
            return (
              <li key={a.id} className="card p-5">
                <div className="flex flex-wrap items-start gap-4">
                  <Avatar name={name} photo={fp?.photo} size={52} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link to={`/perfil/${a.freelancerId}`} className="text-lg font-semibold hover:underline">{name}</Link>
                      <Badge tone={APPLICATION_STATUS[a.status].tone}>{APPLICATION_STATUS[a.status].label}</Badge>
                    </div>
                    <p className="text-sm text-ink-500">{fp?.headline || 'Sem título profissional'}{fp?.city ? ` · ${fp.city}/${fp.state}` : ''}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-3"><ReputationBadge average={rep.average} count={rep.count} /><span className="text-xs text-ink-400">Candidatura em {formatDate(a.createdAt)}</span></div>
                    {fp && fp.skills.length > 0 && <div className="mt-2 flex flex-wrap gap-1.5">{fp.skills.slice(0, 6).map((s) => <Badge key={s} tone="brand">{s}</Badge>)}</div>}
                    <blockquote className="mt-3 rounded-xl bg-paper px-4 py-3 text-sm text-ink-700">“{a.message}”</blockquote>
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-ink-100 pt-4">
                  <Button size="sm" variant="secondary" to={`/perfil/${a.freelancerId}`}>Ver currículo</Button>
                  {neg && <Button size="sm" variant="secondary" to={`/negociacoes/${neg.id}`} icon={<MessagesSquare className="h-3.5 w-3.5" />}>Negociação · {NEGOTIATION_STATUS[neg.status].label}</Button>}
                  <span className="flex-1" />
                  {a.status === 'enviada' && (
                    <>
                      <Button size="sm" variant="dangerSoft" icon={<X className="h-3.5 w-3.5" />} onClick={() => setRejecting(a)}>Rejeitar</Button>
                      <Button size="sm" icon={<Check className="h-3.5 w-3.5" />} onClick={() => decide(a, 'aceita')}>Aceitar</Button>
                    </>
                  )}
                  {canNegotiate && <Button size="sm" variant="accent" onClick={() => setProposalFor(a)}>Enviar proposta</Button>}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <ProposalModal app={proposalFor} onClose={() => setProposalFor(null)} />
      <ConfirmDialog open={!!rejecting} title="Rejeitar candidatura?" tone="danger" confirmLabel="Rejeitar"
        message="O freelancer será notificado de que não foi selecionado." onConfirm={() => rejecting && decide(rejecting, 'rejeitada')} onCancel={() => setRejecting(null)} />
    </>
  );
}
