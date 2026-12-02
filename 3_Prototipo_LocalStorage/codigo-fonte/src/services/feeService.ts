import { db } from './db';
import { assert } from './errors';
import { hints } from './storage';
import { API_MODE } from './mode';
import { notificationService } from './notificationService';
import { cardService } from './cardService';
import { planService } from './planService';
import { nowIso } from '../utils/id';
import { formatMoney } from '../utils/format';
import { CONTRACTOR_FEE_RATE, FREELANCER_FEE_RATE, FREELANCER_FREE_CONTRACTS, PLATFORM_FEE_RATE } from '../data/constants';
import type { Contract, FeeMethod, FeePart } from '../types';

const r2 = (n: number) => Math.round(n * 100) / 100;

export interface FeeQuote {
  contractor: FeePart;
  freelancer: FeePart;
  /** Total que o contratante desembolsa: valor acordado + taxa do contratante. */
  contractorTotal: number;
  /** Valor líquido do freelancer: valor acordado − taxa do freelancer. */
  freelancerNet: number;
  platformTotal: number;
}
export type FeeRole = 'contractor' | 'freelancer';

/**
 * Taxa de serviço: 5% do contratante (somada ao valor) + 5% do freelancer (descontada do valor).
 * Isenções: 3 primeiros contratos do freelancer e contratante com plano ativo.
 * O valor do serviço é pago diretamente entre as partes; a plataforma cobra apenas as taxas, na confirmação do contrato.
 */
