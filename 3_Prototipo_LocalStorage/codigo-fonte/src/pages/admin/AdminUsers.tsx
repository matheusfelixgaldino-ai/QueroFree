import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Ban, CheckCircle2, Clock } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { useLive } from '../../hooks/useLive';
import { userService } from '../../services/client';
import { adminService } from '../../services/client';
import { effectiveStatus } from '../../services/authService';
import { errorMessage } from '../../services/errors';
import { formatDate } from '../../utils/date';
import { normalize } from '../../utils/format';
import { Badge, EmptyState, Modal, PageHeader } from '../../components/ui/Misc';
import { Button } from '../../components/ui/Button';
import { Input, Select, Textarea } from '../../components/ui/Form';
import type { AccountStatus, User } from '../../types';

const ST: Record<AccountStatus, { label: string; tone: 'ok' | 'warn' | 'danger' | 'muted' }> = {
  active: { label: 'Ativo', tone: 'ok' }, suspended: { label: 'Suspenso', tone: 'warn' }, blocked: { label: 'Bloqueado', tone: 'danger' }, deleted: { label: 'Excluído', tone: 'muted' },
};

export default function AdminUsers() {
  const { user: admin } = useAuth();
  const toast = useToast();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [role, setRole] = useState('');
  const [target, setTarget] = useState<{ u: User; action: 'blocked' | 'suspended' } | null>(null);
  const [days, setDays] = useState('7');
  const [reason, setReason] = useState('');
  const users = useLive(() => userService.list().filter((u) => u.kind === 'user'));
  if (!admin) return null;

  const rows = users.filter((u) => {
    if (q && !normalize(`${u.name} ${u.email}`).includes(normalize(q))) return false;
    if (status && effectiveStatus(u) !== status) return false;
    if (role && !u.roles.includes(role as 'freelancer' | 'contractor')) return false;
    return true;
  });

  const apply = async () => {
    if (!target) return;
    try {
      await adminService.setUserStatus(admin.id, target.u.id, target.action, { days: Number(days) || 7, reason });
      toast.success(target.action === 'blocked' ? 'Usuário bloqueado.' : 'Usuário suspenso.');
      setTarget(null); setReason('');
    } catch (e) { toast.error(errorMessage(e)); }
  };
  const reactivate = async (u: User) => { try { await adminService.setUserStatus(admin.id, u.id, 'active'); toast.success('Usuário reativado.'); } catch (e) { toast.error(errorMessage(e)); } };

  return (
    <>
      <PageHeader title="Usuários" subtitle={`${rows.length} de ${users.length} usuários`} />
      <div className="card mb-4 grid gap-3 p-4 sm:grid-cols-3">
        <Input label="Buscar" placeholder="Nome ou e-mail" value={q} onChange={(e) => setQ(e.target.value)} />
        <Select label="Perfil" value={role} onChange={(e) => setRole(e.target.value)}><option value="">Todos</option><option value="freelancer">Freelancer</option><option value="contractor">Contratante</option></Select>
        <Select label="Situação" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">Todas</option><option value="active">Ativo</option><option value="suspended">Suspenso</option><option value="blocked">Bloqueado</option><option value="deleted">Excluído</option></Select>
      </div>
      {rows.length === 0 ? <EmptyState title="Nenhum usuário encontrado" /> : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[44rem] text-left text-sm">
            <thead className="border-b border-ink-100 bg-paper text-xs uppercase tracking-wide text-ink-500"><tr><th className="px-4 py-3">Usuário</th><th className="px-4 py-3">Perfis</th><th className="px-4 py-3">Cadastro</th><th className="px-4 py-3">Situação</th><th className="px-4 py-3 text-right">Ações</th></tr></thead>
            <tbody className="divide-y divide-ink-100">
              {rows.map((u) => {
                const st = effectiveStatus(u);
                return (
                  <tr key={u.id}>
                    <td className="px-4 py-3"><Link to={`/perfil/${u.id}`} className="font-semibold hover:underline">{u.name}</Link><p className="text-xs text-ink-500">{u.email}</p></td>
                    <td className="px-4 py-3"><div className="flex gap-1">{u.roles.map((r) => <Badge key={r} tone={r === 'freelancer' ? 'brand' : 'ok'}>{r === 'freelancer' ? 'Freelancer' : 'Contratante'}</Badge>)}</div></td>
                    <td className="px-4 py-3 text-ink-500">{formatDate(u.createdAt)}</td>
                    <td className="px-4 py-3"><Badge tone={ST[st].tone}>{ST[st].label}</Badge>{u.statusReason && st !== 'active' && <p className="mt-0.5 text-xs text-ink-400">{u.statusReason}</p>}{st === 'suspended' && u.suspendedUntil && <p className="text-xs text-ink-400">até {formatDate(u.suspendedUntil)}</p>}</td>
                    <td className="px-4 py-3"><div className="flex justify-end gap-1.5">
                      {st !== 'deleted' && st === 'active' && <><Button size="sm" variant="secondary" icon={<Clock className="h-3.5 w-3.5" />} onClick={() => { setTarget({ u, action: 'suspended' }); setReason(''); }}>Suspender</Button><Button size="sm" variant="dangerSoft" icon={<Ban className="h-3.5 w-3.5" />} onClick={() => { setTarget({ u, action: 'blocked' }); setReason(''); }}>Bloquear</Button></>}
                      {(st === 'blocked' || st === 'suspended') && <Button size="sm" variant="secondary" icon={<CheckCircle2 className="h-3.5 w-3.5" />} onClick={() => reactivate(u)}>Reativar</Button>}
                    </div></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <Modal open={!!target} onClose={() => setTarget(null)} title={target?.action === 'blocked' ? 'Bloquear usuário' : 'Suspender usuário'}
        footer={<><Button variant="secondary" onClick={() => setTarget(null)}>Cancelar</Button><Button variant="danger" onClick={apply}>{target?.action === 'blocked' ? 'Bloquear' : 'Suspender'}</Button></>}>
        <div className="space-y-4">
          <p className="text-sm">Usuário: <strong>{target?.u.name}</strong>. Ele não poderá entrar na plataforma{target?.action === 'suspended' ? ' durante o período' : ''}.</p>
          {target?.action === 'suspended' && <Input label="Dias de suspensão" type="number" min={1} value={days} onChange={(e) => setDays(e.target.value)} />}
          <Textarea label="Motivo" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} />
        </div>
      </Modal>
    </>
  );
}
