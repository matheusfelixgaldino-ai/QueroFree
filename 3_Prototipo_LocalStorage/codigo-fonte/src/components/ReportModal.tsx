import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Flag } from 'lucide-react';
import { Modal } from './ui/Misc';
import { Button } from './ui/Button';
import { Select, Textarea } from './ui/Form';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { REPORT_REASON } from '../data/constants';
import { reportService } from '../services/client';
import { errorMessage, AppError } from '../services/errors';
import type { ReportReason, ReportTargetType } from '../types';

interface Props { targetType: ReportTargetType; targetId: string; label?: string; className?: string }

export function ReportButton({ targetType, targetId, label = 'Denunciar', className = '' }: Props) {
  const { user } = useAuth();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<ReportReason>('fraude');
  const [description, setDescription] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!user) return;
    setBusy(true);
    try {
      await reportService.create(user.id, { targetType, targetId, reason, description });
      toast.success('Denúncia registrada. A administração fará a análise.');
      setOpen(false);
      setDescription('');
      setErrors({});
    } catch (e) {
      setErrors(e instanceof AppError && e.fields ? e.fields : {});
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  if (user?.kind === 'admin') return null;
  return (
    <>
      <button onClick={() => setOpen(true)} className={`inline-flex items-center gap-1.5 text-xs font-medium text-ink-400 hover:text-danger-700 ${className}`}>
        <Flag className="h-3.5 w-3.5" /> {label}
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="Fazer uma denúncia"
        footer={user ? <><Button variant="secondary" onClick={() => setOpen(false)}>Cancelar</Button><Button variant="danger" loading={busy} onClick={submit}>Enviar denúncia</Button></> : <Button variant="secondary" onClick={() => setOpen(false)}>Fechar</Button>}>
        {user ? (
          <div className="space-y-4">
            <p className="text-sm text-ink-500">Sua denúncia será analisada pela administração. Descreva o que aconteceu com clareza.</p>
            <Select label="Motivo" value={reason} onChange={(e) => setReason(e.target.value as ReportReason)}>
              {(Object.keys(REPORT_REASON) as ReportReason[]).map((r) => <option key={r} value={r}>{REPORT_REASON[r]}</option>)}
            </Select>
            <Textarea label="Descrição" required value={description} onChange={(e) => setDescription(e.target.value)} error={errors.description} placeholder="Explique o ocorrido" />
          </div>
        ) : (
          <p className="text-sm">Para denunciar, <Link to="/entrar" className="font-semibold text-brand-600 underline">entre na sua conta</Link>.</p>
        )}
      </Modal>
    </>
  );
}
