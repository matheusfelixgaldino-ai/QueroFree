import { db } from './db';
import { assert, AppError } from './errors';
import { notificationService } from './notificationService';
import { effectiveStatus } from './authService';
import { userService } from './userService';
import { contractService } from './contractService';
import { jobService } from './jobService';
import { CATEGORIES, CONTRACT_STATUS, JOB_STATUS, REPORT_STATUS, REPORT_TARGET, REPORT_REASON } from '../data/constants';
import { formatDate, formatDateTime, inRange } from '../utils/date';
import { formatMoney } from '../utils/format';
import { feeService } from './feeService';
import { planService } from './planService';
import { ACTIVE_CONTRACT_STATUSES } from '../data/constants';
import type { AccountStatus, ContractStatus, JobStatus, ReportStatus, VerificationStatus } from '../types';

export type VerificationRole = 'freelancer' | 'contractor';
export interface VerificationItem {
  userId: string;
  role: VerificationRole;
  status: VerificationStatus;
  document?: string;
  legalName?: string;
  submittedAt?: string;
  reviewedAt?: string;
  note?: string;
  proofs?: import('../types').VerificationProofs;
  legacy: boolean;
  type?: 'pf' | 'pj';
}

export interface ReportTable {
  title: string;
  columns: string[];
  rows: (string | number)[][];
}

