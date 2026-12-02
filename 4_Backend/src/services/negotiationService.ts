import { db } from './db';
import { AppError, assert } from './errors';
import { notificationService } from './notificationService';
import { contractService } from './contractService';
import { jobService } from './jobService';
import { userService } from './userService';
import { formatMoney } from '../utils/format';
import { nowIso } from '../utils/id';
import type { Contract, Message, Negotiation, Proposal } from '../types';

export interface ProposalInput {
  value: number;
  conditions: string;
  message: string;
}

export type TimelineItem =
  | { kind: 'message'; at: string; message: Message }
  | { kind: 'proposal'; at: string; proposal: Proposal };

const ACTIVE = ['aguardando_resposta', 'em_negociacao'];
const isActive = (n: Negotiation) => ACTIVE.includes(n.status);

function validateProposal(p: ProposalInput) {
  const e: Record<string, string> = {};
  if (!(p.value > 0)) e.value = 'Informe um valor maior que zero.';
  else if (p.value > 1_000_000) e.value = 'Valor acima do permitido.';
  if (p.conditions.length > 800) e.conditions = 'Máximo de 800 caracteres.';
  if (Object.keys(e).length) throw new AppError('Revise a proposta.', e);
}

export const negotiationService = {
  get(id: string | undefined): Negotiation | undefined {
    return db.negotiations.get(id);
  },
  isParticipant(n: Negotiation, userId: string): boolean {
    return n.contractorId === userId || n.freelancerId === userId;
  },
  listForUser(userId: string): Negotiation[] {
    return db.negotiations.filter((n) => this.isParticipant(n, userId)).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  },
  listByJob(jobId: string): Negotiation[] {
    return db.negotiations.filter((n) => n.jobId === jobId);
  },
  activeForApplication(applicationId: string): Negotiation | undefined {
    return db.negotiations.find((n) => n.applicationId === applicationId && (isActive(n) || n.status === 'aceita'));
  },
  proposals(negId: string): Proposal[] {
    return db.proposals.filter((p) => p.negotiationId === negId).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  },
  pendingProposal(negId: string): Proposal | undefined {
    return this.proposals(negId).find((p) => p.status === 'pendente');
  },
  contractOf(negId: string): Contract | undefined {
    return db.contracts.find((c) => c.negotiationId === negId);
  },
  /** Histórico completo (mensagens e propostas são entidades distintas) em ordem cronológica. */
  timeline(negId: string): TimelineItem[] {
    const items: TimelineItem[] = [
      ...db.messages.filter((m) => m.negotiationId === negId).map((m) => ({ kind: 'message' as const, at: m.createdAt, message: m })),
      ...db.proposals.filter((p) => p.negotiationId === negId).map((p) => ({ kind: 'proposal' as const, at: p.createdAt, proposal: p })),
    ];
    return items.sort((a, b) => a.at.localeCompare(b.at));
  },

  /** Início da negociação formal: exige candidatura aceita (RN21) e envia a proposta inicial (RN24). */
  start(contractorId: string, applicationId: string, input: ProposalInput): Negotiation {
    const app = db.applications.get(applicationId);
    assert(app, 'Candidatura não encontrada.');
    const job = db.jobs.get(app.jobId);
    assert(job && job.contractorId === contractorId, 'Você não pode negociar esta candidatura.');
    assert(app.status === 'aceita', 'Aceite a candidatura antes de iniciar a negociação.');
    assert(['aberta', 'em_negociacao', 'pausada'].includes(job.status), 'A vaga não está mais disponível para negociação.');
    assert(!this.activeForApplication(app.id), 'Já existe uma negociação para esta candidatura.');
    validateProposal(input);
    const neg = db.negotiations.create({ jobId: job.id, applicationId: app.id, contractorId, freelancerId: app.freelancerId, status: 'aguardando_resposta' });
    db.proposals.create({ negotiationId: neg.id, authorId: contractorId, value: input.value, conditions: input.conditions.trim(), message: input.message.trim(), status: 'pendente' });
    db.messages.create({ negotiationId: neg.id, authorId: null, kind: 'system', text: 'Negociação iniciada com a proposta inicial do contratante.' });
    jobService.syncStatus(job.id);
    notificationService.notify(app.freelancerId, 'nova_proposta', 'Nova proposta recebida', `${userService.displayName(contractorId, 'contractor')} enviou uma proposta de ${formatMoney(input.value)} para "${job.title}".`, `/negociacoes/${neg.id}`);
    return neg;
  },

  sendMessage(actorId: string, negId: string, text: string): Message {
    const n = db.negotiations.get(negId);
    assert(n && this.isParticipant(n, actorId), 'Você não participa desta negociação.');
    assert(isActive(n), 'Esta negociação está encerrada e não aceita novas mensagens.');
    const t = text.trim();
    assert(t.length > 0, 'Digite uma mensagem.');
    assert(t.length <= 1000, 'A mensagem pode ter até 1000 caracteres.');
    const m = db.messages.create({ negotiationId: negId, authorId: actorId, kind: 'user', text: t });
    // Uma interação da outra parte muda o status de "aguardando resposta" para "em negociação".
    const pendingAuthor = this.pendingProposal(negId)?.authorId;
    if (n.status === 'aguardando_resposta' && pendingAuthor !== actorId) db.negotiations.update(n.id, { status: 'em_negociacao' });
    else db.negotiations.update(n.id, {});
    const other = actorId === n.contractorId ? n.freelancerId : n.contractorId;
    notificationService.notify(other, 'nova_mensagem', 'Nova mensagem na negociação', `${userService.displayName(actorId)}: ${t.slice(0, 80)}`, `/negociacoes/${n.id}`);
    return m;
  },

  /** Contraproposta (RN25/RN26). Só quem recebeu a proposta pendente pode responder com outra; o histórico é mantido. */
  counter(actorId: string, negId: string, input: ProposalInput): Proposal {
    const n = db.negotiations.get(negId);
    assert(n && this.isParticipant(n, actorId), 'Você não participa desta negociação.');
    assert(isActive(n), 'Esta negociação está encerrada.');
    const pending = this.pendingProposal(negId);
    assert(pending, 'Não há proposta pendente para responder.');
    assert(pending.authorId !== actorId, 'Aguarde a resposta da outra parte antes de enviar nova proposta.');
    validateProposal(input);
    db.proposals.update(pending.id, { status: 'substituida', respondedAt: nowIso() });
    const p = db.proposals.create({ negotiationId: negId, authorId: actorId, value: input.value, conditions: input.conditions.trim(), message: input.message.trim(), status: 'pendente' });
    db.messages.create({ negotiationId: negId, authorId: null, kind: 'system', text: `${userService.displayName(actorId)} enviou uma contraproposta de ${formatMoney(input.value)}.` });
    db.negotiations.update(n.id, { status: 'em_negociacao' });
    const other = actorId === n.contractorId ? n.freelancerId : n.contractorId;
    const job = db.jobs.get(n.jobId);
    notificationService.notify(other, 'nova_contraproposta', 'Nova contraproposta', `${userService.displayName(actorId)} propôs ${formatMoney(input.value)} para "${job?.title ?? 'a vaga'}".`, `/negociacoes/${n.id}`);
    return p;
  },

  /** Aceite pela parte que recebeu a proposta: as duas partes concordam → contrato gerado automaticamente. */
  accept(actorId: string, negId: string, proposalId: string): Contract {
    const n = db.negotiations.get(negId);
    assert(n && this.isParticipant(n, actorId), 'Você não participa desta negociação.');
    assert(isActive(n), 'Esta negociação está encerrada.');
    const p = db.proposals.get(proposalId);
    assert(p && p.negotiationId === negId && p.status === 'pendente', 'Esta proposta não está mais disponível para resposta.');
    assert(p.authorId !== actorId, 'Você não pode aceitar a própria proposta; aguarde a outra parte.');
    const contract = contractService.createFromNegotiation(n, p);
    db.proposals.update(p.id, { status: 'aceita', respondedAt: nowIso() });
    db.negotiations.update(n.id, { status: 'aceita' });
    db.messages.create({ negotiationId: negId, authorId: null, kind: 'system', text: `Proposta de ${formatMoney(p.value)} aceita pelas duas partes. Contrato gerado.` });
    notificationService.notify(p.authorId, 'negociacao_aceita', 'Proposta aceita!', `Sua proposta de ${formatMoney(p.value)} foi aceita.`, `/contratos/${contract.id}`);
    return contract;
  },

  refuse(actorId: string, negId: string, proposalId: string): void {
    const n = db.negotiations.get(negId);
    assert(n && this.isParticipant(n, actorId), 'Você não participa desta negociação.');
    assert(isActive(n), 'Esta negociação já está encerrada.');
    const p = db.proposals.get(proposalId);
    assert(p && p.negotiationId === negId && p.status === 'pendente', 'Esta proposta não está mais disponível para resposta.');
    assert(p.authorId !== actorId, 'Você não pode recusar a própria proposta.');
    db.proposals.update(p.id, { status: 'recusada', respondedAt: nowIso() });
    db.negotiations.update(n.id, { status: 'recusada', closedReason: 'Proposta recusada' });
    db.messages.create({ negotiationId: negId, authorId: null, kind: 'system', text: `${userService.displayName(actorId)} recusou a proposta. Negociação finalizada.` });
    jobService.syncStatus(n.jobId);
    notificationService.notify(p.authorId, 'negociacao_encerrada', 'Proposta recusada', `${userService.displayName(actorId)} recusou sua proposta.`, `/negociacoes/${n.id}`);
  },

  close(actorId: string, negId: string): void {
    const n = db.negotiations.get(negId);
    assert(n && this.isParticipant(n, actorId), 'Você não participa desta negociação.');
    assert(isActive(n), 'Esta negociação já está encerrada.');
    db.negotiations.update(n.id, { status: 'encerrada', closedReason: 'Encerrada por uma das partes' });
    db.proposals.filter((p) => p.negotiationId === negId && p.status === 'pendente').forEach((p) => db.proposals.update(p.id, { status: 'encerrada' }));
    db.messages.create({ negotiationId: negId, authorId: null, kind: 'system', text: `${userService.displayName(actorId)} encerrou a negociação.` });
    jobService.syncStatus(n.jobId);
    const other = actorId === n.contractorId ? n.freelancerId : n.contractorId;
    notificationService.notify(other, 'negociacao_encerrada', 'Negociação encerrada', `${userService.displayName(actorId)} encerrou a negociação.`, `/negociacoes/${n.id}`);
  },
};
