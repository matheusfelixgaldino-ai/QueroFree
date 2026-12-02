import { db } from './db';
import { AppError, assert } from './errors';
import { notificationService } from './notificationService';
import { userService } from './userService';
import { effectiveStatus } from './authService';
import { today } from '../utils/date';
import { isTime, isDateStr } from '../utils/validation';
import { normalize } from '../utils/format';
import { OPEN_FOR_APPLICATIONS } from '../data/constants';
import { planService } from './planService';
import type { Job, JobStatus, PaymentMethod, ValueUnit } from '../types';

export interface JobInput {
  title: string;
  description: string;
  category: string;
  date: string;
  startTime: string;
  endTime: string;
  city: string;
  state: string;
  address: string;
  value: number;
  valueUnit: ValueUnit;
  paymentMethod: PaymentMethod;
  requirements: string[];
  benefits: string[];
  positions: number;
}

export interface JobFilters {
  q?: string;
  category?: string;
  city?: string;
  date?: string;
  minValue?: number;
  maxValue?: number;
  paymentMethod?: string;
}

/** Plano gratuito: só vagas na cidade/estado do cadastro e até 5 ativas. Plano mensal: qualquer região e mais vagas ativas. */
function checkPlanLimits(contractorId: string, input: JobInput, isNew: boolean): void {
  const lim = planService.limits(contractorId);
  const cp = userService.getContractorProfile(contractorId);
  if (!lim.anyRegion && cp?.city && cp.state && (normalize(input.city.trim()) !== normalize(cp.city) || input.state !== cp.state)) {
    throw new AppError(`No plano gratuito, as vagas ficam limitadas à sua cidade (${cp.city}/${cp.state}). Assine o plano mensal para publicar em outras regiões.`, { city: 'Fora da sua região de cadastro (plano gratuito).' });
  }
  if (isNew) {
    const active = db.jobs.filter((j) => j.contractorId === contractorId && ['aberta', 'pausada', 'em_negociacao'].includes(j.status)).length;
    if (active >= lim.maxActiveJobs) {
      throw new AppError(`Você atingiu o limite de ${lim.maxActiveJobs} vagas ativas ${lim.anyRegion ? 'do plano' : 'do plano gratuito'}. Encerre alguma vaga${lim.anyRegion ? '' : ' ou assine o plano mensal'}.`);
    }
  }
}

function validate(input: JobInput, isNew: boolean): void {
  const e: Record<string, string> = {};
  if (input.title.trim().length < 5) e.title = 'O título deve ter ao menos 5 caracteres.';
  if (input.description.trim().length < 20) e.description = 'Descreva o serviço com ao menos 20 caracteres.';
  if (!input.category) e.category = 'Escolha uma categoria.';
  if (!isDateStr(input.date)) e.date = 'Informe a data do serviço.';
  else if (isNew && input.date < today()) e.date = 'A data do serviço não pode estar no passado.';
  if (!isTime(input.startTime)) e.startTime = 'Informe o horário de início.';
  if (!isTime(input.endTime)) e.endTime = 'Informe o horário de término.';
  else if (isTime(input.startTime) && input.endTime <= input.startTime) e.endTime = 'O término deve ser após o início.';
  if (!input.city.trim()) e.city = 'Informe a cidade.';
  if (!input.state) e.state = 'Selecione o estado.';
  if (!(input.value > 0)) e.value = 'Informe um valor maior que zero.';
  else if (input.value > 1_000_000) e.value = 'Valor acima do permitido.';
  if (!input.paymentMethod) e.paymentMethod = 'Escolha a forma de pagamento.';
  if (!input.requirements.length) e.requirements = 'Informe ao menos um requisito.';
  if (!Number.isInteger(input.positions) || input.positions < 1) e.positions = 'Informe ao menos 1 profissional.';
  if (Object.keys(e).length) throw new AppError('Revise os campos destacados.', e);
}

