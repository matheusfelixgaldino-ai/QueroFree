import { db } from './db';
import { AppError, assert } from './errors';
import { notificationService } from './notificationService';
import { userService } from './userService';
import { jobService } from './jobService';
import { hashPassword, randomSalt } from '../utils/hash';
import { ageFromBirth } from '../utils/date';
import { isDateStr, isEmail, isPhone, passwordIssue } from '../utils/validation';
import { nowIso, uid } from '../utils/id';
import { ACTIVE_CONTRACT_STATUSES } from '../data/constants';
import { readValue, writeValue, removeValue, KEYS } from './storage';
import type { ContractorType, User, UserRole, VerificationProofs } from '../types';

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
  birthDate: string;
  phone: string;
  roles: UserRole[];
  consent: boolean;
}

export interface RegisterContractorInput extends Omit<RegisterInput, 'roles'> {
  type: ContractorType;
  document: string;
  legalName: string; // razão social (empresa); ignorado para pessoa física (usa o nome civil)
  tradeName?: string; // nome fantasia / nome de exibição
  city: string;
  state: string;
  proofs: VerificationProofs;
}

const sleep = (ms: number) => ((globalThis as { __QF_SERVER__?: boolean }).__QF_SERVER__ ? Promise.resolve() : new Promise((r) => setTimeout(r, ms)));
const norm = (e: string) => e.trim().toLowerCase();

/** Status efetivo: suspensão vencida volta a valer como ativo. */
export function effectiveStatus(u: User): User['status'] {
  if (u.status === 'suspended' && u.suspendedUntil && new Date(u.suspendedUntil) <= new Date()) return 'active';
  return u.status;
}

