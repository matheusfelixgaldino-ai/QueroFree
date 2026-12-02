/**
 * Tabela única das rotas da API REST do QueroFree.
 * É usada pelo servidor (monta as rotas Express e valida o acesso) e pelo cliente
 * (monta a URL e o corpo de cada chamada), de modo que os dois lados nunca divergem.
 *
 * Cada rota chama um método da camada de serviços (regras de negócio) e informa de onde
 * vem cada argumento do método:
 *   'actor'    → usuário autenticado pelo token (o cliente nunca informa o ator; o servidor ignora IDs de ator enviados);
 *   'p:nome'   → parâmetro da URL;
 *   'b:nome'   → campo do corpo JSON;
 *   'body'     → corpo JSON inteiro.
 */
export type ArgSpec = 'actor' | 'body' | `p:${string}` | `b:${string}`;
export type Auth = 'public' | 'user' | 'admin';
export type Guard = 'notification-owner';

export interface RouteDef {
  name: string;
  http: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  path: string;
  svc: string;
  fn: string;
  args: ArgSpec[];
  auth: Auth;
  /** Sprint do Quadro de Sprints (documento, seção 10.6) a que a rota pertence. */
  sprint: number;
  summary: string;
  guard?: Guard;
}

const r = (name: string, http: RouteDef['http'], path: string, svc: string, fn: string, args: ArgSpec[], auth: Auth, sprint: number, summary: string, guard?: Guard): RouteDef =>
  ({ name, http, path, svc, fn, args, auth, sprint, summary, guard });

