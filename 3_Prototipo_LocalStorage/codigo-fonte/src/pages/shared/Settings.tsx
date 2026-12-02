import { useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Database, RotateCcw, Trash2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { useLive } from '../../hooks/useLive';
import { authService } from '../../services/client';
import { API_MODE } from '../../services/mode';
import { seedService } from '../../services/client';
import { reportService } from '../../services/client';
import { storageUsageBytes } from '../../services/storage';
import { AppError, errorMessage } from '../../services/errors';
import { REPORT_REASON, REPORT_STATUS, REPORT_TARGET } from '../../data/constants';
import { formatBytes, maskPhoneInput } from '../../utils/format';
import { formatDate, formatDateTime } from '../../utils/date';
import { Badge, ConfirmDialog, PageHeader, Section } from '../../components/ui/Misc';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Form';
import type { UserRole } from '../../types';

export default function Settings() {
  const { user, logout } = useAuth();
  const toast = useToast();
  const nav = useNavigate();
  const [name, setName] = useState(user?.name ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [acctErr, setAcctErr] = useState<Record<string, string>>({});
  const [cur, setCur] = useState('');
  const [next, setNext] = useState('');
  const [pwErr, setPwErr] = useState<Record<string, string>>({});
  const [dialog, setDialog] = useState<null | 'reset' | 'delete'>(null);
  const [delPw, setDelPw] = useState('');
  const [delErr, setDelErr] = useState('');
  const reports = useLive(() => (user ? reportService.listByReporter(user.id) : []), [user?.id]);
  const usage = useLive(() => storageUsageBytes());
  if (!user) return null;
  const isAdmin = user.kind === 'admin';

  const saveAcct = async (e: FormEvent) => {
    e.preventDefault();
    try { await authService.updateAccount(user.id, { name, phone }); setAcctErr({}); toast.success('Dados atualizados.'); }
    catch (err) { setAcctErr(err instanceof AppError && err.fields ? err.fields : {}); toast.error(errorMessage(err)); }
  };
  const savePw = async (e: FormEvent) => {
    e.preventDefault();
    try { await authService.changePassword(user.id, cur, next); setPwErr({}); setCur(''); setNext(''); toast.success('Senha alterada.'); }
    catch (err) { setPwErr(err instanceof AppError && err.fields ? err.fields : {}); toast.error(errorMessage(err)); }
  };
  const enable = async (r: UserRole) => { try { await authService.enableRole(user.id, r); toast.success(`Perfil de ${r === 'freelancer' ? 'freelancer' : 'contratante'} habilitado.`); } catch (e) { toast.error(errorMessage(e)); } };
  const doReset = () => { seedService.resetDemoData(); setDialog(null); toast.success('Dados de demonstração restaurados. Entre novamente.'); nav('/entrar'); };
  const doDelete = async () => {
    try { await authService.deleteAccount(user.id, delPw); toast.success('Conta excluída. Seus dados pessoais foram anonimizados.'); nav('/'); }
    catch (e) { setDelErr(errorMessage(e)); }
  };

  return (
    <>
      <PageHeader title="Configurações" subtitle={user.email} />
      <div className="max-w-3xl space-y-8">
        <Section title="Dados da conta">
          <form onSubmit={saveAcct} noValidate className="card space-y-4 p-5">
            <Input label="Nome completo" value={name} onChange={(e) => setName(e.target.value)} error={acctErr.name} />
            <Input label="Telefone" inputMode="tel" value={phone} onChange={(e) => setPhone(maskPhoneInput(e.target.value))} error={acctErr.phone} />
            <div className="flex justify-end"><Button type="submit">Salvar</Button></div>
          </form>
        </Section>

        {!isAdmin && (
          <Section title="Perfis">
            <div className="card space-y-3 p-5 text-sm">
              <p className="text-ink-500">Você pode atuar como freelancer e contratante com a mesma conta.</p>
              {(['freelancer', 'contractor'] as UserRole[]).map((r) => (
                <div key={r} className="flex items-center justify-between gap-3 rounded-xl bg-paper px-4 py-3">
                  <span className="font-medium">{r === 'freelancer' ? 'Freelancer' : 'Contratante'}</span>
                  {user.roles.includes(r) ? <Badge tone="ok">Ativo</Badge> : <Button size="sm" onClick={() => enable(r)}>Habilitar</Button>}
                </div>
              ))}
            </div>
          </Section>
        )}

        <Section title="Alterar senha">
          <form onSubmit={savePw} noValidate className="card space-y-4 p-5">
            <Input label="Senha atual" type="password" autoComplete="current-password" value={cur} onChange={(e) => setCur(e.target.value)} error={pwErr.current} />
            <Input label="Nova senha" type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} error={pwErr.next} hint="Mínimo de 6 caracteres, com letras e números." />
            <div className="flex justify-end"><Button type="submit">Alterar senha</Button></div>
          </form>
        </Section>

        {!isAdmin && (
          <Section title="Minhas denúncias">
            {reports.length === 0 ? <p className="card p-5 text-sm text-ink-500">Você não fez denúncias.</p> : (
              <ul className="card divide-y divide-ink-100">
                {reports.map((r) => (
                  <li key={r.id} className="space-y-1 px-5 py-3 text-sm">
                    <div className="flex flex-wrap items-center gap-2"><strong>{REPORT_TARGET[r.targetType]}</strong> · {REPORT_REASON[r.reason]}<Badge tone={REPORT_STATUS[r.status].tone}>{REPORT_STATUS[r.status].label}</Badge><span className="text-xs text-ink-400">{formatDate(r.createdAt)}</span></div>
                    {r.adminNote && <p className="text-ink-500">Parecer: {r.adminNote}</p>}
                  </li>
                ))}
              </ul>
            )}
          </Section>
        )}

        {!API_MODE && <Section title="Dados de demonstração">
          <div className="card space-y-3 p-5 text-sm">
            <p className="flex items-center gap-2 text-ink-700"><Database className="h-4 w-4 text-brand-600" /> Todos os dados ficam no localStorage deste navegador ({formatBytes(usage)} em uso).</p>
            {seedService.meta() && <p className="text-xs text-ink-400">Dados iniciais criados em {formatDateTime(seedService.meta()!.seededAt)}.</p>}
            <Button variant="secondary" icon={<RotateCcw className="h-4 w-4" />} onClick={() => setDialog('reset')}>Restaurar dados de demonstração</Button>
          </div>
        </Section>}

        {!isAdmin && (
          <Section title="Zona de risco">
            <div className="card flex flex-wrap items-center justify-between gap-3 border-danger-500/30 p-5">
              <div className="max-w-md text-sm"><p className="font-semibold">Excluir minha conta</p><p className="text-ink-500">Seus dados pessoais serão anonimizados. Contratos, negociações e avaliações são preservados sem identificação.</p></div>
              <Button variant="dangerSoft" icon={<Trash2 className="h-4 w-4" />} onClick={() => { setDelPw(''); setDelErr(''); setDialog('delete'); }}>Excluir conta</Button>
            </div>
          </Section>
        )}
        <div><Button variant="ghost" onClick={async () => { await logout(); nav('/'); }}>Sair da conta</Button></div>
      </div>

      <ConfirmDialog open={dialog === 'reset'} tone="danger" title="Restaurar dados de demonstração?" confirmLabel="Restaurar"
        message="Tudo o que foi cadastrado neste navegador será apagado e os dados fictícios originais voltarão. Uma cópia de segurança bruta é mantida no navegador. Você será desconectado."
        onCancel={() => setDialog(null)} onConfirm={doReset} />
      <ConfirmDialog open={dialog === 'delete'} tone="danger" title="Excluir conta?" confirmLabel="Excluir definitivamente"
        message="Esta ação não pode ser desfeita. Confirme com sua senha." onCancel={() => setDialog(null)} onConfirm={doDelete}>
        <div className="mt-3"><Input label="Senha" type="password" value={delPw} onChange={(e) => setDelPw(e.target.value)} error={delErr} /></div>
      </ConfirmDialog>
    </>
  );
}
