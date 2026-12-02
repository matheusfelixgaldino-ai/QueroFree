/**
 * Camada de persistência do servidor.
 *
 * As regras de negócio (src/services) foram escritas sobre uma interface de armazenamento
 * (Collection → localStorage). No servidor, essa interface é substituída por um armazenamento
 * em SQLite: cada coleção vira uma tabela (id, data JSON) e as demais chaves ficam em `kv`.
 * Assim, as MESMAS regras (testadas em src/test) rodam no servidor, que passa a ser a
 * única fonte de verdade dos dados.
 *
 * Este módulo precisa ser o primeiro a ser importado (ele define `window.localStorage`).
 */
import { createRequire } from 'node:module';
import type { DatabaseSync as DatabaseSyncType } from 'node:sqlite';
import { randomBytes, scryptSync } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

// require() evita que ferramentas (vitest/vite) tentem resolver o módulo embutido "node:sqlite".
const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite') as { DatabaseSync: new (file: string) => DatabaseSyncType };

const COLLECTIONS: Record<string, string> = {
  querofree_users: 'users',
  querofree_freelancer_profiles: 'freelancer_profiles',
  querofree_contractor_profiles: 'contractor_profiles',
  querofree_jobs: 'jobs',
  querofree_applications: 'applications',
  querofree_negotiations: 'negotiations',
  querofree_messages: 'messages',
  querofree_proposals: 'proposals',
  querofree_contracts: 'contracts',
  querofree_cards: 'cards',
  querofree_reviews: 'reviews',
  querofree_reports: 'reports',
  querofree_notifications: 'notifications',
  querofree_reset_tokens: 'reset_tokens',
};
/** A sessão "do serviço" é definida a cada requisição a partir do token: nunca é gravada. */
const MEMORY_ONLY = new Set(['querofree_sessions', '__qf_test__']);

export class SqliteStore {
  readonly db: DatabaseSyncType;
  private cache = new Map<string, string>();
  private rows = new Map<string, Map<string, string>>(); // tabela → id → json

  constructor(file: string) {
    if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });
    this.db = new DatabaseSync(file);
    this.db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
    for (const t of Object.values(COLLECTIONS)) {
      this.db.exec(`CREATE TABLE IF NOT EXISTS ${t} (id TEXT PRIMARY KEY, pos INTEGER NOT NULL, data TEXT NOT NULL)`);
    }
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS kv (key TEXT PRIMARY KEY, value TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS api_sessions (
        token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL, created_at TEXT NOT NULL, expires_at TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS audit_log (
        id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL, user_id TEXT, route TEXT NOT NULL, status INTEGER NOT NULL, ip TEXT);
      CREATE INDEX IF NOT EXISTS idx_users_email ON users (json_extract(data, '$.email'));
      CREATE INDEX IF NOT EXISTS idx_jobs_status ON jobs (json_extract(data, '$.status'));
      CREATE INDEX IF NOT EXISTS idx_contracts_status ON contracts (json_extract(data, '$.status'));
      CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications (json_extract(data, '$.userId'));
      CREATE INDEX IF NOT EXISTS idx_sessions_user ON api_sessions (user_id);
    `);
    for (const [key, table] of Object.entries(COLLECTIONS)) {
      const map = new Map<string, string>();
      const list: string[] = [];
      for (const r of this.db.prepare(`SELECT id, data FROM ${table} ORDER BY pos, rowid`).all() as { id: string; data: string }[]) {
        map.set(r.id, r.data);
        list.push(r.data);
      }
      this.rows.set(table, map);
      if (list.length) this.cache.set(key, `[${list.join(',')}]`);
    }
    for (const r of this.db.prepare('SELECT key, value FROM kv').all() as { key: string; value: string }[]) this.cache.set(r.key, r.value);
  }

  getItem(k: string): string | null {
    return this.cache.get(k) ?? null;
  }
  keys(): string[] {
    return [...this.cache.keys()];
  }
  setItem(k: string, v: string): void {
    this.cache.set(k, v);
    if (MEMORY_ONLY.has(k)) return;
    const table = COLLECTIONS[k];
    if (table) return this.persistCollection(table, v);
    this.db.prepare('INSERT INTO kv(key, value) VALUES(?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(k, v);
  }
  removeItem(k: string): void {
    this.cache.delete(k);
    if (MEMORY_ONLY.has(k)) return;
    const table = COLLECTIONS[k];
    if (table) return this.persistCollection(table, '[]');
    this.db.prepare('DELETE FROM kv WHERE key = ?').run(k);
  }

  /** Grava só o que mudou (diferença entre o conteúdo anterior e o novo da coleção), em uma transação. */
  private persistCollection(table: string, raw: string): void {
    const items = JSON.parse(raw) as { id: string }[];
    const prev = this.rows.get(table)!;
    const next = new Map<string, string>();
    const upsert = this.db.prepare(`INSERT INTO ${table}(id, pos, data) VALUES(?, ?, ?) ON CONFLICT(id) DO UPDATE SET data = excluded.data`);
    const del = this.db.prepare(`DELETE FROM ${table} WHERE id = ?`);
    this.db.exec('BEGIN');
    try {
      let pos = 0;
      for (const it of items) {
        const json = JSON.stringify(it);
        next.set(it.id, json);
        if (prev.get(it.id) !== json) upsert.run(it.id, pos, json);
        pos++;
      }
      for (const id of prev.keys()) if (!next.has(id)) del.run(id);
      this.db.exec('COMMIT');
    } catch (e) {
      this.db.exec('ROLLBACK');
      throw e;
    }
    this.rows.set(table, next);
  }
}

export function installShim(file: string): SqliteStore {
  const store = new SqliteStore(file);
  const target: Record<string, unknown> = {};
  const storage = new Proxy(target, {
    get(_, p: string) {
      if (p === 'getItem') return (k: string) => store.getItem(k);
      if (p === 'setItem') return (k: string, v: string) => store.setItem(k, String(v));
      if (p === 'removeItem') return (k: string) => store.removeItem(k);
      if (p === 'clear') return () => store.keys().forEach((k) => store.removeItem(k));
      if (p === 'key') return (i: number) => store.keys()[i] ?? null;
      if (p === 'length') return store.keys().length;
      return undefined;
    },
    ownKeys: () => store.keys(),
    getOwnPropertyDescriptor: (_, p: string) => (store.getItem(p) === null ? undefined : { enumerable: true, configurable: true, value: store.getItem(p) }),
    has: (_, p: string) => store.getItem(p) !== null,
  });
  const g = globalThis as Record<string, unknown>;
  g.window = { localStorage: storage, addEventListener: () => undefined };
  g.localStorage = storage;
  g.__QF_SERVER__ = true;
  // Hash de senha de verdade no servidor (scrypt, com sal por usuário).
  g.__QF_SCRYPT__ = (password: string, salt: string): string => scryptSync(password, salt, 32, { N: 16384, r: 8, p: 1 }).toString('hex');
  g.__QF_RANDOM_SALT__ = (): string => randomBytes(16).toString('hex');
  return store;
}
