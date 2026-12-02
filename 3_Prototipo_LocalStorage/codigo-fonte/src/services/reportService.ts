import { db } from './db';
import { AppError, assert } from './errors';
import { notificationService } from './notificationService';
import { adminService } from './adminService';
import { REPORT_STATUS } from '../data/constants';
import { nowIso } from '../utils/id';
import type { Report, ReportReason, ReportStatus, ReportTargetType } from '../types';

export interface ReportInput {
  targetType: ReportTargetType;
  targetId: string;
  reason: ReportReason;
  description: string;
}

export const reportService = {
  get(id: string | undefined): Report | undefined {
    return db.reports.get(id);
  },
  listByReporter(userId: string): Report[] {
    return db.reports.filter((r) => r.reporterId === userId).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },
  create(reporterId: string, input: ReportInput): Report {
    const reporter = db.users.get(reporterId);
    assert(reporter && reporter.kind === 'user', 'Faça login com uma conta de usuário para denunciar.');
    let targetUserId: string | undefined;
    if (input.targetType === 'user') targetUserId = db.users.get(input.targetId)?.id;
    else if (input.targetType === 'job') targetUserId = db.jobs.get(input.targetId)?.contractorId;
    else targetUserId = db.reviews.get(input.targetId)?.reviewerId;
    assert(targetUserId, 'O item denunciado não foi encontrado.');
    assert(targetUserId !== reporterId, 'Você não pode denunciar a si mesmo ou algo de sua autoria.');
    assert(!db.users.get(targetUserId)?.kind || db.users.get(targetUserId)!.kind !== 'admin', 'Não é possível denunciar a administração.');
    const dup = db.reports.find((r) => r.reporterId === reporterId && r.targetType === input.targetType && r.targetId === input.targetId && (r.status === 'pendente' || r.status === 'em_analise'));
    assert(!dup, 'Você já possui uma denúncia em aberto para este item.');
    if (input.description.trim().length < 10) throw new AppError('Descreva o ocorrido com ao menos 10 caracteres.', { description: 'Mínimo de 10 caracteres.' });
    const r = db.reports.create({ reporterId, targetType: input.targetType, targetId: input.targetId, targetUserId, reason: input.reason, description: input.description.trim(), status: 'pendente' });
    notificationService.notifyAdmins('nova_denuncia', 'Nova denúncia registrada', 'Há uma denúncia aguardando análise.', '/admin/denuncias');
    return r;
  },

  /** Análise pelo ADM: altera o status, registra parecer e avisa o denunciante. */
  setStatus(adminId: string, reportId: string, status: ReportStatus, note: string): Report {
    const admin = db.users.get(adminId);
    assert(admin && admin.kind === 'admin', 'Apenas administradores podem analisar denúncias.');
    const r = db.reports.get(reportId);
    assert(r, 'Denúncia não encontrada.');
    const final = status === 'procedente' || status === 'improcedente';
    if (final && note.trim().length < 5) throw new AppError('Registre um parecer para finalizar a denúncia (mín. 5 caracteres).', { note: 'Registre o parecer.' });
    const next = db.reports.update(reportId, { status, adminId, adminNote: note.trim(), resolvedAt: final ? nowIso() : undefined });
    notificationService.notify(r.reporterId, 'denuncia_atualizada', 'Denúncia atualizada', `Sua denúncia agora está: ${REPORT_STATUS[status].label}.`, '/configuracoes');
    return next;
  },

  /** Medidas administrativas só podem ser aplicadas a denúncias procedentes (RN60). */
  applyAction(adminId: string, reportId: string, action: 'block' | 'suspend' | 'remove_content', days = 7): Report {
    const r = db.reports.get(reportId);
    assert(r, 'Denúncia não encontrada.');
    assert(r.status === 'procedente', 'Marque a denúncia como procedente antes de aplicar uma medida.');
    let label = '';
    if (action === 'block') { adminService.setUserStatus(adminId, r.targetUserId, 'blocked', { reason: 'Denúncia procedente' }); label = 'Usuário bloqueado'; }
    else if (action === 'suspend') { adminService.setUserStatus(adminId, r.targetUserId, 'suspended', { days, reason: 'Denúncia procedente' }); label = `Usuário suspenso por ${days} dias`; }
    else if (r.targetType === 'job') { adminService.removeJob(adminId, r.targetId); label = 'Vaga removida'; }
    else if (r.targetType === 'review') { adminService.removeReview(adminId, r.targetId); label = 'Avaliação removida'; }
    else throw new AppError('Não há conteúdo a remover neste tipo de denúncia.');
    return db.reports.update(reportId, { actionTaken: label });
  },
};
