import { useState } from 'react';
import { BadgeCheck, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { useLive } from '../../hooks/useLive';
import { adminService } from '../../services/client';
import type { VerificationItem } from '../../services/adminService';
import { userService } from '../../services/client';
import { AppError, errorMessage } from '../../services/errors';
import { formatDateTime } from '../../utils/date';
import { maskDocument } from '../../utils/format';
import { isCnpj, isCpf } from '../../utils/validation';
import { Badge, EmptyState, Modal, PageHeader, Tabs } from '../../components/ui/Misc';
import { Button } from '../../components/ui/Button';
import { Checkbox, Textarea } from '../../components/ui/Form';
import type { StoredDocument, VerificationStatus } from '../../types';

type Tab = 'todas' | VerificationStatus;
const LABEL: Record<VerificationStatus, { label: string; tone: 'warn' | 'ok' | 'danger' | 'muted' }> = {
  pending: { label: 'Pendente', tone: 'warn' }, approved: { label: 'Aprovado', tone: 'ok' }, rejected: { label: 'Rejeitado', tone: 'danger' }, unsubmitted: { label: 'Não enviado', tone: 'muted' },
};

/** Abre um anexo (data URL) em nova aba via Blob, pois navegadores bloqueiam data: no topo. */
function openDoc(d: StoredDocument) {
  const [head, b64] = d.dataUrl.split(',');
  const bin = atob(b64); const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  window.open(URL.createObjectURL(new Blob([arr], { type: head.match(/:(.*?);/)?.[1] ?? d.mime })), '_blank');
}

function Proof({ label, d }: { label: string; d?: StoredDocument }) {
  return (
    <div className="min-w-0 flex-1">
      <p className="mb-1 text-xs font-semibold text-ink-500">{label}</p>
      {d ? (d.mime === 'application/pdf'
        ? <Button size="sm" variant="secondary" onClick={() => openDoc(d)}>Abrir PDF</Button>
        : <button type="button" onClick={() => openDoc(d)} className="block overflow-hidden rounded-lg border border-ink-100"><img src={d.dataUrl} alt={label} className="h-36 w-full object-cover" /></button>)
        : <p className="rounded-lg bg-ink-100 p-3 text-xs text-ink-500">Não enviado.</p>}
    </div>
  );
}

export default function AdminVerifications() {
  const { user } = useAuth();
  const toast = useToast();
  const [tab, setTab] = useState<Tab>('pending');
  const [open, setOpen] = useState<VerificationItem | null>(null);
  const [checks, setChecks] = useState<boolean[]>([]);
  const [note, setNote] = useState('');
  const [err, setErr] = useState('');
  const all = useLive(() => adminService.listVerifications());
  if (!user) return null;
  const rows = tab === 'todas' ? all : all.filter((v) => v.status === tab);
  const count = (s: VerificationStatus) => all.filter((v) => v.status === s).length;
  const pj = (v: VerificationItem) => v.role === 'contractor' && v.type === 'pj';
  const checklist = (v: VerificationItem) => [
    'O documento está legível, dentro da validade e a foto é nítida.',
    'O rosto da selfie confere com a foto do documento.',
    `O nome${pj(v) ? ' do responsável' : ''} e o ${pj(v) ? 'CNPJ' : 'CPF'} do documento conferem com o cadastro.`,
    ...(pj(v) ? ['O cartão CNPJ / contrato social confere com a razão social e o CNPJ informados.'] : []),
  ];
  const openReview = (v: VerificationItem) => { setOpen(v); setChecks(checklist(v).map(() => false)); setNote(''); setErr(''); };
  const decide = async (decision: 'approved' | 'rejected') => {
    if (!open) return;
    try {
      await adminService.reviewVerification(user.id, open.userId, open.role, decision, note);
      toast.success(decision === 'approved' ? 'Cadastro aprovado.' : 'Cadastro rejeitado.'); setOpen(null);
    } catch (e) { setErr(e instanceof AppError && e.fields?.note ? e.fields.note : errorMessage(e)); }
  };
  const person = open ? userService.get(open.userId) : undefined;
  const allChecked = checks.length > 0 && checks.every(Boolean);

  return (
    <>
      <PageHeader title="Verificações" subtitle="Aprove somente quem comprovar que existe: documento, selfie e, para empresas, o comprovante do CNPJ." />
      <Tabs<Tab> value={tab} onChange={setTab} tabs={[{ value: 'pending', label: 'Pendentes', count: count('pending') }, { value: 'approved', label: 'Aprovados', count: count('approved') }, { value: 'rejected', label: 'Rejeitados', count: count('rejected') }, { value: 'todas', label: 'Todos', count: all.length }]} />
      {rows.length === 0 ? <EmptyState icon={<ShieldCheck className="h-6 w-6" />} title="Nenhuma verificação neste filtro" /> : (
        <ul className="space-y-3">{rows.map((v) => {
          const u = userService.get(v.userId); const st = LABEL[v.status];
          const docOk = v.document ? (pj(v) ? isCnpj(v.document) : isCpf(v.document)) : null;
          const display = v.role === 'contractor' ? userService.displayName(v.userId, 'contractor') : u?.name;
          return (
            <li key={`${v.role}-${v.userId}`} className="card flex flex-wrap items-start gap-4 p-4">
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2"><Badge tone={st.tone}>{st.label}</Badge><Badge tone="brand">{v.role === 'freelancer' ? 'Freelancer' : pj(v) ? 'Contratante · Empresa' : 'Contratante · Pessoa física'}</Badge>
                  {v.submittedAt && <span className="text-xs text-ink-500">enviado em {formatDateTime(v.submittedAt)}</span>}</div>
                <p className="font-semibold">{display}{v.legalName && v.legalName !== display ? <span className="font-normal text-ink-500"> · {v.legalName}</span> : null}</p>
                <p className="text-sm text-ink-500">{u?.email} · {u?.phone}</p>
                {v.document && <p className="text-sm">{pj(v) ? 'CNPJ' : 'CPF'} {maskDocument(pj(v) ? 'pj' : 'pf', v.document)} <span className={docOk ? 'text-ok-700' : 'text-danger-700'}>({docOk ? 'dígitos válidos' : 'dígitos inválidos'})</span></p>}
                {v.legacy && <p className="text-xs text-ink-500">Cadastro anterior à verificação (aprovado automaticamente, sem documentos).</p>}
                {v.status === 'rejected' && v.note && <p className="text-sm text-danger-700">Motivo: {v.note}</p>}
              </div>
              {!v.legacy && <Button variant={v.status === 'pending' ? 'primary' : 'secondary'} onClick={() => openReview(v)}>{v.status === 'pending' ? 'Analisar' : 'Ver documentos'}</Button>}
            </li>
          );
        })}</ul>
      )}
      <Modal open={!!open} onClose={() => setOpen(null)} wide title="Análise de verificação"
        footer={open?.status === 'pending' ? <><Button variant="secondary" onClick={() => setOpen(null)}>Fechar</Button><Button variant="danger" onClick={() => decide('rejected')}>Rejeitar</Button><Button disabled={!allChecked} icon={<BadgeCheck className="h-4 w-4" />} onClick={() => decide('approved')}>Aprovar</Button></> : <Button variant="secondary" onClick={() => setOpen(null)}>Fechar</Button>}>
        {open && (
          <div className="space-y-4">
            <p className="text-sm"><strong>{person?.name}</strong> · nascimento {person?.birthDate.split('-').reverse().join('/')} · {open.document ? `${pj(open) ? 'CNPJ' : 'CPF'} ${maskDocument(pj(open) ? 'pj' : 'pf', open.document)}` : ''}{open.legalName ? ` · ${open.legalName}` : ''}</p>
            <div className="flex flex-col gap-3 sm:flex-row"><Proof label="Documento com foto" d={open.proofs?.idDoc} /><Proof label="Selfie com o documento" d={open.proofs?.selfie} />{pj(open) && <Proof label="Cartão CNPJ / contrato social" d={open.proofs?.companyDoc} />}</div>
            {open.status === 'pending' && (
              <>
                <div className="space-y-2 rounded-xl bg-paper p-3"><p className="text-sm font-semibold">Confira antes de aprovar</p>
                  {checklist(open).map((t, i) => <Checkbox key={i} checked={checks[i] ?? false} onChange={(val) => setChecks((c) => c.map((x, j) => (j === i ? val : x)))} label={t} />)}</div>
                <Textarea label="Motivo (obrigatório para rejeitar)" rows={2} value={note} onChange={(e) => setNote(e.target.value)} error={err} />
              </>
            )}
          </div>
        )}
      </Modal>
    </>
  );
}
