import { useState } from 'react';
import { CreditCard, QrCode, Receipt } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useToast } from '../contexts/ToastContext';
import { useLive } from '../hooks/useLive';
import { cardService } from '../services/client';
import { feeService } from '../services/client';
import { errorMessage } from '../services/errors';
import { FEE_STATUS, FREELANCER_FREE_CONTRACTS, PIX_KEY_DEMO } from '../data/constants';
import { formatMoney } from '../utils/format';
import { formatDateTime } from '../utils/date';
import { Badge, InfoRow } from './ui/Misc';
import { Button } from './ui/Button';
import { Checkbox } from './ui/Form';
import { CardModal } from './CardForm';
import type { Contract, FeePart } from '../types';

const exemptionText = (p: FeePart) => (p.exemption === 'plano' ? 'Isenta pelo plano mensal' : p.exemption === 'primeiros_contratos' ? `Isenta: um dos seus ${FREELANCER_FREE_CONTRACTS} primeiros contratos` : '');

/** Taxas de serviço do contrato: 5% do contratante + 5% do freelancer, cobradas na confirmação (cartão ou Pix). */
export function FeePanel({ contract: c, viewerId }: { contract: Contract; viewerId: string }) {
  const toast = useToast();
  const f = feeService.ofContract(c);
  const mineRole = viewerId === c.contractorId ? 'contractor' : 'freelancer';
  const mine = f[mineRole];
  const card = useLive(() => cardService.get(viewerId), [viewerId]);
  const [accept, setAccept] = useState(false);
  const [cardOpen, setCardOpen] = useState(false);
  const legacy = !c.contractorFee;
  const awaiting = c.status === 'aguardando_taxas';
  const act = async (fn: () => Promise<unknown>, ok: string) => { try { await fn(); toast.success(ok); setAccept(false); } catch (e) { toast.error(errorMessage(e)); } };
  const row = (label: string, p: FeePart) => (
    <InfoRow label={label}>
      <span className="font-semibold">{p.exemption ? 'R$ 0,00' : `${formatMoney(p.amount)} (${Math.round(p.rate * 100)}%)`}</span>{' '}
      <Badge tone={FEE_STATUS[p.status].tone}>{FEE_STATUS[p.status].label}</Badge>
      {exemptionText(p) && <span className="mt-0.5 block text-xs font-normal text-ink-500">{exemptionText(p)}</span>}
      {p.paidAt && <span className="mt-0.5 block text-xs font-normal text-ink-500">Paga em {formatDateTime(p.paidAt)} · {p.method === 'cartao' ? `cartão final ${p.cardLast4}` : 'Pix'}</span>}
      {p.refundedAt && <span className="mt-0.5 block text-xs font-normal text-ink-500">Reembolsada em {formatDateTime(p.refundedAt)}. {p.note}</span>}
    </InfoRow>
  );
  return (
    <div className="space-y-3">
      <dl className="card divide-y divide-ink-100 px-5">
        <InfoRow label="Valor acordado"><span className="font-display text-lg font-bold">{formatMoney(c.value)}</span> <span className="text-xs font-normal text-ink-500">pago pelo contratante diretamente ao freelancer</span></InfoRow>
        {legacy ? (
          <InfoRow label="Taxa da plataforma">{Math.round(f.rate * 100)}% · {formatMoney(f.fee)} <span className="font-normal text-ink-500">(contrato anterior ao modelo 5% + 5%, paga pelo freelancer)</span></InfoRow>
        ) : (
          <>
            {row('Taxa do contratante', f.contractor)}
            {row('Taxa do freelancer', f.freelancer)}
          </>
        )}
        <InfoRow label="Contratante desembolsa"><span className="font-semibold">{formatMoney(f.contractorTotal)}</span></InfoRow>
        <InfoRow label="Líquido ao freelancer"><span className="font-semibold">{formatMoney(f.net)}</span></InfoRow>
      </dl>

      {awaiting && (mine.status === 'pendente' || mine.status === 'em_analise') && (
        <div className="card space-y-3 border-2 border-signal-400 bg-signal-50 p-4">
          <h3 className="flex items-center gap-2 text-base font-semibold"><Receipt className="h-4 w-4" />Pague sua taxa para confirmar o contrato</h3>
          <p className="text-sm text-ink-700">Sua taxa é de <strong>{formatMoney(mine.amount)}</strong>. O serviço só pode começar depois que as duas taxas forem quitadas.</p>
          {mine.status === 'em_analise' ? (
            <div className="space-y-2 rounded-lg bg-white p-3 text-sm">
              <p className="flex items-center gap-2 font-semibold"><QrCode className="h-4 w-4" />Pix gerado — chave {PIX_KEY_DEMO}</p>
              <p className="break-all text-xs text-ink-500">00020126…QUEROFREE{c.id.slice(-6).toUpperCase()}{mineRole === 'contractor' ? 'C' : 'F'}…6304 (código Pix de demonstração)</p>
              <Button size="sm" onClick={() => act(() => feeService.confirmPix(viewerId, c.id), 'Pix confirmado.')}>Já paguei (simula a confirmação do banco)</Button>
            </div>
          ) : (
            <>
              <Checkbox checked={accept} onChange={setAccept} label={<>Li e aceito os <Link to="/termos#taxas" target="_blank" className="font-semibold text-brand-700 underline">termos da taxa de serviço e a política de reembolso</Link>.</>} />
              <div className="flex flex-wrap gap-2">
                {card ? (
                  <Button size="sm" icon={<CreditCard className="h-4 w-4" />} onClick={() => act(() => feeService.payByCard(viewerId, c.id, accept), 'Taxa paga no cartão.')}>Pagar no cartão {card.brand} final {card.last4}</Button>
                ) : (
                  <Button size="sm" variant="secondary" icon={<CreditCard className="h-4 w-4" />} onClick={() => setCardOpen(true)}>Cadastrar cartão</Button>
                )}
                <Button size="sm" variant="secondary" icon={<QrCode className="h-4 w-4" />} onClick={() => act(() => feeService.startPix(viewerId, c.id, accept), 'Cobrança Pix gerada.')}>Pagar com Pix</Button>
                {card && <Button size="sm" variant="ghost" onClick={() => setCardOpen(true)}>Trocar cartão</Button>}
              </div>
            </>
          )}
        </div>
      )}
      {awaiting && mine.status !== 'pendente' && mine.status !== 'em_analise' && <p className="rounded-xl bg-ink-100 px-4 py-3 text-sm text-ink-700">Sua parte está resolvida. Aguardando a taxa da outra parte para confirmar o contrato.</p>}
      <CardModal open={cardOpen} userId={viewerId} onClose={() => setCardOpen(false)} />
    </div>
  );
}
