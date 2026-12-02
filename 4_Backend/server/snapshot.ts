import { createHash } from 'node:crypto';
import { db } from '../src/services/db';
import { userService } from '../src/services/userService';
import type { ContractorProfile, FreelancerProfile, User } from '../src/types';

const stripSecrets = <T extends object>(u: T): Omit<T, 'passwordHash' | 'passwordSalt'> => {
  const { passwordHash: _h, passwordSalt: _s, ...rest } = u as T & { passwordHash?: string; passwordSalt?: string };
  return rest;
};

/** Visão pública de um usuário: sem e-mail, telefone e data de nascimento (RN44/RN46). */
function publicUser(u: User): Omit<User, 'passwordHash' | 'passwordSalt'> {
  return { ...stripSecrets(u), email: '', phone: '', birthDate: '', consentLgpdAt: '' };
}

/**
 * Dados que o cliente pode ver (o servidor decide; o navegador só guarda uma cópia para leitura).
 * Visitante: apenas informações públicas. Usuário: o que é seu ou de quem tem relação direta com ele. ADM: tudo.
 */
export function buildSnapshot(me: User | null) {
  const admin = me?.kind === 'admin';
  const meId = me?.id;
  const rel = (uid: string) => !!me && (admin || userService.canViewPrivate(meId, uid));

  const users = db.users.all().map((u) => (u.id === meId || admin ? stripSecrets(u) : rel(u.id) ? stripSecrets(u) : publicUser(u)));

  const freelancerProfiles = db.freelancerProfiles.all().map((p): FreelancerProfile => {
    if (p.userId === meId || admin) return p;
    const { proofs: _p, document: _d, ...rest } = p;
    return rel(p.userId) ? ({ ...rest } as FreelancerProfile) : ({ ...rest, documents: [], phone: '' } as FreelancerProfile);
  });
  const contractorProfiles = db.contractorProfiles.all().map((p): ContractorProfile => {
    if (p.userId === meId || admin) return p;
    const { proofs: _p, document: _d, ...rest } = p;
    const plan = rest.plan ? { ...rest.plan, payments: [] } : undefined;
    return { ...rest, plan, phone: rel(p.userId) ? p.phone : '' } as ContractorProfile;
  });

  const jobs = db.jobs.all();
  const myJobIds = new Set(jobs.filter((j) => j.contractorId === meId).map((j) => j.id));
  const applications = admin ? db.applications.all() : me ? db.applications.filter((a) => a.freelancerId === meId || myJobIds.has(a.jobId)) : [];
  const negotiations = admin ? db.negotiations.all() : me ? db.negotiations.filter((n) => n.contractorId === meId || n.freelancerId === meId) : [];
  const negIds = new Set(negotiations.map((n) => n.id));
  const proposals = db.proposals.filter((p) => negIds.has(p.negotiationId));
  const messages = db.messages.filter((m) => negIds.has(m.negotiationId));
  const contracts = admin ? db.contracts.all() : me ? db.contracts.filter((c) => c.contractorId === meId || c.freelancerId === meId) : [];
  const cards = me && !admin ? db.cards.filter((c) => c.userId === meId) : [];
  const reports = admin ? db.reports.all() : me ? db.reports.filter((r) => r.reporterId === meId) : [];
  const notifications = me ? db.notifications.filter((n) => n.userId === meId) : [];

  // Quantos contratos cada freelancer relacionado a mim já tem (isenção das taxas dos 3 primeiros contratos).
  const freelancerContracts: Record<string, number> = {};
  const ids = new Set<string>();
  contracts.forEach((c) => ids.add(c.freelancerId));
  negotiations.forEach((n) => ids.add(n.freelancerId));
  applications.forEach((a) => ids.add(a.freelancerId));
  db.freelancerProfiles.all().forEach((p) => ids.add(p.userId));
  ids.forEach((id) => { freelancerContracts[id] = db.contracts.filter((c) => c.freelancerId === id && c.status !== 'cancelado').length; });

  const data = {
    users, freelancerProfiles, contractorProfiles, jobs, applications, negotiations, proposals, messages,
    contracts, cards, reviews: db.reviews.all(), reports, notifications,
  };
  const body = { me: me ? stripSecrets(me) : null, data, hints: { freelancerContracts } };
  const v = createHash('sha1').update(JSON.stringify(body)).digest('hex').slice(0, 16);
  return { v, ...body };
}
