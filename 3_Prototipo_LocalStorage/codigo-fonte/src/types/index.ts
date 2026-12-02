// Tipos de todas as entidades do QueroFree.
// Preparados para uma futura API: cada entidade tem id, createdAt e updatedAt (ISO 8601).

export interface BaseEntity {
  id: string;
  createdAt: string;
  updatedAt: string;
}

export type UserRole = 'freelancer' | 'contractor';
export type AccountKind = 'user' | 'admin';
export type AccountStatus = 'active' | 'suspended' | 'blocked' | 'deleted';

export interface User extends BaseEntity {
  kind: AccountKind;
  name: string;
  email: string;
  passwordHash: string;
  passwordSalt: string;
  birthDate: string; // yyyy-mm-dd
  phone: string;
  roles: UserRole[]; // vazio para o ADM
  status: AccountStatus;
  suspendedUntil?: string;
  statusReason?: string;
  emailVerified: boolean;
  consentLgpdAt: string;
  deletedAt?: string;
}

export interface Session {
  id: string;
  userId: string;
  createdAt: string;
  updatedAt: string;
}

export interface PasswordResetToken extends BaseEntity {
  userId: string;
  token: string;
  expiresAt: string;
  usedAt?: string;
}

export type AvailabilityKey = 'weekdays' | 'weekends' | 'nights' | 'holidays' | 'immediate';

export interface Experience {
  id: string;
  role: string;
  company: string;
  period: string;
  description: string;
}

export interface Education {
  id: string;
  course: string;
  institution: string;
  year: string;
}

export interface PortfolioItem {
  id: string;
  title: string;
  url: string;
  description: string;
}

export interface StoredDocument {
  id: string;
  name: string;
  mime: string;
  size: number;
  dataUrl: string;
  uploadedAt: string;
}

export type RateType = 'daily' | 'service';

export interface FreelancerProfile extends BaseEntity {
  userId: string;
  /** Verificação de identidade (CPF, documento e selfie). Perfis anteriores ao recurso valem como aprovados. */
  verification?: VerificationStatus;
  verificationNote?: string;
  document?: string;
  legalName?: string;
  submittedAt?: string;
  reviewedAt?: string;
  proofs?: VerificationProofs;
  photo?: string;
  headline: string;
  description: string;
  city: string;
  state: string;
  phone: string;
  skills: string[];
  experiences: Experience[];
  education: Education[];
  availability: AvailabilityKey[];
  availabilityNote: string;
  categories: string[];
  rate?: number;
  rateType: RateType;
  portfolio: PortfolioItem[];
  documents: StoredDocument[];
}

export type ContractorType = 'pf' | 'pj';

export type VerificationStatus = 'unsubmitted' | 'pending' | 'approved' | 'rejected';
export interface VerificationProofs {
  idDoc?: StoredDocument; // documento oficial com foto do responsável
  selfie?: StoredDocument; // selfie segurando o documento
  companyDoc?: StoredDocument; // cartão CNPJ / contrato social (empresas)
}

export interface PlanPayment { at: string; amount: number; refundedAt?: string }
export interface ContractorPlan {
  /** ativo = renova automaticamente; cancelado = sem renovação, vale até expiresAt (ou encerrado na hora, se reembolsado). */
  status: 'ativo' | 'cancelado';
  startedAt: string;
  expiresAt: string;
  cardLast4: string;
  payments: PlanPayment[];
}

export interface ContractorProfile extends BaseEntity {
  userId: string;
  /** Verificação de identidade. Perfis anteriores a este recurso (campo ausente) valem como aprovados. */
  verification?: VerificationStatus;
  verificationNote?: string;
  document?: string; // CPF ou CNPJ, só dígitos
  legalName?: string; // razão social (empresa) ou nome civil (pessoa física)
  submittedAt?: string;
  reviewedAt?: string;
  proofs?: VerificationProofs;
  type: ContractorType;
  /** Plano mensal (benefício de alcance: mais regiões e mais vagas ativas; isenta a taxa de 5% do contratante). */
  plan?: ContractorPlan;
  displayName: string;
  photo?: string;
  description: string;
  segment: string;
  city: string;
  state: string;
  phone: string;
}

export type JobStatus = 'aberta' | 'pausada' | 'em_negociacao' | 'preenchida' | 'cancelada' | 'encerrada';
export type PaymentMethod = 'pix' | 'dinheiro' | 'transferencia' | 'cartao';
export type ValueUnit = 'diaria' | 'servico' | 'hora';

export interface Job extends BaseEntity {
  contractorId: string;
  title: string;
  description: string;
  category: string;
  date: string; // yyyy-mm-dd
  startTime: string; // HH:mm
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
  status: JobStatus;
}

export type ApplicationStatus = 'enviada' | 'aceita' | 'rejeitada' | 'cancelada';

export interface Application extends BaseEntity {
  jobId: string;
  freelancerId: string;
  message: string;
  status: ApplicationStatus;
}

export type NegotiationStatus = 'aguardando_resposta' | 'em_negociacao' | 'aceita' | 'recusada' | 'encerrada';

