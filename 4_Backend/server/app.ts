import { store } from './bootstrap'; // instala o armazenamento do servidor antes das regras de negócio
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { db } from '../src/services/db';
import { AppError } from '../src/services/errors';
import { authService, effectiveStatus } from '../src/services/authService';
import { seedService } from '../src/services/seedService';
import * as services from '../src/services/services';
import { ROUTES } from '../src/shared/routes';
import type { RouteDef } from '../src/shared/routes';
import type { User } from '../src/types';
import { TokenStore, RateLimiter } from './auth';
import { buildSnapshot } from './snapshot';

type Handler = (...a: unknown[]) => unknown;
const svc = services as unknown as Record<string, Record<string, Handler>>;

export interface AppOptions {
  staticDir?: string;
  corsOrigins?: string[];
  /** Devolve o link de recuperação de senha na resposta (não há envio de e-mail real). */
  demoResetToken?: boolean;
}

export function createApp(opts: AppOptions = {}) {
  const tokens = new TokenStore(store);
  const loginLimit = new RateLimiter(8, 10 * 60 * 1000);
  seedService.initializeIfNeeded();

  // Serializa as requisições: as regras de negócio são síncronas e usam a "sessão atual" global.
  let chain: Promise<unknown> = Promise.resolve();
  const exclusive = <T>(fn: () => Promise<T> | T): Promise<T> => {
    const run = chain.then(fn, fn);
    chain = run.catch(() => undefined);
    return run;
  };

  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '12mb' }));

  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Cache-Control', 'no-store');
    if (req.secure || process.env.NODE_ENV === 'production') res.setHeader('Strict-Transport-Security', 'max-age=31536000');
    const origin = req.headers.origin;
    if (origin && opts.corsOrigins?.includes(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
    }
    if (req.method === 'OPTIONS') return void res.sendStatus(204);
    next();
  });

  const bearer = (req: Request): string | undefined => {
    const h = req.headers.authorization;
    return h?.startsWith('Bearer ') ? h.slice(7) : undefined;
  };
  /** Usuário autenticado pelo token (nulo se o token é inválido ou a conta está bloqueada/suspensa/removida). */
  const authenticate = (req: Request): User | null => {
    const id = tokens.resolve(bearer(req));
    const u = id ? db.users.get(id) : undefined;
    return u && effectiveStatus(u) === 'active' ? u : null;
  };
  const audit = (req: Request, userId: string | null, route: string, status: number) => {
    try {
      store.db.prepare('INSERT INTO audit_log(at, user_id, route, status, ip) VALUES(?,?,?,?,?)').run(new Date().toISOString(), userId, route, status, req.ip ?? null);
    } catch { /* auditoria nunca derruba a requisição */ }
  };
  const clean = (x: unknown): unknown => {
    if (Array.isArray(x)) return x.map(clean);
    if (x && typeof x === 'object') {
      const o: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(x)) if (k !== 'passwordHash' && k !== 'passwordSalt') o[k] = clean(v);
      return o;
    }
    return x;
  };
  const fail = (res: Response, e: unknown) => {
    if (e instanceof AppError) return void res.status(400).json({ error: e.message, fields: e.fields });
    if (e instanceof TypeError) { // campo obrigatório ausente ou com tipo errado no corpo da requisição
      console.warn('[requisição inválida]', (e as Error).message);
      return void res.status(400).json({ error: 'Dados da requisição inválidos ou incompletos.' });
    }
    console.error('[erro interno]', e);
    res.status(500).json({ error: 'Erro interno do servidor.' });
  };

  app.get('/api/health', (_req, res) => res.json({ ok: true, service: 'querofree-api', time: new Date().toISOString() }));
  app.get('/api/routes', (_req, res) =>
    res.json(ROUTES.map(({ http, path, auth, sprint, summary, name }) => ({ name, method: http, path: `/api${path}`, auth, sprint, summary }))),
  );

  // Cópia de leitura dos dados que o usuário pode ver (visitante: só o público). `?v=` evita reenviar dados iguais.
  app.get('/api/sync', (req, res) => {
    exclusive(() => {
      const snap = buildSnapshot(authenticate(req));
      if (req.query.v === snap.v) return res.json({ v: snap.v, unchanged: true });
      res.json(snap);
    }).catch((e) => fail(res, e));
  });

  const needsAuthHeader = (d: RouteDef) => d.auth !== 'public';
  for (const d of ROUTES) {
    const handler = (req: Request, res: Response) => {
      exclusive(async () => {
        const me = authenticate(req);
        const status = (code: number, msg: string) => { audit(req, me?.id ?? null, `${d.http} ${d.path}`, code); return res.status(code).json({ error: msg }); };
        if (needsAuthHeader(d) && !me) return status(401, 'Faça login para continuar.');
        if (d.auth === 'admin' && me?.kind !== 'admin') return status(403, 'Acesso restrito ao administrador.');

        const body = (req.body ?? {}) as Record<string, unknown>;
        const args = d.args.map((s) => {
          if (s === 'actor') return me!.id;
          if (s === 'body') return body;
          if (s.startsWith('p:')) return req.params[s.slice(2)];
          return body[s.slice(2)];
        });
        if (d.guard === 'notification-owner') {
          const n = db.notifications.get(String(req.params.id));
          if (!n || n.userId !== me!.id) return status(403, 'Notificação não encontrada.');
        }

        const ipKey = `${req.ip}|${String(body.email ?? '').toLowerCase()}`;
        const limited = d.name === 'auth.login' || d.name === 'auth.requestPasswordReset';
        if (limited && loginLimit.tooMany(ipKey)) return status(429, 'Muitas tentativas. Aguarde alguns minutos e tente novamente.');

        // sessão "do serviço" = usuário do token (as regras leem a sessão atual)
        const resetUser = d.name === 'auth.resetPassword' ? db.resetTokens.find((x) => x.token === body.token)?.userId : undefined;
        db.sessions.replaceAll(me ? [{ id: 'ses_api', userId: me.id, createdAt: me.createdAt, updatedAt: me.updatedAt }] : []);
        try {
          let result = await svc[d.svc][d.fn](...args);
          let token: string | undefined;
          if (d.name === 'auth.login' || d.name === 'auth.register' || d.name === 'auth.registerContractor') {
            token = tokens.issue((result as User).id);
            if (d.name === 'auth.login') loginLimit.reset(ipKey);
          }
          if (d.name === 'auth.logout') tokens.revoke(bearer(req)!);
          if (d.name === 'auth.deleteAccount') tokens.revokeAll(me!.id);
          if (d.name === 'auth.changePassword' || d.name === 'auth.resetPassword') {
            const uid = d.name === 'auth.changePassword' ? me!.id : undefined;
            if (uid) tokens.revokeAll(uid, bearer(req));
          }
          if (resetUser) tokens.revokeAll(resetUser); // senha redefinida: derruba as sessões abertas
          if (d.name === 'auth.requestPasswordReset' && !opts.demoResetToken) result = null;
          audit(req, me?.id ?? null, `${d.http} ${d.path}`, 200);
          res.json({ data: clean(result ?? null), token });
        } catch (e) {
          if (limited) loginLimit.fail(ipKey);
          audit(req, me?.id ?? null, `${d.http} ${d.path}`, e instanceof AppError || e instanceof TypeError ? 400 : 500);
          fail(res, e);
        } finally {
          db.sessions.replaceAll([]);
        }
      }).catch((e) => fail(res, e));
    };
    const path = `/api${d.path}`;
    switch (d.http) {
      case 'GET': app.get(path, handler); break;
      case 'POST': app.post(path, handler); break;
      case 'PUT': app.put(path, handler); break;
      case 'PATCH': app.patch(path, handler); break;
      case 'DELETE': app.delete(path, handler); break;
    }
  }

  app.use('/api', (_req, res) => res.status(404).json({ error: 'Rota não encontrada.' }));

  if (opts.staticDir && existsSync(join(opts.staticDir, 'index.html'))) {
    app.use(express.static(opts.staticDir));
    app.get('*', (_req, res) => res.sendFile(join(opts.staticDir!, 'index.html')));
  }
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if ((err as { type?: string })?.type === 'entity.too.large') return void res.status(413).json({ error: 'Arquivo muito grande.' });
    if (err instanceof SyntaxError) return void res.status(400).json({ error: 'JSON inválido.' });
    fail(res, err);
  });

  void authService;
  return app;
}
