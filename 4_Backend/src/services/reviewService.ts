import { db } from './db';
import { AppError, assert } from './errors';
import { notificationService } from './notificationService';
import { userService } from './userService';
import { CRITERIA_CONTRACTOR, CRITERIA_FREELANCER } from '../data/constants';
import type { Contract, CriterionKey, Ratings, Review } from '../types';

export interface Reputation {
  average: number; // 0 quando sem avaliações
  count: number;
  byCriterion: Partial<Record<CriterionKey, number>>;
}

export const reviewService = {
  /** Critérios: o pagamento só é avaliado quando o avaliado é o contratante (RN39). */
  criteriaFor(revieweeIsContractor: boolean): CriterionKey[] {
    return revieweeIsContractor ? CRITERIA_CONTRACTOR : CRITERIA_FREELANCER;
  },
  get(id: string | undefined): Review | undefined {
    return db.reviews.get(id);
  },
  listReceived(userId: string, includeRemoved = false): Review[] {
    return db.reviews.filter((r) => r.revieweeId === userId && (includeRemoved || r.status === 'visible')).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },
  listGiven(userId: string): Review[] {
    return db.reviews.filter((r) => r.reviewerId === userId).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },
  byContract(contractId: string): Review[] {
    return db.reviews.filter((r) => r.contractId === contractId);
  },
  given(contractId: string, reviewerId: string): Review | undefined {
    return db.reviews.find((r) => r.contractId === contractId && r.reviewerId === reviewerId);
  },
  canReview(contract: Contract | undefined, userId: string): boolean {
    if (!contract || contract.status !== 'concluido') return false;
    if (contract.contractorId !== userId && contract.freelancerId !== userId) return false;
    return !this.given(contract.id, userId);
  },
  /** Reputação = média simples de todas as notas por critério das avaliações visíveis recebidas (RN41). */
  reputation(userId: string): Reputation {
    const rs = this.listReceived(userId);
    const values: number[] = [];
    const sums: Partial<Record<CriterionKey, { s: number; n: number }>> = {};
    rs.forEach((r) =>
      (Object.entries(r.ratings) as [CriterionKey, number][]).forEach(([k, v]) => {
        values.push(v);
        const cur = sums[k] ?? { s: 0, n: 0 };
        cur.s += v; cur.n++;
        sums[k] = cur;
      }),
    );
    const byCriterion: Reputation['byCriterion'] = {};
    (Object.keys(sums) as CriterionKey[]).forEach((k) => (byCriterion[k] = sums[k]!.s / sums[k]!.n));
    const average = values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0;
    return { average, count: rs.length, byCriterion };
  },

  create(reviewerId: string, contractId: string, ratings: Ratings, comment: string): Review {
    const c = db.contracts.get(contractId);
    assert(c, 'Contrato não encontrado.');
    assert(c.status === 'concluido', 'Somente contratos concluídos podem ser avaliados.');
    assert(c.contractorId === reviewerId || c.freelancerId === reviewerId, 'Você não participou deste contrato.');
    assert(!this.given(contractId, reviewerId), 'Você já avaliou este contrato.');
    const revieweeId = reviewerId === c.contractorId ? c.freelancerId : c.contractorId;
    const criteria = this.criteriaFor(revieweeId === c.contractorId);
    const clean: Ratings = {};
    for (const k of criteria) {
      const v = ratings[k];
      if (!v || !Number.isInteger(v) || v < 1 || v > 5) throw new AppError('Dê uma nota de 1 a 5 para todos os critérios.');
      clean[k] = v;
    }
    if (comment.trim().length < 5) throw new AppError('Escreva um comentário (mín. 5 caracteres).', { comment: 'Escreva um comentário.' });
    const score = criteria.reduce((s, k) => s + clean[k]!, 0) / criteria.length;
    const r = db.reviews.create({ contractId, reviewerId, revieweeId, ratings: clean, score: Math.round(score * 100) / 100, comment: comment.trim(), status: 'visible' });
    notificationService.notify(revieweeId, 'nova_avaliacao', 'Nova avaliação recebida', `${userService.displayName(reviewerId, reviewerId === c.contractorId ? 'contractor' : 'freelancer')} avaliou você com ${score.toFixed(1)} estrelas.`, `/avaliacoes`);
    return r;
  },
};
