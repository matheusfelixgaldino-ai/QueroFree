import { API_MODE } from './mode';
import { AppError } from './errors';
import { nowIso, uid } from '../utils/id';
import type { BaseEntity } from '../types';

/**
 * Camada de acesso ao localStorage. Nenhum componente acessa o localStorage diretamente:
 * tudo passa por Collection<T> (CRUD genérico) ou pelas funções de chave-valor abaixo.
 * Para trocar por uma API no futuro, basta reimplementar esta camada.
 */
export const KEYS = {
  users: 'querofree_users',
  sessions: 'querofree_sessions',
  freelancerProfiles: 'querofree_freelancer_profiles',
  contractorProfiles: 'querofree_contractor_profiles',
  jobs: 'querofree_jobs',
  applications: 'querofree_applications',
  negotiations: 'querofree_negotiations',
  messages: 'querofree_messages',
  proposals: 'querofree_proposals',
  contracts: 'querofree_contracts',
  cards: 'querofree_cards',
  reviews: 'querofree_reviews',
  reports: 'querofree_reports',
  notifications: 'querofree_notifications',
  resetTokens: 'querofree_reset_tokens',
  meta: 'querofree_meta',
  activeRole: 'querofree_active_role',
} as const;

const PREFIX = 'querofree_';

/** Dicas calculadas pelo servidor (ex.: nº de contratos de cada freelancer, usado na isenção das taxas). */
export const hints: { freelancerContracts: Record<string, number> } = { freelancerContracts: {} };

// --- backend de armazenamento (localStorage com fallback em memória) ---
const memory = new Map<string, string>();
let useMemory = false;
try {
  const t = '__qf_test__';
  window.localStorage.setItem(t, '1');
  window.localStorage.removeItem(t);
} catch {
  useMemory = true;
}
// Na versão com API os dados ficam só em memória (cópia de leitura vinda do servidor); só a preferência de perfil fica no navegador.
const inMemory = (k: string): boolean => useMemory || (API_MODE && k !== KEYS.activeRole);
const rawGet = (k: string): string | null => (inMemory(k) ? memory.get(k) ?? null : window.localStorage.getItem(k));
function rawSet(k: string, v: string): void {
  if (inMemory(k)) return void memory.set(k, v);
  try {
    window.localStorage.setItem(k, v);
  } catch (e) {
    const name = (e as DOMException)?.name;
    if (name === 'QuotaExceededError' || name === 'NS_ERROR_DOM_QUOTA_REACHED') {
      throw new AppError('O armazenamento do navegador está cheio. Remova documentos ou imagens grandes e tente novamente.');
    }
    throw new AppError('Não foi possível salvar os dados no navegador.');
  }
}
const rawRemove = (k: string) => (inMemory(k) ? void memory.delete(k) : window.localStorage.removeItem(k));
const rawKeys = (): string[] => (API_MODE || useMemory ? Array.from(memory.keys()) : Object.keys(window.localStorage));

/** Aplica a cópia de dados enviada pelo servidor (GET /api/sync) e avisa a interface se algo mudou. */
export function applyServerData(data: Record<string, readonly unknown[]>, me: { id: string; createdAt: string; updatedAt: string } | null, h: typeof hints): void {
  const map: Record<string, string> = {
    users: KEYS.users, freelancerProfiles: KEYS.freelancerProfiles, contractorProfiles: KEYS.contractorProfiles, jobs: KEYS.jobs,
    applications: KEYS.applications, negotiations: KEYS.negotiations, proposals: KEYS.proposals, messages: KEYS.messages,
    contracts: KEYS.contracts, cards: KEYS.cards, reviews: KEYS.reviews, reports: KEYS.reports, notifications: KEYS.notifications,
  };
  let changed = false;
  const put = (key: string, raw: string) => {
    if (memory.get(key) !== raw) { memory.set(key, raw); changed = true; }
  };
  for (const [name, key] of Object.entries(map)) put(key, JSON.stringify(data[name] ?? []));
  put(KEYS.sessions, JSON.stringify(me ? [{ id: 'ses_api', userId: me.id, createdAt: me.createdAt, updatedAt: me.updatedAt }] : []));
  if (JSON.stringify(hints.freelancerContracts) !== JSON.stringify(h.freelancerContracts)) { hints.freelancerContracts = h.freelancerContracts; changed = true; }
  if (changed) notifyChange();
}

