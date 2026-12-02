import { db } from './db';
import { AppError, assert } from './errors';
import type { PaymentCard } from '../types';

/**
 * Cartão cadastrado exclusivamente para pagar taxas de contratação e o plano mensal.
 * Protótipo: o número completo e o CVV são validados e descartados. Só ficam bandeira e final.
 * Em produção essa responsabilidade é de um provedor de pagamentos (tokenização).
 */
export interface CardInput { holder: string; number: string; expMonth: number; expYear: number; cvv: string }

const digits = (s: string) => s.replace(/\D/g, '');

export function luhn(num: string): boolean {
  let sum = 0;
  let alt = false;
  for (let i = num.length - 1; i >= 0; i--) {
    let n = Number(num[i]);
    if (alt) { n *= 2; if (n > 9) n -= 9; }
    sum += n;
    alt = !alt;
  }
  return sum % 10 === 0;
}

export function cardBrand(num: string): string {
  const n = digits(num);
  if (/^4/.test(n)) return 'Visa';
  if (/^(5[1-5]|2[2-7])/.test(n)) return 'Mastercard';
  if (/^3[47]/.test(n)) return 'Amex';
  if (/^(636368|438935|504175|451416|636297|5067|4576|4011)/.test(n)) return 'Elo';
  return 'Cartão';
}

export const cardService = {
  get(userId: string): PaymentCard | undefined {
    return db.cards.find((c) => c.userId === userId);
  },
  save(userId: string, input: CardInput): PaymentCard {
    const e: Record<string, string> = {};
    const n = digits(input.number);
    const now = new Date();
    if (input.holder.trim().length < 3) e.holder = 'Informe o nome impresso no cartão.';
    if (n.length < 13 || n.length > 19 || !luhn(n)) e.number = 'Número de cartão inválido.';
    if (!(input.expMonth >= 1 && input.expMonth <= 12)) e.expMonth = 'Mês inválido.';
    const year = input.expYear < 100 ? 2000 + input.expYear : input.expYear;
    if (!e.expMonth && (year < now.getFullYear() || (year === now.getFullYear() && input.expMonth < now.getMonth() + 1))) e.expMonth = 'Cartão vencido.';
    if (!/^\d{3,4}$/.test(input.cvv)) e.cvv = 'CVV inválido.';
    if (Object.keys(e).length) throw new AppError('Revise os dados do cartão.', e);
    const data = { userId, brand: cardBrand(n), last4: n.slice(-4), holder: input.holder.trim().toUpperCase(), expMonth: input.expMonth, expYear: year };
    const cur = this.get(userId);
    return cur ? db.cards.update(cur.id, data) : db.cards.create(data);
  },
  remove(userId: string): void {
    const cp = db.contractorProfiles.find((p) => p.userId === userId);
    assert(!(cp?.plan && cp.plan.status === 'ativo' && new Date(cp.plan.expiresAt) > new Date()), 'Cancele a renovação do plano antes de remover o cartão.');
    db.cards.removeWhere((c) => c.userId === userId);
  },
};
