import { useState } from 'react';
import { CreditCard } from 'lucide-react';
import { useToast } from '../contexts/ToastContext';
import { cardService } from '../services/client';
import { AppError, errorMessage } from '../services/errors';
import { Modal } from './ui/Misc';
import { Button } from './ui/Button';
import { Input } from './ui/Form';

/** Cadastro de cartão usado apenas para taxas e plano. O número completo e o CVV não são guardados. */
export function CardModal({ open, userId, onClose, onSaved }: { open: boolean; userId: string; onClose: () => void; onSaved?: () => void }) {
  const toast = useToast();
  const [f, setF] = useState({ holder: '', number: '', exp: '', cvv: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = (k: keyof typeof f, v: string) => setF((s) => ({ ...s, [k]: v }));
  const fmtNumber = (v: string) => v.replace(/\D/g, '').slice(0, 19).replace(/(.{4})/g, '$1 ').trim();
  const fmtExp = (v: string) => { const d = v.replace(/\D/g, '').slice(0, 4); return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d; };
  const save = async () => {
    const [mm, yy] = f.exp.split('/');
    try {
      await cardService.save(userId, { holder: f.holder, number: f.number, expMonth: Number(mm), expYear: Number(yy), cvv: f.cvv });
      toast.success('Cartão cadastrado para pagamento de taxas.');
      setF({ holder: '', number: '', exp: '', cvv: '' }); setErrors({});
      onSaved?.(); onClose();
    } catch (e) {
      const fields = e instanceof AppError && e.fields ? e.fields : {};
      setErrors({ ...fields, exp: fields.expMonth ?? '' });
      toast.error(errorMessage(e));
    }
  };
  return (
    <Modal open={open} onClose={onClose} title="Cadastrar cartão"
      footer={<><Button variant="secondary" onClick={onClose}>Cancelar</Button><Button icon={<CreditCard className="h-4 w-4" />} onClick={save}>Salvar cartão</Button></>}>
      <div className="space-y-3">
        <p className="rounded-lg bg-signal-50 px-3 py-2 text-xs text-ink-700">O cartão é usado <strong>somente</strong> para pagar as taxas de contratação e o plano mensal. Neste protótipo apenas a bandeira e os 4 últimos dígitos são guardados; <strong>não use um cartão real</strong>.</p>
        <Input label="Nome impresso no cartão" required value={f.holder} onChange={(e) => set('holder', e.target.value)} error={errors.holder} autoComplete="off" />
        <Input label="Número do cartão" required inputMode="numeric" value={f.number} onChange={(e) => set('number', fmtNumber(e.target.value))} error={errors.number} placeholder="4111 1111 1111 1111" autoComplete="off" />
        <div className="grid grid-cols-2 gap-3">
          <Input label="Validade (MM/AA)" required value={f.exp} onChange={(e) => set('exp', fmtExp(e.target.value))} error={errors.exp} placeholder="12/30" autoComplete="off" />
          <Input label="CVV" required inputMode="numeric" maxLength={4} value={f.cvv} onChange={(e) => set('cvv', e.target.value.replace(/\D/g, ''))} error={errors.cvv} autoComplete="off" />
        </div>
      </div>
    </Modal>
  );
}
