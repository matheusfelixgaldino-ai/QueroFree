import { db } from './db';
import { AppError, assert } from './errors';
import { notificationService } from './notificationService';
import { jobService } from './jobService';
import { effectiveStatus } from './authService';
import { userService } from './userService';
import type { Application } from '../types';

export const applicationService = {
  get(id: string | undefined): Application | undefined {
    return db.applications.get(id);
  },
  listByJob(jobId: string): Application[] {
    return db.applications.filter((a) => a.jobId === jobId).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },
  listByFreelancer(freelancerId: string): Application[] {
    return db.applications.filter((a) => a.freelancerId === freelancerId).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },
  /** Candidatura ativa (enviada/aceita) do freelancer na vaga. */
  activeFor(freelancerId: string | undefined, jobId: string): Application | undefined {
    if (!freelancerId) return undefined;
    return db.applications.find((a) => a.freelancerId === freelancerId && a.jobId === jobId && (a.status === 'enviada' || a.status === 'aceita'));
  },
  lastFor(freelancerId: string | undefined, jobId: string): Application | undefined {
    if (!freelancerId) return undefined;
    return db.applications
      .filter((a) => a.freelancerId === freelancerId && a.jobId === jobId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
  },

  apply(freelancerId: string, jobId: string, message: string): Application {
    const user = db.users.get(freelancerId);
    assert(user && effectiveStatus(user) === 'active', 'Faça login para se candidatar.');
    assert(user.roles.includes('freelancer'), 'Somente freelancers podem se candidatar. Habilite o perfil de freelancer nas configurações.');
    assert(userService.isVerifiedFreelancer(freelancerId), 'Seu cadastro de freelancer ainda não foi aprovado pela administração. Só é possível se candidatar após a verificação de identidade.');
    const job = db.jobs.get(jobId);
    assert(job, 'Vaga não encontrada.');
    assert(job.contractorId !== freelancerId, 'Você não pode se candidatar à sua própria vaga.');
    const owner = db.users.get(job.contractorId);
    assert(owner && owner.status !== 'deleted' && effectiveStatus(owner) === 'active', 'Esta vaga não está aceitando candidaturas.');
    assert(jobService.isAcceptingApplications(job), 'Esta vaga não está aceitando candidaturas.');
    assert(!this.activeFor(freelancerId, jobId), 'Você já possui uma candidatura ativa nesta vaga.');
    const msg = message.trim();
    if (msg.length < 10) throw new AppError('Escreva uma mensagem de apresentação com ao menos 10 caracteres.', { message: 'Mínimo de 10 caracteres.' });
    if (msg.length > 600) throw new AppError('A mensagem pode ter até 600 caracteres.', { message: 'Máximo de 600 caracteres.' });
    const app = db.applications.create({ jobId, freelancerId, message: msg, status: 'enviada' });
    notificationService.notify(job.contractorId, 'nova_candidatura', 'Nova candidatura recebida', `${userService.displayName(freelancerId)} se candidatou à vaga "${job.title}".`, `/minhas-vagas/${job.id}/candidatos`);
    return app;
  },

  /** RN19: o freelancer pode cancelar enquanto não houver contratação confirmada. */
  cancel(actorId: string, applicationId: string): void {
    const app = db.applications.get(applicationId);
    assert(app && app.freelancerId === actorId, 'Você não pode cancelar esta candidatura.');
    assert(app.status === 'enviada' || app.status === 'aceita', 'Esta candidatura não pode mais ser cancelada.');
    const neg = db.negotiations.filter((n) => n.applicationId === app.id);
    const hasContract = db.contracts.some((c) => neg.some((n) => n.id === c.negotiationId) && c.status !== 'cancelado');
    assert(!hasContract, 'Há uma contratação confirmada. Para desistir, cancele o contrato.');
    db.applications.update(app.id, { status: 'cancelada' });
    neg.filter((n) => n.status === 'aguardando_resposta' || n.status === 'em_negociacao').forEach((n) => {
      db.negotiations.update(n.id, { status: 'encerrada', closedReason: 'Candidatura cancelada pelo freelancer' });
      db.proposals.filter((p) => p.negotiationId === n.id && p.status === 'pendente').forEach((p) => db.proposals.update(p.id, { status: 'encerrada' }));
      db.messages.create({ negotiationId: n.id, authorId: null, kind: 'system', text: 'Negociação encerrada: o freelancer cancelou a candidatura.' });
      notificationService.notify(n.contractorId, 'negociacao_encerrada', 'Negociação encerrada', 'O freelancer cancelou a candidatura.', `/negociacoes/${n.id}`);
    });
    jobService.syncStatus(app.jobId);
    const job = db.jobs.get(app.jobId);
    if (job) notificationService.notify(job.contractorId, 'negociacao_encerrada', 'Candidatura cancelada', `${userService.displayName(actorId)} cancelou a candidatura em "${job.title}".`, `/minhas-vagas/${job.id}/candidatos`);
  },

  decide(actorId: string, applicationId: string, decision: 'aceita' | 'rejeitada'): void {
    const app = db.applications.get(applicationId);
    assert(app, 'Candidatura não encontrada.');
    const job = db.jobs.get(app.jobId);
    assert(job && job.contractorId === actorId, 'Você não pode gerenciar esta candidatura.');
    assert(app.status === 'enviada', 'Esta candidatura já foi respondida.');
    assert(['aberta', 'em_negociacao', 'pausada'].includes(job.status), 'A vaga não está mais disponível para seleção.');
    db.applications.update(app.id, { status: decision });
    if (decision === 'aceita') {
      notificationService.notify(app.freelancerId, 'candidatura_aceita', 'Candidatura aceita!', `Sua candidatura para "${job.title}" foi aceita. Aguarde a proposta do contratante.`, '/candidaturas');
    } else {
      notificationService.notify(app.freelancerId, 'candidatura_rejeitada', 'Candidatura rejeitada', `Sua candidatura para "${job.title}" não foi selecionada desta vez.`, '/candidaturas');
    }
  },
  accept(actorId: string, applicationId: string): void {
    this.decide(actorId, applicationId, 'aceita');
  },
  reject(actorId: string, applicationId: string): void {
    this.decide(actorId, applicationId, 'rejeitada');
  },
};
