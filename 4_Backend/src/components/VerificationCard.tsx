import { useState } from 'react';
import { BadgeCheck, Clock, ShieldAlert } from 'lucide-react';
import { useToast } from '../contexts/ToastContext';
import { useLive } from '../hooks/useLive';
import { userService } from '../services/client';
import { AppError, errorMessage } from '../services/errors';
import { formatDateTime } from '../utils/date';
import { maskDocument } from '../utils/format';
import { Button } from './ui/Button';
import { Badge } from './ui/Misc';
import { VerificationFields, emptyVerification } from './VerificationFields';
import type { VerificationState } from './VerificationFields';

/** Situação da verificação de identidade e formulário de envio/reenvio. */
export function VerificationCard({ userId, role }: { userId: string; role: 'freelancer' | 'contractor' }) {
  const toast = useToast();
  const cp = useLive(() => (role === 'contractor' ? userService.getContractorProfile(userId) : undefined), [userId, role]);
  const fp = useLive(() => (role === 'freelancer' ? userService.getFreelancerProfile(userId) : undefined), [userId, role]);
  const rec = role === 'contractor' ? cp : fp;
  const status = role === 'contractor' ? userService.verificationOf(cp) : userService.verificationOfFreelancer(fp);
  const [v, setV] = useState<VerificationState>(() => emptyVerification(cp?.type ?? 'pf'));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    try {
      if (role === 'contractor') await userService.submitVerification(userId, { ...v, legalName: v.type === 'pf' ? (rec?.legalName || v.legalName || '') : v.legalName });
      else await userService.submitFreelancerVerification(userId, { document: v.document, proofs: v.proofs });
      setErrors({}); toast.success('Documentos enviados para análise.');
    } catch (e) {
      setErrors(e instanceof AppError && e.fields ? e.fields : {}); toast.error(errorMessage(e));
    } finally { setBusy(false); }
  };

  const doc = rec?.document ? maskDocument(role === 'contractor' && cp?.type === 'pj' ? 'pj' : 'pf', rec.document) : null;
  if (status === 'approved') return (
    <div className="card flex items-start gap-3 border-ok-500/40 p-4"><BadgeCheck className="mt-0.5 h-6 w-6 shrink-0 text-ok-700" />
      <div><p className="font-semibold">Identidade verificada <Badge tone="ok">Aprovado</Badge></p>
        <p className="text-sm text-ink-500">{doc ? `${role === 'contractor' && cp?.type === 'pj' ? 'CNPJ' : 'CPF'} ${doc}` : 'Cadastro anterior à verificação, mantido como aprovado.'}{rec?.reviewedAt ? ` · aprovado em ${formatDateTime(rec.reviewedAt)}` : ''}</p></div></div>
  );
  if (status === 'pending') return (
    <div className="card flex items-start gap-3 border-signal-500/50 bg-signal-50 p-4"><Clock className="mt-0.5 h-6 w-6 shrink-0 text-signal-700" />
      <div><p className="font-semibold text-signal-700">Cadastro em análise</p>
        <p className="text-sm text-ink-700">Enviamos seus documentos{rec?.submittedAt ? ` em ${formatDateTime(rec.submittedAt)}` : ''} para a administração. {role === 'contractor' ? 'Você poderá publicar vagas assim que for aprovado.' : 'Você poderá se candidatar às vagas assim que for aprovado.'}</p></div></div>
  );
  return (
    <div className="card space-y-4 p-5">
      <div className="flex items-start gap-3"><ShieldAlert className="mt-0.5 h-6 w-6 shrink-0 text-danger-700" />
        <div><p className="font-semibold">{status === 'rejected' ? 'Verificação rejeitada' : 'Verifique sua identidade'}</p>
          {status === 'rejected' && rec?.verificationNote && <p className="text-sm text-danger-700">Motivo: {rec.verificationNote}</p>}
          <p className="text-sm text-ink-500">{role === 'contractor' ? 'Para publicar vagas' : 'Para se candidatar às vagas'}, precisamos confirmar que você existe.</p></div></div>
      <VerificationFields role={role} value={v} onChange={setV} errors={errors} />
      <div className="flex justify-end"><Button onClick={submit} loading={busy}>Enviar para análise</Button></div>
    </div>
  );
}