export const adminService = {
  /** Bloqueia, suspende (por dias) ou reativa um usuário. O ADM não pode agir sobre contas administrativas. */
  setUserStatus(adminId: string, userId: string, status: Exclude<AccountStatus, 'deleted'>, opts: { days?: number; reason?: string } = {}): void {
    const admin = db.users.get(adminId);
    assert(admin && admin.kind === 'admin', 'Apenas administradores podem executar esta ação.');
    const u = db.users.get(userId);
    assert(u, 'Usuário não encontrado.');
    assert(u.kind !== 'admin', 'Contas administrativas não podem ser bloqueadas.');
    assert(u.status !== 'deleted', 'Esta conta foi excluída.');
    if (status === 'suspended') {
      const days = opts.days ?? 0;
      if (!(days >= 1 && days <= 365)) throw new AppError('Informe a duração da suspensão (1 a 365 dias).');
      db.users.update(userId, { status, suspendedUntil: new Date(Date.now() + days * 86400000).toISOString(), statusReason: opts.reason });
    } else if (status === 'blocked') {
      db.users.update(userId, { status, suspendedUntil: undefined, statusReason: opts.reason });
    } else {
      db.users.update(userId, { status: 'active', suspendedUntil: undefined, statusReason: undefined });
      notificationService.notify(userId, 'conta', 'Conta reativada', 'Sua conta foi reativada pela administração.');
    }
  },

  /** Fila de verificação de identidade (freelancers e contratantes). */
  listVerifications(): VerificationItem[] {
    const items: VerificationItem[] = [];
    db.freelancerProfiles.all().forEach((p) => {
      const u = db.users.get(p.userId);
      if (!u || u.status === 'deleted') return;
      const status = userService.verificationOfFreelancer(p);
      if (status === 'unsubmitted') return;
      items.push({ userId: p.userId, role: 'freelancer', status, document: p.document, legalName: p.legalName, submittedAt: p.submittedAt, reviewedAt: p.reviewedAt, note: p.verificationNote, proofs: p.proofs, legacy: !p.verification, type: 'pf' });
    });
    db.contractorProfiles.all().forEach((p) => {
      const u = db.users.get(p.userId);
      if (!u || u.status === 'deleted') return;
      const status = userService.verificationOf(p);
      if (status === 'unsubmitted') return;
      items.push({ userId: p.userId, role: 'contractor', status, document: p.document, legalName: p.legalName, submittedAt: p.submittedAt, reviewedAt: p.reviewedAt, note: p.verificationNote, proofs: p.proofs, legacy: !p.verification, type: p.type });
    });
    return items.sort((a, b) => (b.submittedAt ?? '').localeCompare(a.submittedAt ?? ''));
  },
  /** Aprova ou rejeita (com motivo obrigatório) uma verificação pendente. */
  reviewVerification(adminId: string, userId: string, role: VerificationRole, decision: 'approved' | 'rejected', note: string): void {
    const admin = db.users.get(adminId);
    assert(admin && admin.kind === 'admin', 'Apenas administradores podem executar esta ação.');
    if (decision === 'rejected' && note.trim().length < 5) throw new AppError('Informe o motivo da rejeição.', { note: 'Informe o motivo (mín. 5 caracteres).' });
    const patch = { verification: decision, verificationNote: note.trim() || undefined, reviewedAt: new Date().toISOString() } as const;
    if (role === 'freelancer') {
      const p = userService.getFreelancerProfile(userId);
      assert(p && userService.verificationOfFreelancer(p) === 'pending', 'Esta verificação não está pendente.');
      db.freelancerProfiles.update(p.id, patch);
    } else {
      const p = userService.getContractorProfile(userId);
      assert(p && userService.verificationOf(p) === 'pending', 'Esta verificação não está pendente.');
      db.contractorProfiles.update(p.id, patch);
    }
    const ok = decision === 'approved';
    notificationService.notify(userId, 'verificacao', ok ? 'Cadastro aprovado' : 'Cadastro rejeitado',
      ok ? (role === 'contractor' ? 'Sua identidade foi verificada. Você já pode publicar vagas.' : 'Sua identidade foi verificada. Você já pode se candidatar às vagas.')
        : `Sua verificação não foi aprovada: ${note.trim()}. Corrija e envie novamente.`, role === 'contractor' ? '/perfil-contratante' : '/curriculo');
  },

  removeJob(adminId: string, jobId: string): void {
    const admin = db.users.get(adminId);
    assert(admin && admin.kind === 'admin', 'Apenas administradores podem executar esta ação.');
    const job = db.jobs.get(jobId);
    assert(job, 'Vaga não encontrada.');
    // contratos ativos desta vaga são cancelados (nunca os concluídos); depois negociações/candidaturas pendentes são encerradas
    db.contracts.filter((c) => c.jobId === jobId && ACTIVE_CONTRACT_STATUSES.includes(c.status)).forEach((c) => {
      contractService.forceCancel(c.id, null, 'Vaga removida pela moderação');
      notificationService.notify(c.freelancerId, 'servico_cancelado', 'Contrato cancelado pela moderação', `A vaga "${job.title}" foi removida após análise de denúncia.`, `/contratos/${c.id}`);
    });
    db.jobs.update(jobId, { status: 'cancelada' });
    jobService.closeRelated(job, 'cancelada');
    notificationService.notify(job.contractorId, 'conta', 'Vaga removida pela moderação', `A vaga "${job.title}" foi cancelada após análise de denúncia.`, '/minhas-vagas');
  },
  removeReview(adminId: string, reviewId: string): void {
    const admin = db.users.get(adminId);
    assert(admin && admin.kind === 'admin', 'Apenas administradores podem executar esta ação.');
    assert(db.reviews.get(reviewId), 'Avaliação não encontrada.');
    db.reviews.update(reviewId, { status: 'removed' });
  },

  stats() {
    const users = db.users.filter((u) => u.kind === 'user');
    const freelancers = users.filter((u) => u.roles.includes('freelancer'));
    const contractors = users.filter((u) => u.roles.includes('contractor'));
    const blocked = users.filter((u) => ['blocked', 'suspended'].includes(effectiveStatus(u)));
    const count = <T,>(items: readonly T[], key: (x: T) => string) => {
      const m: Record<string, number> = {};
      items.forEach((i) => (m[key(i)] = (m[key(i)] ?? 0) + 1));
      return m;
    };
    return {
      totalUsers: users.length,
      totalFreelancers: freelancers.length,
      totalContractors: contractors.length,
      totalJobs: db.jobs.all().length,
      openJobs: db.jobs.filter((j) => j.status === 'aberta').length,
      totalContracts: db.contracts.all().length,
      activeContracts: db.contracts.filter((c) => ACTIVE_CONTRACT_STATUSES.includes(c.status)).length,
      pendingReports: db.reports.filter((r) => r.status === 'pendente').length,
      blockedUsers: blocked.length,
      pendingVerifications: this.listVerifications().filter((v) => v.status === 'pending').length,
      revenueRealized: feeService.sum(db.contracts.all(), 'recognized'),
      revenueForecast: feeService.sum(db.contracts.all(), 'forecast'),
      planRevenue: planService.revenue(),
      activePlans: db.contractorProfiles.filter((p) => !!p.plan && p.plan.status === 'ativo' && new Date(p.plan.expiresAt) > new Date()).length,
      volumeConcluded: db.contracts.filter((c) => c.status === 'concluido').reduce((a, c) => a + c.value, 0),
      concludedContracts: db.contracts.filter((c) => c.status === 'concluido').length,
      jobsByStatus: count(db.jobs.all(), (j) => j.status),
      jobsByCategory: count(db.jobs.all(), (j) => j.category),
      contractsByStatus: count(db.contracts.all(), (c) => c.status),
      reportsByStatus: count(db.reports.all(), (r) => r.status),
    };
  },

  /** Relatórios do RN61 com filtro de período (yyyy-mm-dd). */
  buildReport(kind: 'users' | 'jobs' | 'contracts' | 'reports' | 'revenue', from?: string, to?: string): ReportTable {
    const inP = (iso: string) => inRange(iso, from, to);
    if (kind === 'users') {
      const rows = db.users.filter((u) => u.kind === 'user' && inP(u.createdAt)).map((u) => [
        u.name, u.email, u.roles.map((r) => (r === 'freelancer' ? 'Freelancer' : 'Contratante')).join(' + '), formatDate(u.createdAt), effectiveStatus(u),
      ]);
      return { title: 'Usuários cadastrados por período', columns: ['Nome', 'E-mail', 'Perfis', 'Cadastro', 'Situação'], rows };
    }
    if (kind === 'jobs') {
      const rows: (string | number)[][] = [];
      const jobs = db.jobs.filter((j) => inP(j.createdAt));
      CATEGORIES.forEach((cat) =>
        (Object.keys(JOB_STATUS) as JobStatus[]).forEach((st) => {
          const n = jobs.filter((j) => j.category === cat && j.status === st).length;
          if (n) rows.push([cat, JOB_STATUS[st].label, n]);
        }),
      );
      return { title: 'Vagas por status e categoria', columns: ['Categoria', 'Status', 'Quantidade'], rows };
    }
    if (kind === 'contracts') {
      const rows = db.contracts.filter((c) => inP(c.createdAt)).map((c) => [
        c.jobTitle, userService.displayName(c.contractorId, 'contractor'), userService.displayName(c.freelancerId, 'freelancer'),
        formatMoney(c.value), formatDate(c.date), CONTRACT_STATUS[c.status as ContractStatus].label, formatDateTime(c.createdAt),
      ]);
      return { title: 'Contratações por período', columns: ['Vaga', 'Contratante', 'Freelancer', 'Valor', 'Data do serviço', 'Status', 'Criado em'], rows };
    }
    if (kind === 'revenue') {
      const rows = db.contracts.filter((c) => inP(c.createdAt) && c.status !== 'cancelado').map((c) => {
        const f = feeService.ofContract(c);
        return [c.jobTitle, userService.displayName(c.contractorId, 'contractor'), userService.displayName(c.freelancerId, 'freelancer'), formatMoney(c.value), formatMoney(f.contractor.amount), formatMoney(f.freelancer.amount), formatMoney(f.fee), formatMoney(f.net), CONTRACT_STATUS[c.status as ContractStatus].label, formatDate(c.date)];
      });
      return { title: 'Receita da plataforma por contrato (taxas) — receita de planos no painel', columns: ['Vaga', 'Contratante', 'Freelancer', 'Valor acordado', 'Taxa do contratante', 'Taxa do freelancer', 'Receita do site', 'Líquido ao freelancer', 'Status', 'Data do serviço'], rows };
    }
    const rows = db.reports.filter((r) => inP(r.createdAt)).map((r) => [
      REPORT_TARGET[r.targetType], REPORT_REASON[r.reason], REPORT_STATUS[r.status as ReportStatus].label, userService.displayName(r.reporterId), formatDate(r.createdAt),
    ]);
    return { title: 'Denúncias por status', columns: ['Tipo', 'Motivo', 'Status', 'Denunciante', 'Data'], rows };
  },
};
