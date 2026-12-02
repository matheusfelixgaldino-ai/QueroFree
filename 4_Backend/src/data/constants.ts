import type {
  ApplicationStatus, AvailabilityKey, ContractStatus, FeeStatus, CriterionKey, JobStatus, NegotiationStatus,
  PaymentMethod, ProposalStatus, ReportReason, ReportStatus, ReportTargetType, ValueUnit,
} from '../types';

export const CATEGORIES = [
  'Garçom / Garçonete',
  'Auxiliar de cozinha',
  'Entregador',
  'Recepcionista de eventos',
  'Montagem de eventos',
  'Carga e descarga',
  'Auxiliar de logística',
  'Limpeza e conservação',
  'Promotor de vendas',
  'Tecnologia',
  'Design',
  'Marketing',
  'Administração',
  'Outros',
];

export const STATES = ['AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO'];

export const JOB_STATUS: Record<JobStatus, { label: string; tone: Tone }> = {
  aberta: { label: 'Aberta', tone: 'ok' },
  pausada: { label: 'Pausada', tone: 'warn' },
  em_negociacao: { label: 'Em negociação', tone: 'brand' },
  preenchida: { label: 'Preenchida', tone: 'ink' },
  cancelada: { label: 'Cancelada', tone: 'danger' },
  encerrada: { label: 'Encerrada', tone: 'muted' },
};
export const APPLICATION_STATUS: Record<ApplicationStatus, { label: string; tone: Tone }> = {
  enviada: { label: 'Enviada', tone: 'brand' },
  aceita: { label: 'Aceita', tone: 'ok' },
  rejeitada: { label: 'Rejeitada', tone: 'danger' },
  cancelada: { label: 'Cancelada', tone: 'muted' },
};
export const NEGOTIATION_STATUS: Record<NegotiationStatus, { label: string; tone: Tone }> = {
  aguardando_resposta: { label: 'Aguardando resposta', tone: 'warn' },
  em_negociacao: { label: 'Em negociação', tone: 'brand' },
  aceita: { label: 'Aceita', tone: 'ok' },
  recusada: { label: 'Recusada', tone: 'danger' },
  encerrada: { label: 'Encerrada', tone: 'muted' },
};
export const PROPOSAL_STATUS: Record<ProposalStatus, { label: string; tone: Tone }> = {
  pendente: { label: 'Aguardando resposta', tone: 'warn' },
  aceita: { label: 'Aceita', tone: 'ok' },
  recusada: { label: 'Recusada', tone: 'danger' },
  substituida: { label: 'Contraproposta enviada', tone: 'muted' },
  encerrada: { label: 'Encerrada', tone: 'muted' },
};
export const CONTRACT_STATUS: Record<ContractStatus, { label: string; tone: Tone }> = {
  aguardando_taxas: { label: 'Aguardando taxas', tone: 'warn' },
  agendado: { label: 'Agendado', tone: 'brand' },
  em_andamento: { label: 'Em andamento', tone: 'warn' },
  concluido: { label: 'Concluído', tone: 'ok' },
  cancelado: { label: 'Cancelado', tone: 'danger' },
};
export const FEE_STATUS: Record<FeeStatus, { label: string; tone: Tone }> = {
  pendente: { label: 'Pendente', tone: 'warn' },
  em_analise: { label: 'Aguardando Pix', tone: 'brand' },
  paga: { label: 'Paga', tone: 'ok' },
  isenta: { label: 'Isenta', tone: 'muted' },
  reembolsada: { label: 'Reembolsada', tone: 'ink' },
};
export const REPORT_STATUS: Record<ReportStatus, { label: string; tone: Tone }> = {
  pendente: { label: 'Pendente', tone: 'warn' },
  em_analise: { label: 'Em análise', tone: 'brand' },
  procedente: { label: 'Procedente', tone: 'danger' },
  improcedente: { label: 'Improcedente', tone: 'muted' },
};
export const REPORT_REASON: Record<ReportReason, string> = {
  fraude: 'Fraude ou golpe',
  conteudo_improprio: 'Conteúdo impróprio',
  assedio: 'Assédio ou ofensas',
  informacao_falsa: 'Informação falsa',
  nao_pagamento: 'Não pagamento',
  nao_comparecimento: 'Não comparecimento',
  outro: 'Outro motivo',
};
export const REPORT_TARGET: Record<ReportTargetType, string> = { user: 'Usuário', job: 'Vaga', review: 'Avaliação' };
export const PAYMENT_METHOD: Record<PaymentMethod, string> = {
  pix: 'Pix', dinheiro: 'Dinheiro', transferencia: 'Transferência bancária', cartao: 'Cartão / link de pagamento',
};
export const VALUE_UNIT: Record<ValueUnit, string> = { diaria: 'por diária', servico: 'por serviço', hora: 'por hora' };
export const AVAILABILITY: Record<AvailabilityKey, string> = {
  weekdays: 'Dias úteis', weekends: 'Fins de semana', nights: 'Período noturno', holidays: 'Feriados', immediate: 'Disponível de imediato',
};
export const CRITERIA: Record<CriterionKey, string> = {
  pontualidade: 'Pontualidade',
  qualidade: 'Qualidade do trabalho',
  comunicacao: 'Comunicação',
  organizacao: 'Organização',
  cumprimento: 'Cumprimento do combinado',
  pagamento: 'Pagamento',
};
export const CRITERIA_FREELANCER: CriterionKey[] = ['pontualidade', 'qualidade', 'comunicacao', 'organizacao', 'cumprimento'];
export const CRITERIA_CONTRACTOR: CriterionKey[] = ['pontualidade', 'qualidade', 'comunicacao', 'organizacao', 'cumprimento', 'pagamento'];

