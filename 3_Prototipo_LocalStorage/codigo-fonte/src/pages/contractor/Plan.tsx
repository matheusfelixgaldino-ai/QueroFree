import { useState } from 'react';
import { CreditCard, Crown, Globe2, Lock, Megaphone, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { useLive } from '../../hooks/useLive';
import { planService } from '../../services/client';
import { cardService } from '../../services/client';
import { errorMessage } from '../../services/errors';
import { FREE_MAX_ACTIVE_JOBS, PLAN_MAX_ACTIVE_JOBS, PLAN_PRICE, PLAN_PRICE_FIRST, PLAN_REFUND_DAYS } from '../../data/constants';
import { formatMoney } from '../../utils/format';
import { formatDate } from '../../utils/date';
import { Badge, ConfirmDialog, PageHeader } from '../../components/ui/Misc';
import { Button } from '../../components/ui/Button';
import { CardModal } from '../../components/CardForm';

export default function Plan() {
  const { user } = useAuth();
  const toast = useToast();
  const [cardOpen, setCardOpen] = useState(false);
  const [dialog, setDialog] = useState<null | 'subscribe' | 'cancel' | 'card'>(null);
  const uid = user?.id ?? '';
  const state = useLive(() => ({ plan: planService.get(uid), active: planService.isActive(uid), elig: planService.eligibility(uid), price: planService.nextPrice(uid), card: cardService.get(uid), limits: planService.limits(uid) }), [uid]);
  if (!user || !state) return null;
  const { plan, active, elig, price, card, limits } = state;
  const act = async (fn: () => Promise<string | void>) => { try { const m = await fn(); toast.success(m || 'Feito.'); } catch (e) { toast.error(errorMessage(e)); } setDialog(null); };
  const pct = Math.min(100, Math.round((elig.done / elig.required) * 100));
  return (
    <>
      <PageHeader title="Plano mensal" subtitle="Sem taxa de 5% nos contratos, vagas em qualquer região e mais vagas ativas." />
      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <div className="space-y-6">
          <div className="card space-y-3 p-5">
            <div className="flex items-center justify-between gap-2"><h2 className="flex items-center gap-2 text-lg font-semibold"><Crown className="h-5 w-5 text-signal-500" />Seu plano</h2>
              <Badge tone={active ? 'ok' : 'muted'}>{active ? (plan?.status === 'cancelado' ? 'Ativo até o fim do período' : 'Ativo') : 'Gratuito'}</Badge></div>
            {active && plan ? (
              <p className="text-sm text-ink-700">Vigente até <strong>{formatDate(plan.expiresAt)}</strong>. {plan.status === 'cancelado' ? 'A renovação foi cancelada.' : `Renovação automática de ${formatMoney(PLAN_PRICE)} no cartão final ${plan.cardLast4}; você será avisado a cada renovação.`}</p>
            ) : (
              <>
                <p className="text-sm text-ink-700">O plano é liberado após <strong>{elig.required} contratos efetivados</strong> (taxas quitadas e não cancelados).</p>
                <div><div className="h-2 overflow-hidden rounded-full bg-ink-100"><div className="h-full bg-brand-600" style={{ width: `${pct}%` }} /></div>
                  <p className="mt-1 text-xs text-ink-500">{elig.done} de {elig.required} contratos efetivados</p></div>
                <p className="font-display text-2xl font-extrabold">{formatMoney(price)}<span className="text-sm font-normal text-ink-500"> {price === PLAN_PRICE_FIRST ? `no 1º mês (cortesia de ${formatMoney(PLAN_PRICE - PLAN_PRICE_FIRST)}); depois ${formatMoney(PLAN_PRICE)}/mês` : '/mês'}</span></p>
              </>
            )}
            <div className="flex flex-wrap gap-2">
              {!active && <Button disabled={!elig.eligible} icon={elig.eligible ? <Crown className="h-4 w-4" /> : <Lock className="h-4 w-4" />} onClick={() => (card ? setDialog('subscribe') : setCardOpen(true))}>{elig.eligible ? `Assinar por ${formatMoney(price)}` : 'Bloqueado'}</Button>}
              {active && plan?.status === 'ativo' && <Button variant="dangerSoft" onClick={() => setDialog('cancel')}>Cancelar plano</Button>}
            </div>
          </div>

          <div className="card space-y-3 p-5">
            <h2 className="text-lg font-semibold">Benefícios</h2>
            <ul className="space-y-2 text-sm text-ink-700">
              <li className="flex gap-2"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-ok-500" />Isenção da taxa de 5% do contratante em todos os contratos.</li>
              <li className="flex gap-2"><Globe2 className="mt-0.5 h-4 w-4 shrink-0 text-ok-500" />Publicar vagas em qualquer cidade ou estado (gratuito: apenas {'a região do seu cadastro'}).</li>
              <li className="flex gap-2"><Megaphone className="mt-0.5 h-4 w-4 shrink-0 text-ok-500" />Até {PLAN_MAX_ACTIVE_JOBS} vagas ativas (gratuito: {FREE_MAX_ACTIVE_JOBS}).</li>
            </ul>
            <p className="text-xs text-ink-500">Hoje você pode publicar {limits.anyRegion ? 'em qualquer região' : 'na região do seu cadastro'}, com até {limits.maxActiveJobs} vagas ativas.</p>
          </div>

          <div className="card space-y-2 p-5 text-sm text-ink-700">
            <h2 className="text-lg font-semibold">Regras e reembolso</h2>
            <ul className="list-disc space-y-1 pl-5">
              <li>Preço fixo: {formatMoney(PLAN_PRICE_FIRST)} no primeiro mês e {formatMoney(PLAN_PRICE)} nos seguintes, com renovação automática no cartão cadastrado.</li>
              <li>Cancelando em até {PLAN_REFUND_DAYS} dias da primeira cobrança, o valor é devolvido integralmente e o plano termina na hora.</li>
              <li>Depois disso não há reembolso proporcional: o acesso continua até o fim do período pago.</li>
            </ul>
          </div>
        </div>

        <aside className="card h-fit space-y-3 p-4">
          <h2 className="flex items-center gap-2 text-base font-semibold"><CreditCard className="h-4 w-4" />Cartão</h2>
          {card ? <p className="text-sm">{card.brand} final <strong>{card.last4}</strong><span className="block text-xs text-ink-500">{card.holder} · {String(card.expMonth).padStart(2, '0')}/{card.expYear}</span></p> : <p className="text-sm text-ink-500">Nenhum cartão cadastrado. Usado somente para taxas e plano. O Pix também está disponível para as taxas dos contratos.</p>}
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" onClick={() => setCardOpen(true)}>{card ? 'Trocar cartão' : 'Cadastrar cartão'}</Button>
            {card && <Button size="sm" variant="ghost" onClick={() => setDialog('card')}>Remover</Button>}
          </div>
        </aside>
      </div>
      <CardModal open={cardOpen} userId={user.id} onClose={() => setCardOpen(false)} />
      <ConfirmDialog open={dialog === 'subscribe'} title="Assinar o plano?" confirmLabel="Assinar" onCancel={() => setDialog(null)}
        message={`Serão cobrados ${formatMoney(price)} no cartão final ${card?.last4}. O plano renova sozinho a cada 30 dias por ${formatMoney(PLAN_PRICE)}, com aviso. Você pode cancelar quando quiser (reembolso integral em até ${PLAN_REFUND_DAYS} dias).`}
        onConfirm={() => act(async () => { await planService.subscribe(user.id); return 'Plano ativado.'; })} />
      <ConfirmDialog open={dialog === 'cancel'} tone="danger" title="Cancelar o plano?" confirmLabel="Cancelar plano" onCancel={() => setDialog(null)}
        message={`Cancelando em até ${PLAN_REFUND_DAYS} dias da primeira cobrança, o valor é devolvido e o plano termina agora. Depois disso, não há reembolso proporcional e o acesso segue até o fim do período.`}
        onConfirm={() => act(async () => ((await planService.cancel(user.id)).refunded ? 'Plano cancelado e reembolsado.' : 'Renovação cancelada.'))} />
      <ConfirmDialog open={dialog === 'card'} tone="danger" title="Remover cartão?" confirmLabel="Remover" onCancel={() => setDialog(null)}
        message="O cartão será apagado do seu cadastro. Não é possível remover enquanto o plano estiver ativo."
        onConfirm={() => act(async () => { await cardService.remove(user.id); return 'Cartão removido.'; })} />
    </>
  );
}
