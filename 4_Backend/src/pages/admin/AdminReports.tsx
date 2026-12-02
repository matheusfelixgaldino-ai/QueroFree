import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Ban, Clock, Flag, Trash2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { useLive } from '../../hooks/useLive';
import { db } from '../../services/db';
import { reportService } from '../../services/client';
import { userService } from '../../services/client';
import { errorMessage, AppError } from '../../services/errors';
import { REPORT_REASON, REPORT_STATUS, REPORT_TARGET } from '../../data/constants';
import { formatDateTime } from '../../utils/date';
import { Badge, EmptyState, Modal, PageHeader, Tabs } from '../../components/ui/Misc';
import { Button } from '../../components/ui/Button';
import { Select, Textarea } from '../../components/ui/Form';
import type { Report, ReportStatus } from '../../types';

type Tab = 'todas' | ReportStatus;

function targetLabel(r: Report): { text: string; to?: string } {
  if (r.targetType === 'user') return { text: userService.displayName(r.targetId), to: `/perfil/${r.targetId}` };
  if (r.targetType === 'job') { const j = db.jobs.get(r.targetId); return { text: j ? j.title : 'Vaga removida', to: j ? `/vagas/${j.id}` : undefined }; }
  const rv = db.reviews.get(r.targetId);
  return { text: rv ? `“${rv.comment.slice(0, 80)}” — ${userService.displayName(rv.reviewerId)}` : 'Avaliação removida' };
}

export default function AdminReports() {
  const { user } = useAuth();
  const toast = useToast();
  const [tab, setTab] = useState<Tab>('pendente');
  const [openId, setOpenId] = useState<string | null>(null);
  const [status, setStatus] = useState<ReportStatus>('em_analise');
  const [note, setNote] = useState('');
  const [err, setErr] = useState('');
  const all = useLive(() => [...db.reports.all()].sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
  const current = useLive(() => reportService.get(openId ?? undefined), [openId]);
  if (!user) return null;
  const rows = tab === 'todas' ? all : all.filter((r) => r.status === tab);

  const open = (r: Report) => { setOpenId(r.id); setStatus(r.status === 'pendente' ? 'em_analise' : r.status); setNote(r.adminNote ?? ''); setErr(''); };
  const save = async () => {
    if (!current) return;
    try { await reportService.setStatus(user.id, current.id, status, note); toast.success('Denúncia atualizada.'); setErr(''); }
    catch (e) { setErr(e instanceof AppError && e.fields?.note ? e.fields.note : errorMessage(e)); toast.error(errorMessage(e)); }
  };
  const act = async (a: 'block' | 'suspend' | 'remove_content') => {
    if (!current) return;
    try { await reportService.applyAction(user.id, current.id, a, 7); toast.success('Medida aplicada.'); } catch (e) { toast.error(errorMessage(e)); }
  };

  return (
    <>
      <PageHeader title="Denúncias" subtitle="Analise e aplique medidas administrativas." />
      <Tabs<Tab> value={tab} onChange={setTab} tabs={[{ value: 'pendente', label: 'Pendentes', count: all.filter((r) => r.status === 'pendente').length }, { value: 'em_analise', label: 'Em análise', count: all.filter((r) => r.status === 'em_analise').length },
        { value: 'procedente', label: 'Procedentes', count: all.filter((r) => r.status === 'procedente').length }, { value: 'improcedente', label: 'Improcedentes', count: all.filter((r) => r.status === 'improcedente').length }, { value: 'todas', label: 'Todas', count: all.length }]} />
      {rows.length === 0 ? <EmptyState icon={<Flag className="h-6 w-6" />} title="Nenhuma denúncia neste filtro" /> : (
        <ul className="space-y-3">{rows.map((r) => {
          const t = targetLabel(r);
          return (
            <li key={r.id} className="card flex flex-wrap items-start gap-4 p-4">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2"><Badge tone="brand">{REPORT_TARGET[r.targetType]}</Badge><Badge tone={REPORT_STATUS[r.status].tone}>{REPORT_STATUS[r.status].label}</Badge><span className="text-xs text-ink-400">{formatDateTime(r.createdAt)}</span></div>
                <p className="mt-1 font-semibold">{t.to ? <Link to={t.to} className="hover:underline">{t.text}</Link> : t.text}</p>
                <p className="text-sm text-ink-500">{REPORT_REASON[r.reason]} · por {userService.displayName(r.reporterId)}</p>
                <p className="mt-1 line-clamp-2 text-sm text-ink-700">{r.description}</p>
                {r.actionTaken && <p className="mt-1 text-xs font-semibold text-danger-700">Medida: {r.actionTaken}</p>}
              </div>
              <Button size="sm" variant={r.status === 'pendente' ? 'primary' : 'secondary'} onClick={() => open(r)}>Analisar</Button>
            </li>
          );
        })}</ul>
      )}

      <Modal wide open={!!current} onClose={() => setOpenId(null)} title="Análise da denúncia"
        footer={<><Button variant="secondary" onClick={() => setOpenId(null)}>Fechar</Button><Button onClick={save}>Salvar parecer</Button></>}>
        {current && (
          <div className="space-y-4">
            <div className="rounded-xl bg-paper p-4 text-sm">
              <p><strong>{REPORT_TARGET[current.targetType]}:</strong> {targetLabel(current).text}</p>
              <p><strong>Motivo:</strong> {REPORT_REASON[current.reason]}</p>
              <p><strong>Denunciante:</strong> {userService.displayName(current.reporterId)}</p>
              <p className="mt-2 whitespace-pre-line text-ink-700">{current.description}</p>
            </div>
            <Select label="Status" value={status} onChange={(e) => setStatus(e.target.value as ReportStatus)}>
              {(Object.keys(REPORT_STATUS) as ReportStatus[]).filter((s) => s !== 'pendente').map((s) => <option key={s} value={s}>{REPORT_STATUS[s].label}</option>)}
            </Select>
            <Textarea label="Parecer do administrador" rows={3} value={note} onChange={(e) => setNote(e.target.value)} error={err} hint="Obrigatório ao marcar como procedente ou improcedente." />
            <div className="rounded-xl border border-ink-100 p-4">
              <p className="mb-2 text-sm font-semibold">Medidas administrativas</p>
              {current.status !== 'procedente' ? <p className="text-xs text-ink-500">Disponíveis após salvar a denúncia como <strong>procedente</strong>.</p> : (
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="secondary" icon={<Clock className="h-3.5 w-3.5" />} onClick={() => act('suspend')}>Suspender usuário (7 dias)</Button>
                  <Button size="sm" variant="dangerSoft" icon={<Ban className="h-3.5 w-3.5" />} onClick={() => act('block')}>Bloquear usuário</Button>
                  {current.targetType !== 'user' && <Button size="sm" variant="dangerSoft" icon={<Trash2 className="h-3.5 w-3.5" />} onClick={() => act('remove_content')}>Remover {current.targetType === 'job' ? 'vaga' : 'avaliação'}</Button>}
                </div>
              )}
              {current.actionTaken && <p className="mt-2 text-xs font-semibold text-danger-700">Medida aplicada: {current.actionTaken}</p>}
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