export const ROUTES: RouteDef[] = [
  // Sprint 1 – Cadastro, autenticação e perfis
  r('auth.register', 'POST', '/auth/register', 'authService', 'register', ['body'], 'public', 1, 'Cadastro de usuário (freelancer ou contratante PF)'),
  r('auth.registerContractor', 'POST', '/auth/register-contractor', 'authService', 'registerContractor', ['body'], 'public', 1, 'Cadastro de contratante com CPF/CNPJ e prova de existência'),
  r('auth.login', 'POST', '/auth/login', 'authService', 'login', ['b:email', 'b:password'], 'public', 1, 'Login; devolve o token de sessão'),
  r('auth.logout', 'POST', '/auth/logout', 'authService', 'logout', [], 'user', 1, 'Encerra a sessão (revoga o token)'),
  r('auth.requestPasswordReset', 'POST', '/auth/password-reset', 'authService', 'requestPasswordReset', ['b:email'], 'public', 1, 'Solicita a recuperação de senha'),
  r('auth.validateResetToken', 'POST', '/auth/password-reset/validate', 'authService', 'validateResetToken', ['b:token'], 'public', 1, 'Valida o link de recuperação'),
  r('auth.resetPassword', 'POST', '/auth/password-reset/confirm', 'authService', 'resetPassword', ['b:token', 'b:newPassword'], 'public', 1, 'Define a nova senha'),
  r('auth.changePassword', 'POST', '/account/change-password', 'authService', 'changePassword', ['actor', 'b:current', 'b:next'], 'user', 1, 'Altera a senha'),
  r('auth.updateAccount', 'PATCH', '/account', 'authService', 'updateAccount', ['actor', 'body'], 'user', 1, 'Atualiza nome e telefone'),
  r('auth.enableRole', 'POST', '/account/roles', 'authService', 'enableRole', ['actor', 'b:role'], 'user', 1, 'Ativa o segundo perfil (freelancer/contratante)'),
  r('auth.verifyEmail', 'POST', '/account/verify-email', 'authService', 'verifyEmail', ['actor'], 'user', 7, 'Marca o e-mail como verificado'),
  r('auth.deleteAccount', 'DELETE', '/account', 'authService', 'deleteAccount', ['actor', 'b:password'], 'user', 6, 'Exclui a conta (exige a senha)'),
  r('users.ensureFreelancerProfile', 'POST', '/me/freelancer-profile', 'userService', 'ensureFreelancerProfile', ['actor'], 'user', 1, 'Cria o perfil de freelancer, se ainda não existir'),
  r('users.ensureContractorProfile', 'POST', '/me/contractor-profile', 'userService', 'ensureContractorProfile', ['actor'], 'user', 1, 'Cria o perfil de contratante, se ainda não existir'),
  r('users.saveFreelancerProfile', 'PUT', '/me/freelancer-profile', 'userService', 'saveFreelancerProfile', ['actor', 'body'], 'user', 1, 'Salva o currículo/perfil do freelancer'),
  r('users.saveContractorProfile', 'PUT', '/me/contractor-profile', 'userService', 'saveContractorProfile', ['actor', 'body'], 'user', 1, 'Salva o perfil do contratante'),
  r('users.addDocument', 'POST', '/me/documents', 'userService', 'addDocument', ['actor', 'body'], 'user', 1, 'Anexa documento ao perfil'),
  r('users.removeDocument', 'DELETE', '/me/documents/:docId', 'userService', 'removeDocument', ['actor', 'p:docId'], 'user', 1, 'Remove documento do perfil'),
  // Sprint 2 – Vagas e busca
  r('jobs.create', 'POST', '/jobs', 'jobService', 'create', ['actor', 'body'], 'user', 2, 'Publica uma vaga'),
  r('jobs.update', 'PUT', '/jobs/:id', 'jobService', 'update', ['actor', 'p:id', 'body'], 'user', 2, 'Edita uma vaga'),
  r('jobs.setStatus', 'POST', '/jobs/:id/status', 'jobService', 'setStatus', ['actor', 'p:id', 'b:status'], 'user', 2, 'Altera o status da vaga (publicar, encerrar, cancelar, excluir)'),
  // Sprint 3 – Candidaturas
  r('applications.apply', 'POST', '/jobs/:jobId/applications', 'applicationService', 'apply', ['actor', 'p:jobId', 'b:message'], 'user', 3, 'Candidata-se à vaga'),
  r('applications.cancel', 'POST', '/applications/:id/cancel', 'applicationService', 'cancel', ['actor', 'p:id'], 'user', 3, 'Cancela a candidatura'),
  r('applications.accept', 'POST', '/applications/:id/accept', 'applicationService', 'accept', ['actor', 'p:id'], 'user', 3, 'Aceita a candidatura'),
  r('applications.reject', 'POST', '/applications/:id/reject', 'applicationService', 'reject', ['actor', 'p:id'], 'user', 3, 'Recusa a candidatura'),
  // Sprint 4 – Negociação e contratação
  r('negotiations.start', 'POST', '/applications/:applicationId/negotiation', 'negotiationService', 'start', ['actor', 'p:applicationId', 'body'], 'user', 4, 'Inicia a negociação com a proposta inicial'),
  r('negotiations.sendMessage', 'POST', '/negotiations/:id/messages', 'negotiationService', 'sendMessage', ['actor', 'p:id', 'b:text'], 'user', 4, 'Envia mensagem no chat da negociação'),
  r('negotiations.counter', 'POST', '/negotiations/:id/proposals', 'negotiationService', 'counter', ['actor', 'p:id', 'body'], 'user', 4, 'Envia contraproposta'),
  r('negotiations.accept', 'POST', '/negotiations/:id/proposals/:proposalId/accept', 'negotiationService', 'accept', ['actor', 'p:id', 'p:proposalId'], 'user', 4, 'Aceita a proposta e gera o contrato'),
  r('negotiations.refuse', 'POST', '/negotiations/:id/proposals/:proposalId/refuse', 'negotiationService', 'refuse', ['actor', 'p:id', 'p:proposalId'], 'user', 4, 'Recusa a proposta'),
  r('negotiations.close', 'POST', '/negotiations/:id/close', 'negotiationService', 'close', ['actor', 'p:id'], 'user', 4, 'Encerra a negociação'),
  r('contracts.cancel', 'POST', '/contracts/:id/cancel', 'contractService', 'cancel', ['actor', 'p:id', 'b:reason'], 'user', 4, 'Cancela o contrato (com reembolso conforme a política)'),
  // Sprint 5 – Conclusão, avaliação e reputação
  r('contracts.start', 'POST', '/contracts/:id/start', 'contractService', 'start', ['actor', 'p:id'], 'user', 5, 'Inicia o serviço (exige taxas quitadas)'),
  r('contracts.confirmCompletion', 'POST', '/contracts/:id/confirm-completion', 'contractService', 'confirmCompletion', ['actor', 'p:id'], 'user', 5, 'Confirma a conclusão (as duas partes concluem o contrato)'),
  r('reviews.create', 'POST', '/contracts/:id/reviews', 'reviewService', 'create', ['actor', 'p:id', 'b:ratings', 'b:comment'], 'user', 5, 'Avalia a outra parte'),
  // Sprint 6 – Notificações, denúncias, administração e exclusão de conta
  r('notifications.markRead', 'POST', '/notifications/:id/read', 'notificationService', 'markRead', ['p:id'], 'user', 6, 'Marca a notificação como lida', 'notification-owner'),
  r('notifications.markAllRead', 'POST', '/notifications/read-all', 'notificationService', 'markAllRead', ['actor'], 'user', 6, 'Marca todas como lidas'),
  r('notifications.remove', 'DELETE', '/notifications/:id', 'notificationService', 'remove', ['p:id'], 'user', 6, 'Remove a notificação', 'notification-owner'),
  r('reports.create', 'POST', '/reports', 'reportService', 'create', ['actor', 'body'], 'user', 6, 'Registra uma denúncia'),
  r('reports.setStatus', 'POST', '/reports/:id/status', 'reportService', 'setStatus', ['actor', 'p:id', 'b:status', 'b:note'], 'admin', 6, 'Analisa a denúncia (procedente/improcedente)'),
  r('reports.applyAction', 'POST', '/reports/:id/action', 'reportService', 'applyAction', ['actor', 'p:id', 'b:action', 'b:days'], 'admin', 6, 'Aplica medida: suspender, bloquear ou remover conteúdo'),
  r('admin.setUserStatus', 'POST', '/admin/users/:id/status', 'adminService', 'setUserStatus', ['actor', 'p:id', 'b:status', 'b:opts'], 'admin', 6, 'Suspende, bloqueia ou reativa usuário'),
  r('admin.removeJob', 'DELETE', '/admin/jobs/:id', 'adminService', 'removeJob', ['actor', 'p:id'], 'admin', 6, 'Remove vaga'),
  r('admin.removeReview', 'DELETE', '/admin/reviews/:id', 'adminService', 'removeReview', ['actor', 'p:id'], 'admin', 6, 'Remove avaliação'),
  // Sprint 7 – Verificação de perfis
  r('users.submitFreelancerVerification', 'POST', '/me/freelancer-verification', 'userService', 'submitFreelancerVerification', ['actor', 'body'], 'user', 7, 'Envia a prova de existência do freelancer'),
  r('users.submitVerification', 'POST', '/me/contractor-verification', 'userService', 'submitVerification', ['actor', 'body'], 'user', 7, 'Envia a prova de existência do contratante'),
  r('admin.reviewVerification', 'POST', '/admin/users/:id/verification', 'adminService', 'reviewVerification', ['actor', 'p:id', 'b:role', 'b:decision', 'b:note'], 'admin', 7, 'Aprova ou rejeita a verificação de perfil'),
  // Sprint 8 – Taxas, plano mensal, cartão e reembolso
  r('fees.payByCard', 'POST', '/contracts/:id/fees/card', 'feeService', 'payByCard', ['actor', 'p:id', 'b:acceptTerms'], 'user', 8, 'Paga a taxa da parte com cartão'),
  r('fees.startPix', 'POST', '/contracts/:id/fees/pix', 'feeService', 'startPix', ['actor', 'p:id', 'b:acceptTerms'], 'user', 8, 'Gera o Pix da taxa'),
  r('fees.confirmPix', 'POST', '/contracts/:id/fees/pix/confirm', 'feeService', 'confirmPix', ['actor', 'p:id'], 'user', 8, 'Confirma o pagamento do Pix (simulado)'),
  r('cards.save', 'PUT', '/me/card', 'cardService', 'save', ['actor', 'body'], 'user', 8, 'Cadastra o cartão (somente bandeira e 4 últimos dígitos)'),
  r('cards.remove', 'DELETE', '/me/card', 'cardService', 'remove', ['actor'], 'user', 8, 'Remove o cartão'),
  r('plans.subscribe', 'POST', '/me/plan', 'planService', 'subscribe', ['actor'], 'user', 8, 'Assina o plano mensal do contratante'),
  r('plans.cancel', 'DELETE', '/me/plan', 'planService', 'cancel', ['actor'], 'user', 8, 'Cancela o plano (reembolso em até 7 dias)'),
];

export const ROUTE_BY_NAME: Record<string, RouteDef> = Object.fromEntries(ROUTES.map((x) => [x.name, x]));

/** Métodos de cada serviço que passam pela API (os demais são leituras locais sobre os dados sincronizados). */
export const REMOTE_METHODS: Record<string, string[]> = {};
for (const x of ROUTES) (REMOTE_METHODS[x.svc] ??= []).push(x.fn);