export const authService = {
  registerErrors(input: RegisterInput): Record<string, string> {
    const errors: Record<string, string> = {};
    if (input.name.trim().split(/\s+/).length < 2 || input.name.trim().length < 5) errors.name = 'Informe seu nome completo.';
    if (!isEmail(input.email)) errors.email = 'E-mail inválido.';
    const pw = passwordIssue(input.password);
    if (pw) errors.password = pw;
    if (!isDateStr(input.birthDate)) errors.birthDate = 'Informe a data de nascimento.';
    else if (ageFromBirth(input.birthDate) < 18) errors.birthDate = 'O cadastro é permitido somente para maiores de 18 anos.';
    if (!isPhone(input.phone)) errors.phone = 'Informe um telefone com DDD.';
    if (!input.roles.length) errors.roles = 'Escolha ao menos um tipo de perfil.';
    if (!input.consent) errors.consent = 'É necessário aceitar os termos e a política de privacidade.';
    if (!errors.email && db.users.find((u) => norm(u.email) === norm(input.email))) errors.email = 'Este e-mail já está cadastrado.';
    return errors;
  },

  createUser(input: RegisterInput): User {
    const salt = randomSalt();
    const user = db.users.create({
      kind: 'user',
      name: input.name.trim().replace(/\s+/g, ' '),
      email: norm(input.email),
      passwordSalt: salt,
      passwordHash: hashPassword(input.password, salt),
      birthDate: input.birthDate,
      phone: input.phone,
      roles: input.roles,
      status: 'active',
      emailVerified: false,
      consentLgpdAt: nowIso(),
    });
    if (input.roles.includes('freelancer')) userService.ensureFreelancerProfile(user.id);
    if (input.roles.includes('contractor')) userService.ensureContractorProfile(user.id);
    notificationService.notify(user.id, 'conta', 'Bem-vindo(a) ao QueroFree!', 'Complete seu perfil para aparecer melhor para quem contrata.', input.roles.includes('freelancer') ? '/curriculo/editar' : '/perfil-contratante');
    this.createSession(user.id);
    return user;
  },

  async register(input: RegisterInput): Promise<User> {
    await sleep(350);
    const errors = this.registerErrors(input);
    if (Object.keys(errors).length) throw new AppError('Revise os campos destacados.', errors);
    return this.createUser(input);
  },

  /** Cadastro de contratante: exige CPF/CNPJ válido e provas de identidade; a conta nasce "em análise". */
  async registerContractor(input: RegisterContractorInput): Promise<User> {
    await sleep(350);
    const roles: UserRole[] = ['contractor'];
    const base: RegisterInput = { name: input.name, email: input.email, password: input.password, birthDate: input.birthDate, phone: input.phone, roles, consent: input.consent };
    const legalName = input.type === 'pf' ? input.name.trim().replace(/\s+/g, ' ') : input.legalName;
    const errors = { ...this.registerErrors(base), ...userService.verificationErrors({ type: input.type, document: input.document, legalName, proofs: input.proofs }) };
    if (!input.city.trim()) errors.city = 'Informe a cidade.';
    if (!input.state) errors.state = 'Selecione o estado.';
    if (Object.keys(errors).length) throw new AppError('Revise os campos destacados.', errors);
    const user = this.createUser(base);
    const cp = userService.ensureContractorProfile(user.id);
    db.contractorProfiles.update(cp.id, { type: input.type, city: input.city.trim(), state: input.state, phone: input.phone, displayName: (input.tradeName?.trim() || legalName) });
    userService.submitVerification(user.id, { type: input.type, document: input.document, legalName, proofs: input.proofs });
    return db.users.get(user.id)!;
  },

  async login(email: string, password: string): Promise<User> {
    await sleep(350);
    const user = db.users.find((u) => norm(u.email) === norm(email));
    if (!user || user.status === 'deleted' || user.passwordHash !== hashPassword(password, user.passwordSalt)) {
      throw new AppError('E-mail ou senha incorretos.');
    }
    const status = effectiveStatus(user);
    if (status === 'blocked') throw new AppError('Esta conta está bloqueada. Entre em contato com o suporte da plataforma.');
    if (status === 'suspended') {
      const until = user.suspendedUntil ? new Date(user.suspendedUntil).toLocaleDateString('pt-BR') : '';
      throw new AppError(`Conta suspensa${until ? ` até ${until}` : ''}.`);
    }
    if (user.status === 'suspended') db.users.update(user.id, { status: 'active', suspendedUntil: undefined, statusReason: undefined });
    this.createSession(user.id);
    return db.users.get(user.id)!;
  },

  createSession(userId: string): void {
    db.sessions.replaceAll([]);
    db.sessions.create({ userId });
  },
  logout(): void {
    db.sessions.replaceAll([]);
    removeValue(KEYS.activeRole);
  },
  /** Usuário da sessão atual (nulo se bloqueado, suspenso ou removido). Função pura. */
  getSessionUser(): User | null {
    const s = db.sessions.all()[0];
    if (!s) return null;
    const u = db.users.get(s.userId);
    if (!u || effectiveStatus(u) !== 'active') return null;
    return u;
  },

  /** Recuperação de senha simulada: gera link temporário e de uso único (exibido na tela, pois não há e-mail real). */
  requestPasswordReset(email: string): { token: string } | null {
    assert(isEmail(email), 'Informe um e-mail válido.');
    const user = db.users.find((u) => norm(u.email) === norm(email) && u.status !== 'deleted');
    if (!user || user.kind === 'admin') return null;
    db.resetTokens.removeWhere((t) => t.userId === user.id);
    const token = uid('tk') + Math.random().toString(36).slice(2, 8);
    db.resetTokens.create({ userId: user.id, token, expiresAt: new Date(Date.now() + 30 * 60000).toISOString() });
    return { token };
  },
  validateResetToken(token: string): boolean {
    const t = db.resetTokens.find((x) => x.token === token);
    return !!t && !t.usedAt && new Date(t.expiresAt) > new Date();
  },
  async resetPassword(token: string, newPassword: string): Promise<void> {
    await sleep(300);
    const t = db.resetTokens.find((x) => x.token === token);
    if (!t || t.usedAt || new Date(t.expiresAt) <= new Date()) throw new AppError('Link inválido ou expirado. Solicite um novo.');
    const pw = passwordIssue(newPassword);
    if (pw) throw new AppError(pw, { password: pw });
    const salt = randomSalt();
    db.users.update(t.userId, { passwordSalt: salt, passwordHash: hashPassword(newPassword, salt) });
    db.resetTokens.update(t.id, { usedAt: nowIso() });
  },
  changePassword(userId: string, current: string, next: string): void {
    const u = db.users.get(userId);
    assert(u, 'Usuário não encontrado.');
    if (u.passwordHash !== hashPassword(current, u.passwordSalt)) throw new AppError('A senha atual está incorreta.', { current: 'Senha atual incorreta.' });
    const pw = passwordIssue(next);
    if (pw) throw new AppError(pw, { next: pw });
    const salt = randomSalt();
    db.users.update(userId, { passwordSalt: salt, passwordHash: hashPassword(next, salt) });
  },

  updateAccount(userId: string, data: { name: string; phone: string }): void {
    const errors: Record<string, string> = {};
    if (data.name.trim().length < 5) errors.name = 'Informe seu nome completo.';
    if (!isPhone(data.phone)) errors.phone = 'Telefone inválido.';
    if (Object.keys(errors).length) throw new AppError('Revise os campos destacados.', errors);
    db.users.update(userId, { name: data.name.trim(), phone: data.phone });
  },
  /** Habilita o segundo perfil (freelancer + contratante) nas configurações. */
  enableRole(userId: string, role: UserRole): void {
    const u = db.users.get(userId);
    assert(u && u.kind === 'user', 'Usuário não encontrado.');
    if (u.roles.includes(role)) return;
    db.users.update(userId, { roles: [...u.roles, role] });
    if (role === 'freelancer') userService.ensureFreelancerProfile(userId);
    else userService.ensureContractorProfile(userId);
  },
  verifyEmail(userId: string): void {
    db.users.update(userId, { emailVerified: true });
  },

  /** RN62: anonimiza dados pessoais, preserva contratos/negociações/avaliações e impede novo login. */
  deleteAccount(userId: string, password: string): void {
    const u = db.users.get(userId);
    assert(u && u.kind === 'user', 'Usuário não encontrado.');
    if (u.passwordHash !== hashPassword(password, u.passwordSalt)) throw new AppError('Senha incorreta.', { password: 'Senha incorreta.' });
    const active = db.contracts.some((c) => (c.freelancerId === userId || c.contractorId === userId) && ACTIVE_CONTRACT_STATUSES.includes(c.status));
    assert(!active, 'Você possui contratos agendados ou em andamento. Conclua ou cancele-os antes de excluir a conta.');
    db.jobs.filter((j) => j.contractorId === userId && ['aberta', 'pausada', 'em_negociacao'].includes(j.status)).forEach((j) => {
      db.jobs.update(j.id, { status: 'cancelada' });
      jobService.closeRelated(j, 'cancelada');
    });
    db.applications.filter((a) => a.freelancerId === userId && (a.status === 'enviada' || a.status === 'aceita')).forEach((a) => db.applications.update(a.id, { status: 'cancelada' }));
    db.negotiations.filter((n) => (n.freelancerId === userId || n.contractorId === userId) && (n.status === 'aguardando_resposta' || n.status === 'em_negociacao'))
      .forEach((n) => db.negotiations.update(n.id, { status: 'encerrada', closedReason: 'Conta excluída por uma das partes' }));
    const fp = userService.getFreelancerProfile(userId);
    if (fp) db.freelancerProfiles.update(fp.id, { photo: undefined, headline: '', description: '', skills: [], experiences: [], education: [], portfolio: [], documents: [], phone: '', availabilityNote: '' });
    const cp = userService.getContractorProfile(userId);
    if (cp) db.contractorProfiles.update(cp.id, { photo: undefined, displayName: 'Usuário removido', description: '', phone: '' });
    db.notifications.removeWhere((n) => n.userId === userId);
    db.cards.removeWhere((c) => c.userId === userId);
    db.users.update(userId, {
      name: 'Usuário removido', email: `removido+${userId}@querofree.invalid`, phone: '', birthDate: '1900-01-01',
      status: 'deleted', deletedAt: nowIso(), emailVerified: false,
    });
    this.logout();
  },

  getActiveRolePref(): UserRole | 'admin' | null {
    return readValue<UserRole | 'admin' | null>(KEYS.activeRole, null);
  },
  setActiveRolePref(role: UserRole | 'admin'): void {
    writeValue(KEYS.activeRole, role);
  },
};
