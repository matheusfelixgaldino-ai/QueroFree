import { db } from './db';
import { assert } from './errors';
import { notificationService } from './notificationService';
import { cardService } from './cardService';
import { nowIso } from '../utils/id';
import { formatMoney } from '../utils/format';
import {
  EFFECTIVE_CONTRACT_STATUSES, FREE_MAX_ACTIVE_JOBS, PLAN_DAYS, PLAN_MAX_ACTIVE_JOBS, PLAN_PRICE, PLAN_PRICE_FIRST, PLAN_REFUND_DAYS, PLAN_UNLOCK_CONTRACTS,
} from '../data/constants';
import type { ContractorPlan, ContractorProfile } from '../types';

const DAY = 86_400_000;
const addDays = (iso: string, d: number) => new Date(new Date(iso).getTime() + d * DAY).toISOString();
const profileOf = (userId: string): ContractorProfile | undefined => db.contractorProfiles.find((p) => p.userId === userId);

/** Plano mensal do contratante: liberado após 10 contratos efetivados; R$ 50 no 1º mês e R$ 120 depois; renovação automática no cartão. */
export const planService = {
  get(userId: string): ContractorPlan | undefined {
    return profileOf(userId)?.plan;
  },
  /** Renova automaticamente no cartão cadastrado quando o período vence; sem cartão, o plano termina. */
  sync(userId: string): void {
    const cp = profileOf(userId);
    const plan = cp?.plan;
    if (!cp || !plan || plan.status !== 'ativo' || new Date(plan.expiresAt) > new Date()) return;
    const card = cardService.get(userId);
    if (!card) {
      db.contractorProfiles.update(cp.id, { plan: { ...plan, status: 'cancelado' } });
      notificationService.notify(userId, 'plano', 'Plano encerrado', 'Não foi possível renovar o plano porque não há cartão cadastrado.', '/plano');
      return;
    }
    const at = nowIso();
    db.contractorProfiles.update(cp.id, { plan: { ...plan, expiresAt: addDays(plan.expiresAt, PLAN_DAYS), cardLast4: card.last4, payments: [...plan.payments, { at, amount: PLAN_PRICE }] } });
    notificationService.notify(userId, 'plano', 'Plano renovado', `${formatMoney(PLAN_PRICE)} cobrados no cartão final ${card.last4}.`, '/plano');
  },
  isActive(userId: string): boolean {
    this.sync(userId);
    const plan = this.get(userId);
    return !!plan && new Date(plan.expiresAt) > new Date();
  },
  /** Contratos efetivados do contratante (taxas quitadas, não cancelados). */
  effectiveContracts(userId: string): number {
    return db.contracts.filter((c) => c.contractorId === userId && EFFECTIVE_CONTRACT_STATUSES.includes(c.status)).length;
  },
  eligibility(userId: string): { done: number; required: number; eligible: boolean } {
    const done = this.effectiveContracts(userId);
    return { done, required: PLAN_UNLOCK_CONTRACTS, eligible: done >= PLAN_UNLOCK_CONTRACTS };
  },
  /** Primeiro pagamento do contratante no plano tem a cortesia (R$ 50); depois, R$ 120. */
  nextPrice(userId: string): number {
    const p = this.get(userId);
    return p && p.payments.length > 0 ? PLAN_PRICE : PLAN_PRICE_FIRST;
  },
  subscribe(userId: string): ContractorPlan {
    const cp = profileOf(userId);
    assert(cp, 'Perfil de contratante não encontrado.');
    assert(!this.isActive(userId), 'Você já possui um plano ativo.');
    assert(this.eligibility(userId).eligible, `O plano é liberado após ${PLAN_UNLOCK_CONTRACTS} contratos efetivados.`);
    const card = cardService.get(userId);
    assert(card, 'Cadastre um cartão para assinar o plano (a renovação é automática).');
    const at = nowIso();
    const amount = this.nextPrice(userId);
    const prev = cp.plan?.payments ?? [];
    const plan: ContractorPlan = { status: 'ativo', startedAt: at, expiresAt: addDays(at, PLAN_DAYS), cardLast4: card.last4, payments: [...prev, { at, amount }] };
    db.contractorProfiles.update(cp.id, { plan });
    notificationService.notify(userId, 'plano', 'Plano assinado', `${formatMoney(amount)} cobrados no cartão final ${card.last4}. Você deixa de pagar a taxa de 5% e pode publicar em outras regiões.`, '/plano');
    return plan;
  },
  /** Cancela a renovação. Até 7 dias após a primeira cobrança, o reembolso é integral e o plano termina na hora. */
  cancel(userId: string): { refunded: boolean } {
    const cp = profileOf(userId);
    const plan = cp?.plan;
    assert(cp && plan && plan.status === 'ativo', 'Não há plano ativo para cancelar.');
    const last = plan.payments[plan.payments.length - 1];
    const refundable = !last.refundedAt && plan.payments.length === 1 && Date.now() - new Date(plan.startedAt).getTime() <= PLAN_REFUND_DAYS * DAY;
    if (refundable) {
      const payments = plan.payments.map((p, i) => (i === plan.payments.length - 1 ? { ...p, refundedAt: nowIso() } : p));
      db.contractorProfiles.update(cp.id, { plan: { ...plan, status: 'cancelado', expiresAt: nowIso(), payments } });
      notificationService.notify(userId, 'plano', 'Plano cancelado e reembolsado', `${formatMoney(last.amount)} serão devolvidos ao cartão final ${plan.cardLast4}.`, '/plano');
      return { refunded: true };
    }
    db.contractorProfiles.update(cp.id, { plan: { ...plan, status: 'cancelado' } });
    notificationService.notify(userId, 'plano', 'Renovação cancelada', 'Seu plano segue ativo até o fim do período já pago, sem reembolso proporcional.', '/plano');
    return { refunded: false };
  },
  /** Limites de publicação: gratuito = só a cidade/estado do cadastro e poucas vagas ativas. */
  limits(userId: string): { anyRegion: boolean; maxActiveJobs: number } {
    const on = this.isActive(userId);
    return { anyRegion: on, maxActiveJobs: on ? PLAN_MAX_ACTIVE_JOBS : FREE_MAX_ACTIVE_JOBS };
  },
  revenue(): number {
    return db.contractorProfiles.all().reduce((a, p) => a + (p.plan?.payments ?? []).reduce((s, x) => s + (x.refundedAt ? 0 : x.amount), 0), 0);
  },
};
