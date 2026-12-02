import { db } from './db';
import { assert, AppError } from './errors';
import { notificationService } from './notificationService';
import { userService } from './userService';
import { feeService } from './feeService';
import { today } from '../utils/date';
import { formatMoney } from '../utils/format';
import { nowIso } from '../utils/id';
import { ACTIVE_CONTRACT_STATUSES } from '../data/constants';
import type { Contract, ContractStatus, Negotiation, Proposal } from '../types';

function pushHistory(c: Contract, status: ContractStatus, by: string | null, note?: string) {
  return [...c.history, { status, at: nowIso(), by, note }];
}

export const contractService = {
  get(id: string | undefined): Contract | undefined {
    return db.contracts.get(id);
  },
  listForUser(userId: string): Contract[] {
    return db.contracts.filter((c) => c.contractorId === userId || c.freelancerId === userId).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },
  isParticipant(c: Contract, userId: string): boolean {
    return c.contractorId === userId || c.freelancerId === userId;
  },

  /**
   * Cria o contrato a partir da proposta aceita pelas duas partes.
   * Efeitos (RN29/RN30): encerra demais negociações da vaga, atualiza candidaturas e marca a vaga como preenchida.
   */
  createFromNegotiation(neg: Negotiation, proposal: Proposal): Contract {
    const job = db.jobs.get(neg.jobId);
    assert(job, 'Vaga não encontrada.');
    assert(job.status !== 'preenchida', 'Esta vaga já possui uma contratação confirmada.');
    assert(!db.contracts.some((c) => c.jobId === job.id && c.status !== 'cancelado'), 'Esta vaga já possui uma contratação confirmada.');
    const quote = feeService.quoteFor(neg.contractorId, neg.freelancerId, proposal.value);
    const settled = [quote.contractor, quote.freelancer].every((x) => x.status === 'isenta');
    const contract = db.contracts.create({
      jobId: job.id,
      negotiationId: neg.id,
      proposalId: proposal.id,
      contractorId: neg.contractorId,
      freelancerId: neg.freelancerId,
      jobTitle: job.title,
      category: job.category,
      value: proposal.value,
      valueUnit: job.valueUnit,
      contractorFee: quote.contractor,
      freelancerFee: quote.freelancer,
      date: job.date,
      startTime: job.startTime,
      endTime: job.endTime,
      location: [job.address, `${job.city}/${job.state}`].filter(Boolean).join(' — '),
      paymentMethod: job.paymentMethod,
      conditions: proposal.conditions,
      status: settled ? 'agendado' : 'aguardando_taxas',
      history: [{ status: settled ? 'agendado' : 'aguardando_taxas', at: nowIso(), by: null, note: settled ? 'Contrato gerado após aceite das duas partes (taxas isentas).' : 'Contrato gerado após aceite das duas partes. Falta a quitação das taxas de serviço.' }],
    });
    db.jobs.update(job.id, { status: 'preenchida' });

    // Demais negociações da vaga são encerradas.
    db.negotiations
      .filter((n) => n.jobId === job.id && n.id !== neg.id && (n.status === 'aguardando_resposta' || n.status === 'em_negociacao'))
      .forEach((n) => {
        db.negotiations.update(n.id, { status: 'encerrada', closedReason: 'Vaga preenchida por outro profissional' });
        db.proposals.filter((p) => p.negotiationId === n.id && p.status === 'pendente').forEach((p) => db.proposals.update(p.id, { status: 'encerrada' }));
        db.messages.create({ negotiationId: n.id, authorId: null, kind: 'system', text: 'Negociação encerrada: a vaga foi preenchida por outro profissional.' });
        notificationService.notify(n.freelancerId, 'negociacao_encerrada', 'Negociação encerrada', `A vaga "${job.title}" foi preenchida por outro profissional.`, `/negociacoes/${n.id}`);
      });
    // Demais candidaturas ativas são atualizadas.
    db.applications
      .filter((a) => a.jobId === job.id && a.id !== neg.applicationId && (a.status === 'enviada' || a.status === 'aceita'))
      .forEach((a) => {
        db.applications.update(a.id, { status: 'rejeitada' });
        notificationService.notify(a.freelancerId, 'candidatura_rejeitada', 'Vaga preenchida', `A vaga "${job.title}" foi preenchida por outro profissional.`, '/candidaturas');
      });

    const cName = userService.displayName(neg.contractorId, 'contractor');
    const fName = userService.displayName(neg.freelancerId, 'freelancer');
    notificationService.notify(neg.contractorId, 'contrato_criado', 'Contrato criado', `Contrato com ${fName} para "${job.title}" foi gerado.`, `/contratos/${contract.id}`);
    notificationService.notify(neg.freelancerId, 'contrato_criado', 'Contrato criado', `Contrato com ${cName} para "${job.title}" foi gerado.`, `/contratos/${contract.id}`);
    // Termos da taxa explicados às duas partes (cada uma vê a sua taxa).
    const why = (p: typeof quote.contractor) => (p.exemption === 'plano' ? 'isenta pelo seu plano' : p.exemption === 'primeiros_contratos' ? 'isenta (um dos seus 3 primeiros contratos)' : `${formatMoney(p.amount)} (${Math.round(p.rate * 100)}%)`);
    notificationService.notify(neg.contractorId, 'taxa', 'Taxa de serviço do contrato', `Sua taxa: ${why(quote.contractor)}. Você paga ${formatMoney(quote.contractorTotal)} no total (valor combinado pago direto ao freelancer + taxa). O contrato só é confirmado com as taxas quitadas.`, `/contratos/${contract.id}`);
    notificationService.notify(neg.freelancerId, 'taxa', 'Taxa de serviço do contrato', `Sua taxa: ${why(quote.freelancer)}. Você recebe ${formatMoney(quote.freelancerNet)} líquidos do valor combinado. O contrato só é confirmado com as taxas quitadas.`, `/contratos/${contract.id}`);
    return contract;
  },

  /** Atualização manual do andamento: agendado → em andamento. */
  start(actorId: string, contractId: string): Contract {
    const c = db.contracts.get(contractId);
    assert(c && this.isParticipant(c, actorId), 'Você não participa deste contrato.');
    assert(c.status !== 'aguardando_taxas', 'Quite as taxas de serviço para confirmar o contrato antes de iniciar.');
    assert(c.status === 'agendado', 'Somente contratos agendados podem ser iniciados.');
    const next = db.contracts.update(c.id, { status: 'em_andamento', history: pushHistory(c, 'em_andamento', actorId) });
    const other = actorId === c.contractorId ? c.freelancerId : c.contractorId;
    notificationService.notify(other, 'contrato_atualizado', 'Serviço em andamento', `O serviço "${c.jobTitle}" foi marcado como em andamento.`, `/contratos/${c.id}`);
    return next;
  },

  /** Conclusão exige confirmação das duas partes (RN35). */
  confirmCompletion(actorId: string, contractId: string): Contract {
    const c = db.contracts.get(contractId);
    assert(c && this.isParticipant(c, actorId), 'Você não participa deste contrato.');
    assert(c.status === 'em_andamento', c.status === 'agendado' ? 'Marque o serviço como "em andamento" antes de confirmar a conclusão.' : 'Este contrato não aceita confirmação de conclusão.');
    const isContractor = actorId === c.contractorId;
    if (isContractor) assert(!c.contractorConfirmedAt, 'Você já confirmou a conclusão.');
    else assert(!c.freelancerConfirmedAt, 'Você já confirmou a conclusão.');
    const now = nowIso();
    const patch: Partial<Contract> = isContractor ? { contractorConfirmedAt: now } : { freelancerConfirmedAt: now };
    const bothConfirmed = !!(isContractor ? c.freelancerConfirmedAt : c.contractorConfirmedAt);
    const other = isContractor ? c.freelancerId : c.contractorId;
    if (bothConfirmed) {
      patch.status = 'concluido';
      patch.history = pushHistory(c, 'concluido', actorId, 'Conclusão confirmada pelas duas partes.');
      const next = db.contracts.update(c.id, patch);
      db.jobs.update(c.jobId, { status: 'encerrada' });
      [c.contractorId, c.freelancerId].forEach((u) =>
        notificationService.notify(u, 'servico_concluido', 'Serviço concluído', `"${c.jobTitle}" foi concluído. Avalie a outra parte!`, `/contratos/${c.id}`),
      );
      return next;
    }
    const next = db.contracts.update(c.id, patch);
    notificationService.notify(other, 'conclusao_solicitada', 'Confirmação de conclusão solicitada', `${userService.displayName(actorId)} confirmou a conclusão de "${c.jobTitle}". Falta a sua confirmação.`, `/contratos/${c.id}`);
    return next;
  },

  /** Cancelamento registrado e refletido na vaga, negociação e candidatura. */
  /** Cancela contrato ativo (usado pelo cancelamento das partes e pela moderação). Nunca altera contratos concluídos. */
  forceCancel(contractId: string, actorId: string | null, reason: string): Contract {
    const c = db.contracts.get(contractId);
    assert(c && ACTIVE_CONTRACT_STATUSES.includes(c.status), 'Este contrato não pode mais ser cancelado.');
    const refunded = feeService.refundOnCancel(c, actorId);
    const next = db.contracts.update(refunded.id, {
      status: 'cancelado', cancelledBy: actorId ?? undefined, cancelReason: reason, cancelledAt: nowIso(),
      history: pushHistory(c, 'cancelado', actorId, reason),
    });
    const neg = db.negotiations.get(c.negotiationId);
    if (neg) {
      db.negotiations.update(neg.id, { status: 'encerrada', closedReason: 'Contrato cancelado' });
      db.messages.create({ negotiationId: neg.id, authorId: null, kind: 'system', text: 'O contrato foi cancelado.' });
      db.applications.update(neg.applicationId, { status: 'cancelada' });
    }
    const job = db.jobs.get(c.jobId);
    if (job && job.status === 'preenchida') db.jobs.update(job.id, { status: job.date >= today() ? 'aberta' : 'encerrada' });
    return next;
  },

  cancel(actorId: string, contractId: string, reason: string): Contract {
    const c = db.contracts.get(contractId);
    assert(c && this.isParticipant(c, actorId), 'Você não participa deste contrato.');
    assert(ACTIVE_CONTRACT_STATUSES.includes(c.status), 'Este contrato não pode mais ser cancelado.');
    if (reason.trim().length < 5) throw new AppError('Informe o motivo do cancelamento (mín. 5 caracteres).', { reason: 'Informe o motivo.' });
    const next = this.forceCancel(c.id, actorId, reason.trim());
    const other = actorId === c.contractorId ? c.freelancerId : c.contractorId;
    notificationService.notify(other, 'servico_cancelado', 'Contrato cancelado', `${userService.displayName(actorId)} cancelou "${c.jobTitle}". Motivo: ${reason.trim()}`, `/contratos/${c.id}`);
    return next;
  },
};
