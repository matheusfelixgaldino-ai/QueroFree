import { db } from './db';
import { AppError, assert } from './errors';
import { isCnpj, isCpf, isPhone, onlyDigits } from '../utils/validation';
import { notificationService } from './notificationService';
import { MAX_DOC_BYTES, DOC_MIMES } from '../data/constants';
import type { ContractorProfile, ContractorType, FreelancerProfile, StoredDocument, User, UserRole, VerificationProofs, VerificationStatus } from '../types';

export interface VerificationInput { type: ContractorType; document: string; legalName: string; proofs: VerificationProofs }

export const userService = {
  get(id: string | undefined | null): User | undefined {
    return db.users.get(id);
  },
  list(): readonly User[] {
    return db.users.all();
  },
  /** Nome público: contratantes podem usar o nome da empresa. */
  displayName(userId: string | null | undefined, role?: UserRole): string {
    if (!userId) return 'Sistema';
    const u = db.users.get(userId);
    if (!u) return 'Usuário removido';
    if (u.status === 'deleted') return 'Usuário removido';
    if (role === 'contractor') {
      const cp = db.contractorProfiles.find((p) => p.userId === userId);
      if (cp?.displayName) return cp.displayName;
    }
    return u.name;
  },
  photo(userId: string, role?: UserRole): string | undefined {
    if (role === 'contractor') return db.contractorProfiles.find((p) => p.userId === userId)?.photo;
    if (role === 'freelancer') return db.freelancerProfiles.find((p) => p.userId === userId)?.photo;
    return db.freelancerProfiles.find((p) => p.userId === userId)?.photo ?? db.contractorProfiles.find((p) => p.userId === userId)?.photo;
  },

  getFreelancerProfile(userId: string): FreelancerProfile | undefined {
    return db.freelancerProfiles.find((p) => p.userId === userId);
  },
  getContractorProfile(userId: string): ContractorProfile | undefined {
    return db.contractorProfiles.find((p) => p.userId === userId);
  },
  ensureFreelancerProfile(userId: string): FreelancerProfile {
    const cur = this.getFreelancerProfile(userId);
    if (cur) return cur;
    const u = db.users.get(userId);
    return db.freelancerProfiles.create({
      userId, verification: 'unsubmitted', headline: '', description: '', city: '', state: '', phone: u?.phone ?? '', skills: [], experiences: [],
      education: [], availability: [], availabilityNote: '', categories: [], rateType: 'daily', portfolio: [], documents: [],
    });
  },
  ensureContractorProfile(userId: string): ContractorProfile {
    const cur = this.getContractorProfile(userId);
    if (cur) return cur;
    const u = db.users.get(userId);
    return db.contractorProfiles.create({
      userId, type: 'pf', displayName: u?.name ?? '', description: '', segment: '', city: '', state: '', phone: u?.phone ?? '', verification: 'unsubmitted',
    });
  },

  /** Perfis criados antes da verificação (campo ausente) são tratados como aprovados. */
  verificationOf(cp?: ContractorProfile): VerificationStatus {
    if (!cp) return 'unsubmitted';
    return cp.verification ?? 'approved';
  },
  isVerifiedContractor(userId: string): boolean {
    return this.verificationOf(this.getContractorProfile(userId)) === 'approved';
  },
  /** Erros de campo da verificação (CPF/CNPJ com dígitos válidos, documento único, provas obrigatórias). */
  verificationErrors(input: VerificationInput, userId?: string): Record<string, string> {
    const errors: Record<string, string> = {};
    const digits = onlyDigits(input.document);
    if (input.type === 'pj') {
      if (!isCnpj(digits)) errors.document = 'CNPJ inválido. Confira os 14 dígitos.';
      if (input.legalName.trim().length < 3) errors.legalName = 'Informe a razão social.';
      if (!input.proofs.companyDoc) errors.companyDoc = 'Envie o cartão CNPJ ou o contrato social.';
    } else if (!isCpf(digits)) errors.document = 'CPF inválido. Confira os 11 dígitos.';
    if (!input.proofs.idDoc) errors.idDoc = 'Envie a foto do documento oficial com foto (RG ou CNH).';
    if (!input.proofs.selfie) errors.selfie = 'Envie a selfie segurando o documento.';
    if (!errors.document && (db.contractorProfiles.some((p) => p.userId !== userId && p.document === digits) || db.freelancerProfiles.some((p) => p.userId !== userId && p.document === digits))) {
      errors.document = input.type === 'pj' ? 'Este CNPJ já está cadastrado em outra conta.' : 'Este CPF já está cadastrado em outra conta.';
    }
    return errors;
  },
  verificationOfFreelancer(fp?: FreelancerProfile): VerificationStatus {
    if (!fp) return 'unsubmitted';
    return fp.verification ?? 'approved';
  },
  isVerifiedFreelancer(userId: string): boolean {
    return this.verificationOfFreelancer(this.getFreelancerProfile(userId)) === 'approved';
  },
  submitFreelancerVerification(userId: string, input: { document: string; proofs: VerificationProofs }): FreelancerProfile {
    const fp = this.ensureFreelancerProfile(userId);
    const st = this.verificationOfFreelancer(fp);
    assert(st === 'unsubmitted' || st === 'rejected', st === 'pending' ? 'Seu cadastro já está em análise.' : 'Seu cadastro já foi aprovado.');
    const u = db.users.get(userId);
    const full = { type: 'pf' as const, document: input.document, legalName: u?.name ?? '', proofs: input.proofs };
    const errors = this.verificationErrors(full, userId);
    if (Object.keys(errors).length) throw new AppError('Revise os campos destacados.', errors);
    const updated = db.freelancerProfiles.update(fp.id, {
      document: onlyDigits(input.document), legalName: full.legalName, proofs: input.proofs,
      verification: 'pending', submittedAt: new Date().toISOString(), reviewedAt: undefined, verificationNote: undefined,
    });
    notificationService.notifyAdmins('verificacao', 'Nova verificação de freelancer', `${u?.name ?? 'Um freelancer'} enviou documentos para análise.`, '/admin/verificacoes');
    notificationService.notify(userId, 'verificacao', 'Cadastro em análise', 'Recebemos seus documentos. Você poderá se candidatar às vagas assim que a administração aprovar.', '/curriculo');
    return updated;
  },

  /** Envia (ou reenvia, após rejeição) os dados para análise do administrador. */
  submitVerification(userId: string, input: VerificationInput): ContractorProfile {
    const cp = this.ensureContractorProfile(userId);
    const st = this.verificationOf(cp);
    assert(st === 'unsubmitted' || st === 'rejected', st === 'pending' ? 'Seu cadastro já está em análise.' : 'Seu cadastro já foi aprovado.');
    const errors = this.verificationErrors(input, userId);
    if (Object.keys(errors).length) throw new AppError('Revise os campos destacados.', errors);
    const updated = db.contractorProfiles.update(cp.id, {
      type: input.type, document: onlyDigits(input.document), legalName: input.legalName.trim(), proofs: input.proofs,
      displayName: cp.displayName.trim().length >= 2 ? cp.displayName : input.legalName.trim(),
      verification: 'pending', submittedAt: new Date().toISOString(), reviewedAt: undefined, verificationNote: undefined,
    });
    notificationService.notifyAdmins('verificacao', 'Nova verificação de contratante', `${updated.displayName} enviou documentos para análise.`, '/admin/verificacoes');
    notificationService.notify(userId, 'verificacao', 'Cadastro em análise', 'Recebemos seus documentos. Você poderá publicar vagas assim que a administração aprovar.', '/perfil-contratante');
    return updated;
  },

  saveFreelancerProfile(userId: string, data: Omit<FreelancerProfile, 'id' | 'userId' | 'createdAt' | 'updatedAt' | 'documents'>): FreelancerProfile {
    const errors: Record<string, string> = {};
    if (data.description.trim().length < 20) errors.description = 'Descreva seu perfil profissional com ao menos 20 caracteres.';
    if (!data.city.trim()) errors.city = 'Informe a cidade.';
    if (!data.state) errors.state = 'Selecione o estado.';
    if (data.phone && !isPhone(data.phone)) errors.phone = 'Telefone inválido.';
    if (!data.categories.length) errors.categories = 'Escolha ao menos uma categoria de serviço.';
    if (!data.skills.length) errors.skills = 'Informe ao menos uma habilidade.';
    if (data.rate !== undefined && (isNaN(data.rate) || data.rate < 0)) errors.rate = 'Valor inválido.';
    if (Object.keys(errors).length) throw new AppError('Revise os campos destacados.', errors);
    const cur = this.ensureFreelancerProfile(userId);
    // somente campos editáveis do currículo: verificação, documentos e identidade nunca vêm do corpo da requisição
    const { headline, description, city, state, phone, skills, experiences, education, availability, availabilityNote, categories, rate, rateType, portfolio, photo } = data;
    return db.freelancerProfiles.update(cur.id, { headline, description, city, state, phone, skills, experiences, education, availability, availabilityNote, categories, rate, rateType, portfolio, photo });
  },
  saveContractorProfile(userId: string, data: Omit<ContractorProfile, 'id' | 'userId' | 'createdAt' | 'updatedAt'>): ContractorProfile {
    const errors: Record<string, string> = {};
    if (data.displayName.trim().length < 2) errors.displayName = 'Informe o nome ou a razão social.';
    if (!data.city.trim()) errors.city = 'Informe a cidade.';
    if (!data.state) errors.state = 'Selecione o estado.';
    if (data.phone && !isPhone(data.phone)) errors.phone = 'Telefone inválido.';
    if (Object.keys(errors).length) throw new AppError('Revise os campos destacados.', errors);
    const cur = this.ensureContractorProfile(userId);
    // tipo, documento e razão social só mudam por meio da verificação
    const { displayName, photo, description, segment, city, state, phone } = data;
    return db.contractorProfiles.update(cur.id, { displayName, photo, description, segment, city, state, phone });
  },

  addDocument(userId: string, doc: Omit<StoredDocument, 'id' | 'uploadedAt'>): void {
    assert(DOC_MIMES.includes(doc.mime), 'Formato não permitido. Envie PDF, JPG, JPEG ou PNG.');
    assert(doc.size <= MAX_DOC_BYTES, 'O arquivo excede o limite de 5 MB.');
    const p = this.ensureFreelancerProfile(userId);
    const id = `doc_${Math.random().toString(36).slice(2, 10)}`;
    db.freelancerProfiles.update(p.id, { documents: [...p.documents, { ...doc, id, uploadedAt: new Date().toISOString() }] });
  },
  removeDocument(userId: string, docId: string): void {
    const p = this.ensureFreelancerProfile(userId);
    db.freelancerProfiles.update(p.id, { documents: p.documents.filter((d) => d.id !== docId) });
  },

  /**
   * Dados pessoais (telefone, documentos) só são visíveis ao próprio usuário, ao ADM
   * e a quem tem relação direta (candidatura/negociação/contrato) — RN44/RN46.
   */
  canViewPrivate(viewerId: string | undefined, targetId: string): boolean {
    if (!viewerId) return false;
    if (viewerId === targetId) return true;
    const viewer = db.users.get(viewerId);
    if (viewer?.kind === 'admin') return true;
    const myJobIds = new Set(db.jobs.filter((j) => j.contractorId === viewerId).map((j) => j.id));
    const asContractor = db.applications.some(
      (a) => a.freelancerId === targetId && myJobIds.has(a.jobId) && a.status === 'aceita',
    );
    const asFreelancer = db.applications.some((a) => {
      if (a.freelancerId !== viewerId || a.status !== 'aceita') return false;
      return db.jobs.get(a.jobId)?.contractorId === targetId;
    });
    return asContractor || asFreelancer;
  },

  profileCompleteness(p?: FreelancerProfile): number {
    if (!p) return 0;
    const checks = [!!p.photo, p.headline.length > 0, p.description.length >= 20, !!p.city, p.skills.length > 0, p.experiences.length > 0, p.education.length > 0, p.categories.length > 0, p.availability.length > 0, p.rate !== undefined];
    return Math.round((checks.filter(Boolean).length / checks.length) * 100);
  },
};
