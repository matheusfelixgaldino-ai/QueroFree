import { API_BASE } from './mode';
import { AppError } from './errors';
import { applyServerData, hints } from './storage';
import { ROUTE_BY_NAME } from '../shared/routes';

/** Cliente da API REST (versão com servidor). */
const TOKEN_KEY = 'querofree_token';
export const getToken = (): string | null => {
  try { return window.localStorage.getItem(TOKEN_KEY); } catch { return null; }
};
export const setToken = (t: string | null): void => {
  try { t ? window.localStorage.setItem(TOKEN_KEY, t) : window.localStorage.removeItem(TOKEN_KEY); } catch { /* sem armazenamento: a sessão vale só nesta aba */ }
};

async function http(method: string, path: string, body?: unknown): Promise<{ status: number; json: Record<string, unknown> }> {
  const headers: Record<string, string> = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch {
    throw new AppError('Não foi possível conectar ao servidor. Verifique a conexão e tente novamente.');
  }
  let json: Record<string, unknown> = {};
  try { json = (await res.json()) as Record<string, unknown>; } catch { /* resposta sem corpo */ }
  return { status: res.status, json };
}

let lastVersion = '';
let inflight: Promise<void> | null = null;

/** Baixa do servidor a cópia dos dados que o usuário pode ver e atualiza a interface. */
export function syncNow(force = false): Promise<void> {
  if (inflight && !force) return inflight;
  const run = (async () => {
    const { status, json } = await http('GET', `/sync${force || !lastVersion ? '' : `?v=${lastVersion}`}`);
    if (status !== 200) throw new AppError('Não foi possível atualizar os dados do servidor.');
    if (json.unchanged) return;
    lastVersion = String(json.v);
    applyServerData(
      json.data as Record<string, unknown[]>,
      json.me as { id: string; createdAt: string; updatedAt: string } | null,
      (json.hints as typeof hints) ?? { freelancerContracts: {} },
    );
  })();
  const tracked: Promise<void> = run.finally(() => { if (inflight === tracked) inflight = null; });
  inflight = tracked;
  return tracked;
}

/** Atualiza os dados de tempos em tempos (chat e notificações em quase tempo real). */
export function startPolling(ms = 4000): void {
  setInterval(() => {
    if (typeof document !== 'undefined' && document.hidden) return;
    void syncNow().catch(() => undefined);
  }, ms);
}

/** Chama uma rota da tabela compartilhada (src/shared/routes.ts) com os argumentos posicionais do método original. */
export async function callRoute(name: string, args: unknown[]): Promise<{ data: unknown; token?: string }> {
  const def = ROUTE_BY_NAME[name];
  const params: Record<string, string> = {};
  let body: Record<string, unknown> | undefined;
  def.args.forEach((spec, i) => {
    if (spec === 'actor') return;
    if (spec === 'body') { body = { ...(args[i] as Record<string, unknown>) }; return; }
    if (spec.startsWith('p:')) { params[spec.slice(2)] = String(args[i]); return; }
    (body ??= {})[spec.slice(2)] = args[i];
  });
  const path = def.path.replace(/:(\w+)/g, (_, k: string) => encodeURIComponent(params[k]));
  const { status, json } = await http(def.http, path, def.http === 'GET' ? undefined : body ?? {});
  if (status === 401 && getToken()) {
    setToken(null);
    lastVersion = '';
    await syncNow(true).catch(() => undefined);
    throw new AppError('Sua sessão expirou. Entre novamente.');
  }
  if (status >= 400) throw new AppError(String(json.error ?? 'Erro ao falar com o servidor.'), json.fields as Record<string, string> | undefined);
  return { data: json.data, token: json.token as string | undefined };
}

export function resetVersion(): void { lastVersion = ''; }
