import { useState } from 'react';
import { Link } from 'react-router-dom';
import { FileText, MessagesSquare } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { useLive } from '../../hooks/useLive';
import { applicationService } from '../../services/client';
import { negotiationService } from '../../services/client';
import { jobService } from '../../services/client';
import { userService } from '../../services/client';
import { errorMessage } from '../../services/errors';
import { APPLICATION_STATUS, JOB_STATUS } from '../../data/constants';
import { formatDate } from '../../utils/date';
import { formatMoney } from '../../utils/format';
import { Badge, ConfirmDialog, EmptyState, PageHeader, Tabs } from '../../components/ui/Misc';
import { Button } from '../../components/ui/Button';
import type { Application, ApplicationStatus } from '../../types';

type Tab = 'todas' | ApplicationStatus;

export default function Applications() {
  const { user } = useAuth();
  const toast = useToast();
  const [tab, setTab] = useState<Tab>('todas');
  const [canceling, setCanceling] = useState<Application | null>(null);
  const apps = useLive(() => (user ? applicationService.listByFreelancer(user.id) : []), [user?.id]);
  if (!user) return null;
  const shown = tab === 'todas' ? apps : apps.filter((a) => a.status === tab);

  const cancel = async () => {
    if (!canceling) return;
    try { await applicationService.cancel(user.id, canceling.id); toast.success('Candidatura cancelada.'); } catch (e) { toast.error(errorMessage(e)); }
    setCanceling(null);
  };

  return (
    <>
      <PageHeader title="Minhas candidaturas" subtitle="Acompanhe o andamento de cada candidatura." actions={<Button to="/vagas" variant="accent">Buscar vagas</Button>} />
      <Tabs<Tab> value={tab} onChange={setTab} tabs={[
        { value: 'todas', label: 'Todas', count: apps.length },
        { value: 'enviada', label: 'Enviadas', count: apps.filter((a) => a.status === 'enviada').length },
        { value: 'aceita', label: 'Aceitas', count: apps.filter((a) => a.status === 'aceita').length },
        { value: 'rejeitada', label: 'Rejeitadas', count: apps.filter((a) => a.status === 'rejeitada').length },
        { value: 'cancelada', label: 'Canceladas', count: apps.filter((a) => a.status === 'cancelada').length },
      ]} />
      {shown.length === 0 ? (
        <EmptyState icon={<FileText className="h-6 w-6" />} title="Nenhuma candidatura aqui" text="Encontre vagas compatíveis com seu perfil e candidate-se." action={<Button to="/vagas">Ver vagas</Button>} />
      ) : (
        <ul className="space-y-3">
          {shown.map((a) => {
            const job = jobService.get(a.jobId);
            const neg = negotiationService.listByJob(a.jobId).find((n) => n.applicationId === a.id);
            return (
              <li key={a.id} className="card flex flex-wrap items-center gap-4 p-4 sm:p-5">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link to={`/vagas/${a.jobId}`} className="font-semibold hover:underline">{job?.title ?? 'Vaga removida'}</Link>
                    <Badge tone={APPLICATION_STATUS[a.status].tone}>{APPLICATION_STATUS[a.status].label}</Badge>
                    {job && <Badge tone={JOB_STATUS[job.status].tone}>Vaga {JOB_STATUS[job.status].label.toLowerCase()}</Badge>}
                  </div>
                  <p className="mt-0.5 text-sm text-ink-500">
                    {job ? `${userService.displayName(job.contractorId, 'contractor')} · ${formatDate(job.date)} · ${formatMoney(job.value)}` : ''} · enviada em {formatDate(a.createdAt)}
                  </p>
                  {a.status === 'aceita' && !neg && <p className="mt-1 text-xs font-medium text-ok-700">Aceita! Aguarde a proposta do contratante.</p>}
                </div>
                {neg && <Button size="sm" variant="secondary" to={`/negociacoes/${neg.id}`} icon={<MessagesSquare className="h-3.5 w-3.5" />}>Ver negociação</Button>}
                {(a.status === 'enviada' || a.status === 'aceita') && <Button size="sm" variant="dangerSoft" onClick={() => setCanceling(a)}>Cancelar</Button>}
              </li>
            );
          })}
        </ul>
      )}
      <ConfirmDialog open={!!canceling} tone="danger" title="Cancelar candidatura?" confirmLabel="Cancelar candidatura"
        message="Negociações ainda em andamento ligadas a ela serão encerradas. Contratos já confirmados não são afetados." onConfirm={cancel} onCancel={() => setCanceling(null)} />
    </>
  );
}
