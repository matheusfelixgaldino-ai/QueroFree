import { createHash, randomBytes } from 'node:crypto';
import type { SqliteStore } from './shim';

const TTL_MS = 7 * 24 * 3600 * 1000;
const sha = (t: string) => createHash('sha256').update(t).digest('hex');

/** Tokens de sessão: aleatórios (256 bits); no banco fica só o hash SHA-256, nunca o token. */
export class TokenStore {
  constructor(private store: SqliteStore) {}

  issue(userId: string): string {
    const token = randomBytes(32).toString('base64url');
    const now = new Date();
    this.store.db
      .prepare('INSERT INTO api_sessions(token_hash, user_id, created_at, expires_at) VALUES(?,?,?,?)')
      .run(sha(token), userId, now.toISOString(), new Date(now.getTime() + TTL_MS).toISOString());
    this.store.db.prepare('DELETE FROM api_sessions WHERE expires_at < ?').run(now.toISOString());
    return token;
  }
  resolve(token: string | undefined): string | null {
    if (!token) return null;
    const row = this.store.db.prepare('SELECT user_id, expires_at FROM api_sessions WHERE token_hash = ?').get(sha(token)) as
      | { user_id: string; expires_at: string }
      | undefined;
    if (!row || row.expires_at < new Date().toISOString()) return null;
    return row.user_id;
  }
  revoke(token: string): void {
    this.store.db.prepare('DELETE FROM api_sessions WHERE token_hash = ?').run(sha(token));
  }
  revokeAll(userId: string, exceptToken?: string): void {
    if (exceptToken) this.store.db.prepare('DELETE FROM api_sessions WHERE user_id = ? AND token_hash <> ?').run(userId, sha(exceptToken));
    else this.store.db.prepare('DELETE FROM api_sessions WHERE user_id = ?').run(userId);
  }
}

/** Limite de tentativas de login/recuperação por IP+e-mail (proteção contra força bruta). */
export class RateLimiter {
  private hits = new Map<string, number[]>();
  constructor(private max: number, private windowMs: number) {}
  tooMany(key: string): boolean {
    const now = Date.now();
    const arr = (this.hits.get(key) ?? []).filter((t) => now - t < this.windowMs);
    this.hits.set(key, arr);
    return arr.length >= this.max;
  }
  fail(key: string): void {
    const arr = this.hits.get(key) ?? [];
    arr.push(Date.now());
    this.hits.set(key, arr);
  }
  reset(key: string): void {
    this.hits.delete(key);
  }
}