export type Tone = 'ok' | 'warn' | 'danger' | 'brand' | 'ink' | 'muted';

export const OPEN_FOR_APPLICATIONS: JobStatus[] = ['aberta', 'em_negociacao'];

export const ADMIN_EMAIL = 'admin@querofree.com';
export const DEMO_PASSWORD = 'Demo@123';
export const ADMIN_PASSWORD = 'Admin@123';
export const MAX_DOC_BYTES = 5 * 1024 * 1024;
export const DOC_MIMES = ['application/pdf', 'image/jpeg', 'image/png'];

/** Taxa de serviço da plataforma sobre o valor acordado de cada contrato (receita do QueroFree). Paga pelo freelancer, descontada do valor acordado. */
export const CONTRACTOR_FEE_RATE = 0.05;
export const FREELANCER_FEE_RATE = 0.05;
export const PLATFORM_FEE_RATE = CONTRACTOR_FEE_RATE + FREELANCER_FEE_RATE;
export const PLATFORM_FEE_LABEL = '10%';
/** Os primeiros contratos efetivados do freelancer não pagam taxa. */
export const FREELANCER_FREE_CONTRACTS = 3;
/** Plano mensal: liberado ao contratante após esta quantidade de contratos efetivados. */
export const PLAN_UNLOCK_CONTRACTS = 10;
export const PLAN_PRICE_FIRST = 50; // 1º mês (cortesia de R$ 70 sobre o valor cheio)
export const PLAN_PRICE = 120; // mensalidade a partir do 2º mês
export const PLAN_DAYS = 30;
/** Arrependimento: o plano pode ser cancelado com reembolso integral até este prazo após a primeira cobrança. */
export const PLAN_REFUND_DAYS = 7;
/** Limites do contratante: plano gratuito (só a sua cidade/estado) x plano mensal (qualquer região). */
export const FREE_MAX_ACTIVE_JOBS = 5;
export const PLAN_MAX_ACTIVE_JOBS = 50;
export const PIX_KEY_DEMO = 'pagamentos@querofree.com';
/** Contratos em curso (inclui os que aguardam a quitação das taxas). */
export const ACTIVE_CONTRACT_STATUSES: ContractStatus[] = ['aguardando_taxas', 'agendado', 'em_andamento'];
/** Contratos efetivados: taxas quitadas e não cancelados. */
export const EFFECTIVE_CONTRACT_STATUSES: ContractStatus[] = ['agendado', 'em_andamento', 'concluido'];