export interface Negotiation extends BaseEntity {
  jobId: string;
  applicationId: string;
  contractorId: string;
  freelancerId: string;
  status: NegotiationStatus;
  closedReason?: string;
}

export type ProposalStatus = 'pendente' | 'aceita' | 'recusada' | 'substituida' | 'encerrada';

// Conteúdo da proposta é imutável; apenas o status evolui.
export interface Proposal extends BaseEntity {
  negotiationId: string;
  authorId: string;
  value: number;
  conditions: string;
  message: string;
  status: ProposalStatus;
  respondedAt?: string;
}

export interface Message extends BaseEntity {
  negotiationId: string;
  authorId: string | null; // null = mensagem do sistema
  kind: 'user' | 'system';
  text: string;
}

export type ContractStatus = 'aguardando_taxas' | 'agendado' | 'em_andamento' | 'concluido' | 'cancelado';

/** Situação da taxa de serviço de uma das partes: isenta (3 primeiros contratos do freelancer ou plano do contratante) ou cobrada. */
export type FeeStatus = 'pendente' | 'em_analise' | 'paga' | 'isenta' | 'reembolsada';
export type FeeExemption = 'primeiros_contratos' | 'plano';
export type FeeMethod = 'cartao' | 'pix';
export interface FeePart {
  rate: number;
  amount: number;
  status: FeeStatus;
  exemption?: FeeExemption;
  method?: FeeMethod;
  cardLast4?: string;
  acceptedTermsAt?: string; // aceite dos termos da taxa
  informedAt?: string; // cobrança Pix gerada (aguardando confirmação)
  paidAt?: string;
  refundedAt?: string;
  note?: string;
}

/** Cartão cadastrado somente para pagamento das taxas e do plano. Nunca guarda número completo nem CVV (isso é papel do provedor de pagamentos). */
export interface PaymentCard extends BaseEntity {
  userId: string;
  brand: string;
  last4: string;
  holder: string;
  expMonth: number;
  expYear: number;
}

export interface ContractHistoryEntry {
  status: ContractStatus;
  at: string;
  by: string | null;
  note?: string;
}

// Termos (valor, data, horário, local, pagamento, condições) são um retrato imutável do acordo.
export interface Contract extends BaseEntity {
  jobId: string;
  negotiationId: string;
  proposalId: string;
  contractorId: string;
  freelancerId: string;
  jobTitle: string;
  category: string;
  value: number;
  valueUnit: ValueUnit;
  /** Taxas congeladas na geração do contrato: 5% do contratante e 5% do freelancer (contratos anteriores usam o campo legado abaixo). */
  contractorFee?: FeePart;
  freelancerFee?: FeePart;
  /** Legado: taxa única de 10% paga pelo freelancer (contratos anteriores ao modelo 5% + 5%). */
  platformFeeRate?: number;
  platformFee?: number;
  freelancerNet?: number;
  date: string;
  startTime: string;
  endTime: string;
  location: string;
  paymentMethod: PaymentMethod;
  conditions: string;
  status: ContractStatus;
  contractorConfirmedAt?: string;
  freelancerConfirmedAt?: string;
  cancelledBy?: string;
  cancelReason?: string;
  cancelledAt?: string;
  history: ContractHistoryEntry[];
}

export type CriterionKey = 'pontualidade' | 'qualidade' | 'comunicacao' | 'organizacao' | 'cumprimento' | 'pagamento';
export type Ratings = Partial<Record<CriterionKey, number>>;

export interface Review extends BaseEntity {
  contractId: string;
  reviewerId: string;
  revieweeId: string;
  ratings: Ratings;
  score: number; // média simples dos critérios
  comment: string;
  status: 'visible' | 'removed';
}

export type ReportTargetType = 'user' | 'job' | 'review';
export type ReportStatus = 'pendente' | 'em_analise' | 'procedente' | 'improcedente';
export type ReportReason = 'fraude' | 'conteudo_improprio' | 'assedio' | 'informacao_falsa' | 'nao_pagamento' | 'nao_comparecimento' | 'outro';

export interface Report extends BaseEntity {
  reporterId: string;
  targetType: ReportTargetType;
  targetId: string;
  targetUserId: string; // usuário relacionado (para bloqueio)
  reason: ReportReason;
  description: string;
  status: ReportStatus;
  adminId?: string;
  adminNote?: string;
  resolvedAt?: string;
  actionTaken?: string;
}

export type NotificationType =
  | 'nova_candidatura'
  | 'candidatura_aceita'
  | 'candidatura_rejeitada'
  | 'nova_proposta'
  | 'nova_contraproposta'
  | 'negociacao_aceita'
  | 'negociacao_encerrada'
  | 'contrato_criado'
  | 'contrato_atualizado'
  | 'conclusao_solicitada'
  | 'servico_concluido'
  | 'servico_cancelado'
  | 'nova_avaliacao'
  | 'denuncia_atualizada'
  | 'nova_denuncia'
  | 'conta'
  | 'verificacao'
  | 'taxa'
  | 'plano'
  | 'nova_mensagem';

export interface AppNotification extends BaseEntity {
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  link?: string;
  read: boolean;
}
