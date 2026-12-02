/**
 * Serviços usados pela interface.
 *  - Leituras (list, get, search, cálculos...): rodam localmente sobre a cópia dos dados.
 *  - Operações que alteram dados: no modo local executam direto; no modo API vão ao servidor
 *    (que aplica as regras de negócio e é a fonte de verdade) e, ao voltar, a cópia local é atualizada.
 * Em ambos os modos essas operações devolvem Promise.
 */
import * as core from './services';
import { API_MODE } from './mode';
import { callRoute, resetVersion, setToken, syncNow } from './remote';
import { REMOTE_METHODS, ROUTES } from '../shared/routes';
import { removeValue, KEYS } from './storage';

type Async<F> = F extends (...a: infer A) => infer R ? (...a: A) => Promise<Awaited<R>> : F;
type Remote<S, M extends keyof S> = Omit<S, M> & { [K in M]: Async<S[K]> };

function facade<S extends object, M extends keyof S>(svcName: string, impl: S): Remote<S, M> {
  const out: Record<string, unknown> = {};
  const remote = new Set(REMOTE_METHODS[svcName] ?? []);
  for (const key of Object.keys(impl)) {
    const orig = (impl as Record<string, unknown>)[key];
    if (typeof orig !== 'function') { out[key] = orig; continue; }
    if (!remote.has(key)) { out[key] = (...a: unknown[]) => (orig as (...x: unknown[]) => unknown).apply(impl, a); continue; }
    if (!API_MODE) { out[key] = async (...a: unknown[]) => (orig as (...x: unknown[]) => unknown).apply(impl, a); continue; }
    const route = ROUTES.find((r) => r.svc === svcName && r.fn === key)!;
    out[key] = async (...a: unknown[]) => {
      if (route.name === 'auth.logout') {
        try { await callRoute(route.name, a); } catch { /* sem conexão: encerra só neste navegador */ }
        setToken(null); removeValue(KEYS.activeRole); resetVersion();
        await syncNow(true).catch(() => undefined);
        return undefined;
      }
      const { data, token } = await callRoute(route.name, a);
      if (token) setToken(token);
      if (route.name === 'auth.deleteAccount') { setToken(null); removeValue(KEYS.activeRole); }
      resetVersion();
      await syncNow(true);
      return data;
    };
  }
  return out as Remote<S, M>;
}

export const adminService = facade<typeof core.adminService, 'setUserStatus' | 'reviewVerification' | 'removeJob' | 'removeReview'>('adminService', core.adminService);
export const applicationService = facade<typeof core.applicationService, 'apply' | 'cancel' | 'accept' | 'reject'>('applicationService', core.applicationService);
export const authService = facade<typeof core.authService, 'register' | 'registerContractor' | 'login' | 'logout' | 'requestPasswordReset' | 'validateResetToken' | 'resetPassword' | 'changePassword' | 'updateAccount' | 'enableRole' | 'verifyEmail' | 'deleteAccount'>('authService', core.authService);
export const cardService = facade<typeof core.cardService, 'save' | 'remove'>('cardService', core.cardService);
export const contractService = facade<typeof core.contractService, 'start' | 'confirmCompletion' | 'cancel'>('contractService', core.contractService);
export const feeService = facade<typeof core.feeService, 'payByCard' | 'startPix' | 'confirmPix'>('feeService', core.feeService);
export const jobService = facade<typeof core.jobService, 'create' | 'update' | 'setStatus'>('jobService', core.jobService);
export const negotiationService = facade<typeof core.negotiationService, 'start' | 'sendMessage' | 'counter' | 'accept' | 'refuse' | 'close'>('negotiationService', core.negotiationService);
export const notificationService = facade<typeof core.notificationService, 'markRead' | 'markAllRead' | 'remove'>('notificationService', core.notificationService);
export const planService = facade<typeof core.planService, 'subscribe' | 'cancel'>('planService', core.planService);
export const reportService = facade<typeof core.reportService, 'create' | 'setStatus' | 'applyAction'>('reportService', core.reportService);
export const reviewService = facade<typeof core.reviewService, 'create'>('reviewService', core.reviewService);
export const userService = facade<typeof core.userService, 'ensureFreelancerProfile' | 'ensureContractorProfile' | 'saveFreelancerProfile' | 'saveContractorProfile' | 'addDocument' | 'removeDocument' | 'submitFreelancerVerification' | 'submitVerification'>('userService', core.userService);
export const seedService = core.seedService;