// --- barramento de mudanças (sincroniza a UI com os dados persistidos) ---
let version = 0;
const listeners = new Set<() => void>();
export const subscribe = (fn: () => void): (() => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
export const getVersion = (): number => version;
export function notifyChange(): void {
  version++;
  listeners.forEach((l) => l());
}
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (!e.key || e.key.startsWith(PREFIX)) notifyChange(); // outra aba alterou os dados
  });
}

const isRecord = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

export class Collection<T extends BaseEntity> {
  private lastRaw: string | null | undefined;
  private lastParsed: T[] = [];
  constructor(readonly key: string, private idPrefix: string) {}

  /** Leitura (com cache por conteúdo bruto). Registros corrompidos são descartados. */
  all(): readonly T[] {
    const raw = rawGet(this.key);
    if (raw === this.lastRaw) return this.lastParsed;
    let parsed: T[] = [];
    if (raw) {
      try {
        const data: unknown = JSON.parse(raw);
        if (Array.isArray(data)) parsed = data.filter((x): x is T => isRecord(x) && typeof x.id === 'string');
      } catch {
        console.warn(`[QueroFree] Dados corrompidos em ${this.key}; ignorando.`);
      }
    }
    this.lastRaw = raw;
    this.lastParsed = parsed;
    return parsed;
  }
  get(id: string | undefined | null): T | undefined {
    return id ? this.all().find((x) => x.id === id) : undefined;
  }
  find(pred: (x: T) => boolean): T | undefined {
    return this.all().find(pred);
  }
  filter(pred: (x: T) => boolean): T[] {
    return this.all().filter(pred);
  }
  some(pred: (x: T) => boolean): boolean {
    return this.all().some(pred);
  }
  replaceAll(items: readonly T[]): void {
    rawSet(this.key, JSON.stringify(items));
    this.lastRaw = undefined;
    notifyChange();
  }
  create(data: Omit<T, 'id' | 'createdAt' | 'updatedAt'> & Partial<Pick<T, 'id' | 'createdAt'>>): T {
    const now = nowIso();
    const item = { ...data, id: data.id ?? uid(this.idPrefix), createdAt: data.createdAt ?? now, updatedAt: now } as T;
    this.replaceAll([...this.all(), item]);
    return item;
  }
  update(id: string, patch: Partial<Omit<T, 'id' | 'createdAt'>>): T {
    const cur = this.get(id);
    if (!cur) throw new AppError('Registro não encontrado.');
    const next = { ...cur, ...patch, updatedAt: nowIso() } as T;
    this.replaceAll(this.all().map((x) => (x.id === id ? next : x)));
    return next;
  }
  remove(id: string): void {
    this.replaceAll(this.all().filter((x) => x.id !== id));
  }
  removeWhere(pred: (x: T) => boolean): void {
    this.replaceAll(this.all().filter((x) => !pred(x)));
  }
  clear(): void {
    rawRemove(this.key);
    this.lastRaw = undefined;
    notifyChange();
  }
}

// --- chave-valor simples (metadados e preferências de interface) ---
export function readValue<T>(key: string, fallback: T): T {
  try {
    const raw = rawGet(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
export function writeValue<T>(key: string, value: T): void {
  rawSet(key, JSON.stringify(value));
}
export function removeValue(key: string): void {
  rawRemove(key);
}
/** Remove todas as chaves do app (usado ao restaurar dados de demonstração). */
export function wipeAll(): void {
  rawKeys().filter((k) => k.startsWith(PREFIX)).forEach(rawRemove);
  notifyChange();
}
/** Guarda uma cópia bruta dos dados atuais fora do prefixo do app (sobrevive a wipeAll). Mantém só a mais recente por motivo. */
export function backupAll(reason: string): void {
  const snap: Record<string, string> = {};
  rawKeys().filter((k) => k.startsWith(PREFIX)).forEach((k) => { const v = rawGet(k); if (v != null) snap[k] = v; });
  if (!Object.keys(snap).length) return;
  try { rawSet(`querofree-backup:${reason}`, JSON.stringify({ at: nowIso(), data: snap })); } catch { /* cota cheia: segue sem backup */ }
}
export function storageUsageBytes(): number {
  return rawKeys().filter((k) => k.startsWith(PREFIX)).reduce((n, k) => n + k.length + (rawGet(k)?.length ?? 0), 0) * 2;
}