export const feeService = {
  rate: PLATFORM_FEE_RATE,
  contractorRate: CONTRACTOR_FEE_RATE,
  freelancerRate: FREELANCER_FEE_RATE,

  /** Quantos contratos o freelancer já tem (não cancelados), contando para a isenção dos primeiros. */
  freelancerContractCount(freelancerId: string, excludeId?: string): number {
    // Versão com API: o navegador só tem os contratos do próprio usuário; o servidor informa o total de cada freelancer.
    const hinted = hints.freelancerContracts[freelancerId];
    if (hinted !== undefined && API_MODE) {
      const ex = excludeId ? db.contracts.get(excludeId) : undefined;
      return Math.max(0, hinted - (ex && ex.freelancerId === freelancerId && ex.status !== 'cancelado' ? 1 : 0));
    }
    return db.contracts.filter((c) => c.freelancerId === freelancerId && c.status !== 'cancelado' && c.id !== excludeId).length;
  },
  freelancerFreeLeft(freelancerId: string): number {
    return Math.max(0, FREELANCER_FREE_CONTRACTS - this.freelancerContractCount(freelancerId));
  },

  quote(value: number, opts: { contractorPlan: boolean; freelancerFree: boolean }): FeeQuote {
    const cAmt = opts.contractorPlan ? 0 : r2(value * CONTRACTOR_FEE_RATE);
    const fAmt = opts.freelancerFree ? 0 : r2(value * FREELANCER_FEE_RATE);
    const contractor: FeePart = opts.contractorPlan
      ? { rate: 0, amount: 0, status: 'isenta', exemption: 'plano' }
      : { rate: CONTRACTOR_FEE_RATE, amount: cAmt, status: 'pendente' };
    const freelancer: FeePart = opts.freelancerFree
      ? { rate: 0, amount: 0, status: 'isenta', exemption: 'primeiros_contratos' }
      : { rate: FREELANCER_FEE_RATE, amount: fAmt, status: 'pendente' };
    return { contractor, freelancer, contractorTotal: r2(value + cAmt), freelancerNet: r2(value - fAmt), platformTotal: r2(cAmt + fAmt) };
  },
  quoteFor(contractorId: string, freelancerId: string, value: number, excludeContractId?: string): FeeQuote {
    return this.quote(value, {
      contractorPlan: planService.isActive(contractorId),
      freelancerFree: this.freelancerContractCount(freelancerId, excludeContractId) < FREELANCER_FREE_CONTRACTS,
    });
  },

  /** Taxas do contrato (usa o registro congelado; contratos anteriores ao modelo 5% + 5% usam o campo legado). */
  ofContract(c: Contract): { contractor: FeePart; freelancer: FeePart; fee: number; net: number; contractorTotal: number; rate: number } {
    if (c.contractorFee && c.freelancerFee) {
      const live = (p: FeePart) => (p.status === 'reembolsada' ? 0 : p.amount);
      const fee = r2(live(c.contractorFee) + live(c.freelancerFee));
      return {
        contractor: c.contractorFee, freelancer: c.freelancerFee, fee,
        net: r2(c.value - c.freelancerFee.amount), contractorTotal: r2(c.value + c.contractorFee.amount), rate: PLATFORM_FEE_RATE,
      };
    }
    const rate = c.platformFeeRate ?? PLATFORM_FEE_RATE;
    const fee = c.platformFee ?? r2(c.value * rate);
    const net = c.freelancerNet ?? r2(c.value - fee);
    return {
      contractor: { rate: 0, amount: 0, status: 'isenta' }, freelancer: { rate, amount: fee, status: 'paga' },
      fee, net, contractorTotal: c.value, rate,
    };
  },
  isSettled(c: Contract): boolean {
    const f = this.ofContract(c);
    return [f.contractor, f.freelancer].every((p) => p.status === 'paga' || p.status === 'isenta');
  },

  /** Receita reconhecida só em contratos concluídos; prevista nos em curso; cancelados não geram receita. */
  recognized(c: Contract): number { return c.status === 'concluido' ? this.ofContract(c).fee : 0; },
  forecast(c: Contract): number { return c.status === 'aguardando_taxas' || c.status === 'agendado' || c.status === 'em_andamento' ? this.ofContract(c).fee : 0; },
  sum(list: readonly Contract[], kind: 'recognized' | 'forecast'): number {
    return r2(list.reduce((a, c) => a + this[kind](c), 0));
  },

  // ---------- pagamento das taxas (aceite dos termos + cartão ou Pix) ----------
  _part(c: Contract, actorId: string): { role: FeeRole; part: FeePart } {
    assert(c.status === 'aguardando_taxas', 'As taxas deste contrato não estão pendentes.');
    if (actorId === c.contractorId) return { role: 'contractor', part: c.contractorFee! };
    assert(actorId === c.freelancerId, 'Você não participa deste contrato.');
    return { role: 'freelancer', part: c.freelancerFee! };
  },
  _save(c: Contract, role: FeeRole, part: FeePart): Contract {
    const next = db.contracts.update(c.id, role === 'contractor' ? { contractorFee: part } : { freelancerFee: part });
    return this._settle(next);
  },
  /** Quando as duas taxas estão quitadas ou isentas, o contrato é confirmado (agendado). */
  _settle(c: Contract): Contract {
    if (c.status !== 'aguardando_taxas' || !this.isSettled(c)) return c;
    const next = db.contracts.update(c.id, { status: 'agendado', history: [...c.history, { status: 'agendado', at: nowIso(), by: null, note: 'Taxas quitadas: contrato confirmado.' }] });
    [c.contractorId, c.freelancerId].forEach((u) =>
      notificationService.notify(u, 'contrato_atualizado', 'Contrato confirmado', `As taxas de "${c.jobTitle}" foram quitadas e o contrato está confirmado.`, `/contratos/${c.id}`),
    );
    return next;
  },
  /** Cartão: cobrança imediata (simulada) no cartão cadastrado. */
  payByCard(actorId: string, contractId: string, acceptTerms: boolean): Contract {
    const c = db.contracts.get(contractId);
    assert(c, 'Contrato não encontrado.');
    const { role, part } = this._part(c, actorId);
    assert(part.status === 'pendente' || part.status === 'em_analise', 'Esta taxa não está pendente.');
    assert(acceptTerms, 'Aceite os termos da taxa de serviço para continuar.');
    const card = cardService.get(actorId);
    assert(card, 'Cadastre um cartão para pagar a taxa.');
    const now = nowIso();
    return this._save(c, role, { ...part, status: 'paga', method: 'cartao' as FeeMethod, cardLast4: card.last4, acceptedTermsAt: now, paidAt: now });
  },
  /** Pix: gera a cobrança e aguarda a confirmação (no protótipo, o botão “Já paguei” simula o retorno do banco). */
  startPix(actorId: string, contractId: string, acceptTerms: boolean): Contract {
    const c = db.contracts.get(contractId);
    assert(c, 'Contrato não encontrado.');
    const { role, part } = this._part(c, actorId);
    assert(part.status === 'pendente', 'Esta taxa não está pendente.');
    assert(acceptTerms, 'Aceite os termos da taxa de serviço para continuar.');
    return this._save(c, role, { ...part, status: 'em_analise', method: 'pix', acceptedTermsAt: nowIso(), informedAt: nowIso() });
  },
  confirmPix(actorId: string, contractId: string): Contract {
    const c = db.contracts.get(contractId);
    assert(c, 'Contrato não encontrado.');
    const { role, part } = this._part(c, actorId);
    assert(part.status === 'em_analise' && part.method === 'pix', 'Não há Pix aguardando confirmação.');
    return this._save(c, role, { ...part, status: 'paga', paidAt: nowIso() });
  },
  /** Política de reembolso: taxas pagas são devolvidas se o contrato for cancelado antes do início do serviço ou pela moderação. */
  refundOnCancel(before: Contract, actorId: string | null): Contract {
    if (!before.contractorFee || !before.freelancerFee) return before;
    const eligible = before.status !== 'em_andamento' || actorId === null;
    const now = nowIso();
    const re = (p: FeePart): FeePart => (eligible && p.status === 'paga' && p.amount > 0 ? { ...p, status: 'reembolsada', refundedAt: now, note: actorId === null ? 'Reembolso integral: cancelamento pela moderação.' : 'Reembolso integral: cancelado antes do início do serviço.' } : p);
    const next = db.contracts.update(before.id, { contractorFee: re(before.contractorFee), freelancerFee: re(before.freelancerFee) });
    [['contractor', before.contractorFee, before.contractorId], ['freelancer', before.freelancerFee, before.freelancerId]].forEach(([, p, uid]) => {
      const part = p as FeePart;
      if (eligible && part.status === 'paga' && part.amount > 0) notificationService.notify(uid as string, 'taxa', 'Taxa reembolsada', `${formatMoney(part.amount)} serão devolvidos ao mesmo meio de pagamento (reembolso integral).`, `/contratos/${before.id}`);
    });
    return next;
  },
};
