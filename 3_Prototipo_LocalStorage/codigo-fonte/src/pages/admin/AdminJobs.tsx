import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Trash2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { useLive } from '../../hooks/useLive';
import { db } from '../../services/db';
import { adminService } from '../../services/client';
import { userService } from '../../services/client';
import { errorMessage } from '../../services/errors';
import { CATEGORIES, JOB_STATUS } from '../../data/constants';
import { formatDate } from '../../utils/date';
import { formatMoney, normalize } from '../../utils/format';
import { Badge, ConfirmDialog, EmptyState, PageHeader } from '../../components/ui/Misc';
import { Button } from '../../components/ui/Button';
import { Input, Select } from '../../components/ui/Form';
import type { Job } from '../../types';

export default function AdminJobs() {
  const { user } = useAuth();
  const toast = useToast();
  const [q, setQ] = useState(''); const [status, setStatus] = useState(''); const [cat, setCat] = useState('');
  const [rm, setRm] = useState<Job | null>(null);
  const jobs = useLive(() => [...db.jobs.all()].sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
  if (!user) return null;
  const rows = jobs.filter((j) => (!q || normalize(j.title).includes(normalize(q))) && (!status || j.status === status) && (!cat || j.category === cat));
  const remove = async () => { if (!rm) return; try { await adminService.removeJob(user.id, rm.id); toast.success('Vaga removida da plataforma.'); } catch (e) { toast.error(errorMessage(e)); } setRm(null); };
  return (
    <>
      <PageHeader title="Vagas publicadas" subtitle={`${rows.length} de ${jobs.length} vagas`} />
      <div className="card mb-4 grid gap-3 p-4 sm:grid-cols-3">
        <Input label="Buscar" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Título" />
        <Select label="Status" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">Todos</option>{Object.entries(JOB_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</Select>
        <Select label="Categoria" value={cat} onChange={(e) => setCat(e.target.value)}><option value="">Todas</option>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</Select>
      </div>
      {rows.length === 0 ? <EmptyState title="Nenhuma vaga encontrada" /> : (
        <div className="card overflow-x-auto"><table className="w-full min-w-[44rem] text-left text-sm">
          <thead className="border-b border-ink-100 bg-paper text-xs uppercase tracking-wide text-ink-500"><tr><th className="px-4 py-3">Vaga</th><th className="px-4 py-3">Contratante</th><th className="px-4 py-3">Data</th><th className="px-4 py-3">Valor</th><th className="px-4 py-3">Status</th><th className="px-4 py-3" /></tr></thead>
          <tbody className="divide-y divide-ink-100">{rows.map((j) => (
            <tr key={j.id}><td className="px-4 py-3"><Link to={`/vagas/${j.id}`} className="font-semibold hover:underline">{j.title}</Link><p className="text-xs text-ink-500">{j.category}</p></td>
              <td className="px-4 py-3">{userService.displayName(j.contractorId, 'contractor')}</td><td className="px-4 py-3">{formatDate(j.date)}</td><td className="px-4 py-3">{formatMoney(j.value)}</td>
              <td className="px-4 py-3"><Badge tone={JOB_STATUS[j.status].tone}>{JOB_STATUS[j.status].label}</Badge></td>
              <td className="px-4 py-3 text-right">{!['cancelada', 'encerrada', 'preenchida'].includes(j.status) && <Button size="sm" variant="dangerSoft" icon={<Trash2 className="h-3.5 w-3.5" />} onClick={() => setRm(j)}>Remover</Button>}</td></tr>))}</tbody></table></div>
      )}
      <ConfirmDialog open={!!rm} tone="danger" title="Remover vaga?" confirmLabel="Remover" message="A vaga será cancelada e candidaturas/negociações em andamento serão encerradas." onCancel={() => setRm(null)} onConfirm={remove} />
    </>
  );
}
