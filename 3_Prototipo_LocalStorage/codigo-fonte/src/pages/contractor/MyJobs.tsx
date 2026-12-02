import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Briefcase, Pause, Pencil, Play, PlusCircle, Users, XCircle, CheckCheck } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { useLive } from '../../hooks/useLive';
import { jobService } from '../../services/client';
import { db } from '../../services/db';
import { errorMessage } from '../../services/errors';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog, EmptyState, PageHeader, Tabs } from '../../components/ui/Misc';
import { JobCard } from '../../components/JobCard';
import type { Job, JobStatus } from '../../types';

type Tab = 'todas' | 'abertas' | 'pausadas' | 'finalizadas';
type Pending = { job: Job; next: JobStatus } | null;

export default function MyJobs() {
  const { user } = useAuth();
  const toast = useToast();
  const [tab, setTab] = useState<Tab>('todas');
  const [pending, setPending] = useState<Pending>(null);
  const jobs = useLive(() => (user ? jobService.listByContractor(user.id) : []), [user?.id]);
  const appCount = useLive(() => {
    const m: Record<string, number> = {};
    db.applications.all().forEach((a) => { if (a.status === 'enviada' || a.status === 'aceita') m[a.jobId] = (m[a.jobId] ?? 0) + 1; });
    return m;
  });
  if (!user) return null;

  const groups: Record<Tab, (j: Job) => boolean> = {
    todas: () => true,
    abertas: (j) => j.status === 'aberta' || j.status === 'em_negociacao',
    pausadas: (j) => j.status === 'pausada',
    finalizadas: (j) => ['preenchida', 'cancelada', 'encerrada'].includes(j.status),
  };
  const shown = jobs.filter(groups[tab]);

  const change = async (job: Job, next: JobStatus) => {
    try {
      await jobService.setStatus(user.id, job.id, next);
      toast.success(next === 'pausada' ? 'Vaga pausada.' : next === 'aberta' ? 'Vaga reaberta.' : next === 'encerrada' ? 'Vaga encerrada.' : 'Vaga cancelada.');
    } catch (e) { toast.error(errorMessage(e)); }
    setPending(null);
  };

  return (
    <>
      <PageHeader title="Minhas vagas" subtitle="Publique, edite, pause ou encerre suas oportunidades."
        actions={<Button to="/minhas-vagas/nova" variant="accent" icon={<PlusCircle className="h-4 w-4" />}>Publicar vaga</Button>} />
      <Tabs<Tab> value={tab} onChange={setTab} tabs={[
        { value: 'todas', label: 'Todas', count: jobs.length },
        { value: 'abertas', label: 'Abertas', count: jobs.filter(groups.abertas).length },
        { value: 'pausadas', label: 'Pausadas', count: jobs.filter(groups.pausadas).length },
        { value: 'finalizadas', label: 'Finalizadas', count: jobs.filter(groups.finalizadas).length },
      ]} />
      {shown.length === 0 ? (
        <EmptyState icon={<Briefcase className="h-6 w-6" />} title={jobs.length ? 'Nenhuma vaga neste filtro' : 'Você ainda não publicou vagas'}
          text="Publique uma vaga para começar a receber candidaturas." action={<Button to="/minhas-vagas/nova">Publicar vaga</Button>} />
      ) : (
        <div className="space-y-4">
          {shown.map((job) => {
            const editable = ['aberta', 'pausada', 'em_negociacao'].includes(job.status);
            const n = appCount[job.id] ?? 0;
            return (
              <JobCard key={job.id} job={job} showStatus footer={
                <div className="flex flex-wrap items-center gap-2 bg-paper-50 px-4 py-3">
                  <Link to={`/minhas-vagas/${job.id}/candidatos`} className="mr-auto inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700 hover:underline">
                    <Users className="h-4 w-4" />{n} {n === 1 ? 'candidato' : 'candidatos'}
                  </Link>
                  {editable && <Button size="sm" variant="secondary" to={`/minhas-vagas/${job.id}/editar`} icon={<Pencil className="h-3.5 w-3.5" />}>Editar</Button>}
                  {(job.status === 'aberta' || job.status === 'em_negociacao') && <Button size="sm" variant="secondary" icon={<Pause className="h-3.5 w-3.5" />} onClick={() => change(job, 'pausada')}>Pausar</Button>}
                  {job.status === 'pausada' && <Button size="sm" variant="secondary" icon={<Play className="h-3.5 w-3.5" />} onClick={() => change(job, 'aberta')}>Reabrir</Button>}
                  {editable && <Button size="sm" variant="ghost" icon={<CheckCheck className="h-3.5 w-3.5" />} onClick={() => setPending({ job, next: 'encerrada' })}>Encerrar</Button>}
                  {editable && <Button size="sm" variant="dangerSoft" icon={<XCircle className="h-3.5 w-3.5" />} onClick={() => setPending({ job, next: 'cancelada' })}>Cancelar</Button>}
                </div>
              } />
            );
          })}
        </div>
      )}
      <ConfirmDialog
        open={!!pending}
        title={pending?.next === 'cancelada' ? 'Cancelar esta vaga?' : 'Encerrar esta vaga?'}
        tone={pending?.next === 'cancelada' ? 'danger' : 'primary'}
        confirmLabel={pending?.next === 'cancelada' ? 'Cancelar vaga' : 'Encerrar vaga'}
        message={pending?.next === 'cancelada'
          ? 'A vaga deixará de receber candidaturas, as negociações em andamento serão encerradas e os candidatos serão avisados. Esta ação não pode ser desfeita.'
          : 'A vaga deixará de receber candidaturas e as negociações em andamento serão encerradas. Esta ação não pode ser desfeita.'}
        onConfirm={() => pending && change(pending.job, pending.next)}
        onCancel={() => setPending(null)}
      />
    </>
  );
}