export const jobService = {
  get(id: string | undefined): Job | undefined {
    return db.jobs.get(id);
  },
  listByContractor(contractorId: string): Job[] {
    return db.jobs.filter((j) => j.contractorId === contractorId).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },
  /** Vaga aceita candidaturas: aberta (ou em negociação) e com data ainda não vencida. */
  isAcceptingApplications(job: Job): boolean {
    return OPEN_FOR_APPLICATIONS.includes(job.status) && job.date >= today();
  },
  /** Listagem pública (visitantes podem ver). Oculta vagas de contratantes bloqueados/suspensos. */
  search(filters: JobFilters = {}): Job[] {
    const q = filters.q ? normalize(filters.q.trim()) : '';
    const city = filters.city ? normalize(filters.city.trim()) : '';
    return db.jobs
      .filter((j) => {
        if (!this.isAcceptingApplications(j)) return false;
        const owner = db.users.get(j.contractorId);
        if (!owner || effectiveStatus(owner) !== 'active') return false;
        if (filters.category && j.category !== filters.category) return false;
        if (city && !normalize(j.city).includes(city)) return false;
        if (filters.date && j.date !== filters.date) return false;
        if (filters.minValue !== undefined && !isNaN(filters.minValue) && j.value < filters.minValue) return false;
        if (filters.maxValue !== undefined && !isNaN(filters.maxValue) && j.value > filters.maxValue) return false;
        if (filters.paymentMethod && j.paymentMethod !== filters.paymentMethod) return false;
        if (q && !normalize(`${j.title} ${j.description} ${j.category} ${j.city}`).includes(q)) return false;
        return true;
      })
      .sort((a, b) => a.date.localeCompare(b.date) || b.createdAt.localeCompare(a.createdAt));
  },

  create(contractorId: string, input: JobInput): Job {
    const u = db.users.get(contractorId);
    assert(u && u.roles.includes('contractor'), 'Somente contratantes podem publicar vagas.');
    assert(userService.isVerifiedContractor(contractorId), 'Seu cadastro de contratante ainda não foi aprovado pela administração. Só é possível publicar vagas após a verificação.');
    validate(input, true);
    checkPlanLimits(contractorId, input, true);
    return db.jobs.create({
      ...input,
      title: input.title.trim(),
      description: input.description.trim(),
      city: input.city.trim(),
      address: input.address.trim(),
      contractorId,
      status: 'aberta',
    });
  },
  update(actorId: string, jobId: string, input: JobInput): Job {
    const job = db.jobs.get(jobId);
    assert(job && job.contractorId === actorId, 'Você não pode editar esta vaga.');
    assert(['aberta', 'pausada', 'em_negociacao'].includes(job.status), 'Vagas preenchidas, encerradas ou canceladas não podem ser editadas.');
    validate(input, false);
    checkPlanLimits(actorId, input, false);
    return db.jobs.update(jobId, { ...input, title: input.title.trim(), description: input.description.trim(), city: input.city.trim(), address: input.address.trim() });
  },

  /** Alteração manual de status pelo contratante (pausar, reabrir, encerrar ou cancelar). */
  setStatus(actorId: string, jobId: string, next: JobStatus): Job {
    const job = db.jobs.get(jobId);
    assert(job && job.contractorId === actorId, 'Você não pode alterar esta vaga.');
    assert(job.status !== 'preenchida', 'Vaga com contratação confirmada: para desfazer, cancele o contrato.');
    assert(job.status !== 'cancelada' && job.status !== 'encerrada', 'Esta vaga já foi finalizada.');
    if (next === 'pausada') assert(job.status === 'aberta' || job.status === 'em_negociacao', 'Só é possível pausar vagas abertas.');
    else if (next === 'aberta') assert(job.status === 'pausada', 'Só é possível reabrir vagas pausadas.');
    else assert(next === 'encerrada' || next === 'cancelada', 'Mudança de status não permitida.');

    const updated = db.jobs.update(jobId, { status: next });
    if (next === 'encerrada' || next === 'cancelada') this.closeRelated(job, next);
    if (next === 'aberta') this.syncStatus(jobId);
    return db.jobs.get(jobId) ?? updated;
  },

  /** Encerra negociações e candidaturas pendentes quando a vaga sai do ar. */
  closeRelated(job: Job, reason: 'encerrada' | 'cancelada'): void {
    const label = reason === 'cancelada' ? 'cancelada' : 'encerrada';
    db.negotiations
      .filter((n) => n.jobId === job.id && (n.status === 'aguardando_resposta' || n.status === 'em_negociacao'))
      .forEach((n) => {
        db.negotiations.update(n.id, { status: 'encerrada', closedReason: `Vaga ${label} pelo contratante` });
        db.proposals.filter((p) => p.negotiationId === n.id && p.status === 'pendente').forEach((p) => db.proposals.update(p.id, { status: 'encerrada' }));
        db.messages.create({ negotiationId: n.id, authorId: null, kind: 'system', text: `Negociação encerrada: a vaga foi ${label}.` });
      });
    db.applications
      .filter((a) => a.jobId === job.id && (a.status === 'enviada' || a.status === 'aceita'))
      .forEach((a) => {
        db.applications.update(a.id, { status: reason === 'cancelada' ? 'cancelada' : 'rejeitada' });
        notificationService.notify(a.freelancerId, 'candidatura_rejeitada', `Vaga ${label}`, `A vaga "${job.title}" foi ${label} pelo contratante.`, `/vagas/${job.id}`);
      });
  },

  /** Mantém aberta/em negociação coerente com as negociações ativas. */
  syncStatus(jobId: string): void {
    const job = db.jobs.get(jobId);
    if (!job || (job.status !== 'aberta' && job.status !== 'em_negociacao')) return;
    const active = db.negotiations.some((n) => n.jobId === jobId && (n.status === 'aguardando_resposta' || n.status === 'em_negociacao'));
    const next: JobStatus = active ? 'em_negociacao' : 'aberta';
    if (next !== job.status) db.jobs.update(jobId, { status: next });
  },
};
