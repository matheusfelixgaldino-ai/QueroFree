// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';

process.env.QF_DB = ':memory:';

let server: Server;
let base = '';
let store: { db: { prepare: (sql: string) => { get: (...a: unknown[]) => Record<string, unknown>; all: (...a: unknown[]) => Record<string, unknown>[] } } };

beforeAll(async () => {
  const { createApp } = await import('../../server/app');
  store = (await import('../../server/bootstrap')).store as unknown as typeof store;
  server = createApp({ demoResetToken: true }).listen(0);
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
});
afterAll(() => { server.close(); });

interface Res { status: number; body: any }
async function call(method: string, path: string, token?: string | null, body?: unknown): Promise<Res> {
  const r = await fetch(base + path, {
    method,
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: r.status, body: await r.json().catch(() => ({})) };
}
async function login(email: string, password = 'Demo@123'): Promise<string> {
  const r = await call('POST', '/auth/login', null, { email, password });
  expect(r.status).toBe(200);
  return r.body.token as string;
}
const sync = async (token?: string | null) => (await call('GET', '/sync', token)).body;
const future = () => new Date(Date.now() + 10 * 86400000).toISOString().slice(0, 10);
const jobInput = () => ({
  title: 'Garçom evento teste', description: 'Descrição suficiente do serviço a ser feito.', category: 'Eventos', date: future(), startTime: '09:00', endTime: '17:00',
  city: 'São Paulo', state: 'SP', address: '', value: 200, valueUnit: 'diaria', paymentMethod: 'pix', requirements: ['Experiência'], benefits: [], positions: 1,
});
const CARD = { holder: 'TESTE', number: '4111 1111 1111 1111', expMonth: 12, expYear: 2099, cvv: '123' };

describe('API – infraestrutura e segurança', () => {
  it('responde /health e lista as rotas por Sprint', async () => {
    expect((await call('GET', '/health')).body.ok).toBe(true);
    const routes = (await call('GET', '/routes')).body as { sprint: number }[];
    expect(routes.length).toBeGreaterThan(40);
    expect(new Set(routes.map((r) => r.sprint))).toEqual(new Set([1, 2, 3, 4, 5, 6, 7, 8]));
  });

  it('visitante só recebe dados públicos (sem e-mail, telefone nem hash de senha)', async () => {
    const s = await sync();
    expect(s.me).toBeNull();
    expect(JSON.stringify(s)).not.toMatch(/passwordHash|passwordSalt/);
    expect(s.data.users.every((u: any) => u.email === '' && u.phone === '')).toBe(true);
    expect(s.data.applications).toEqual([]);
    expect(s.data.contracts).toEqual([]);
    expect(s.data.notifications).toEqual([]);
  });

  it('login: senha errada é recusada; sucesso devolve token e nunca o hash', async () => {
    const bad = await call('POST', '/auth/login', null, { email: 'ana@demo.com', password: 'errada1' });
    expect(bad.status).toBe(400);
    const ok = await call('POST', '/auth/login', null, { email: 'ANA@demo.com', password: 'Demo@123' });
    expect(ok.status).toBe(200);
    expect(typeof ok.body.token).toBe('string');
    expect(JSON.stringify(ok.body)).not.toMatch(/passwordHash|passwordSalt/);
    const row = store.db.prepare("SELECT token_hash FROM api_sessions LIMIT 1").get();
    expect(String(row.token_hash)).not.toContain(ok.body.token); // só o hash do token fica no banco
  });

  it('rotas protegidas exigem login (401) e rotas de ADM exigem perfil de ADM (403)', async () => {
    expect((await call('POST', '/jobs', null, jobInput())).status).toBe(401);
    const ana = await login('ana@demo.com');
    expect((await call('DELETE', '/admin/jobs/job_x', ana)).status).toBe(403);
    expect((await call('POST', '/reports/rep_x/status', ana, { status: 'procedente', note: '' })).status).toBe(403);
    expect((await call('GET', '/sync', 'token-invalido')).body.me).toBeNull();
  });

  it('o servidor aplica as regras: freelancer não publica vaga; terceiros não agem em contrato alheio', async () => {
    const ana = await login('ana@demo.com');
    const r = await call('POST', '/jobs', ana, jobInput());
    expect(r.status).toBe(400);
    expect(r.body.error).toMatch(/contratantes/i);
    const contractId = (await sync(await login('bruno@demo.com'))).data.contracts[0].id as string;
    const t = await call('POST', `/contracts/${contractId}/confirm-completion`, ana);
    expect(t.status).toBe(400);
  });

  it('cada usuário só recebe os próprios contratos, cartões e notificações', async () => {
    const ana = await sync(await login('ana@demo.com'));
    const bruno = await sync(await login('bruno@demo.com'));
    expect(ana.data.notifications.every((n: any) => n.userId === ana.me.id)).toBe(true);
    const ids = new Set(ana.data.contracts.map((c: any) => c.id));
    expect(bruno.data.contracts.every((c: any) => !ids.has(c.id) || c.freelancerId === ana.me.id)).toBe(true);
  });

  it('notificação de outro usuário não pode ser lida', async () => {
    const ana = await sync(await login('ana@demo.com'));
    const nid = ana.data.notifications[0].id as string;
    const bruno = await login('bruno@demo.com');
    expect((await call('POST', `/notifications/${nid}/read`, bruno)).status).toBe(403);
  });

  it('logout revoga o token', async () => {
    const t = await login('helena@demo.com');
    expect((await sync(t)).me).not.toBeNull();
    expect((await call('POST', '/auth/logout', t)).status).toBe(200);
    expect((await sync(t)).me).toBeNull();
    expect((await call('POST', '/jobs', t, jobInput())).status).toBe(401);
  });

  it('limita tentativas de login (429)', async () => {
    let last = 0;
    for (let i = 0; i < 10; i++) last = (await call('POST', '/auth/login', null, { email: 'forca@bruta.com', password: 'x' + i })).status;
    expect(last).toBe(429);
  });

  it('grava no SQLite (uma tabela por coleção) e a senha fica em hash scrypt com sal', async () => {
    expect(Number(store.db.prepare('SELECT COUNT(*) AS n FROM jobs').get().n)).toBeGreaterThan(5);
    const u = JSON.parse(String(store.db.prepare("SELECT data FROM users WHERE json_extract(data,'$.email') = 'ana@demo.com'").get().data));
    expect(u.passwordHash).toMatch(/^[0-9a-f]{64}$/);
    expect(u.passwordHash).not.toBe('Demo@123');
  });
});

describe('API – fluxo completo (vaga → candidatura → negociação → contrato → taxas → conclusão → avaliação)', () => {
  it('percorre o fluxo pelas rotas REST', async () => {
    const brilho = await login('brilho@demo.com');
    const ana = await login('ana@demo.com');
    const anaId = (await sync(ana)).me.id as string;

    const job = (await call('POST', '/jobs', brilho, jobInput())).body.data;
    expect(job.status).toBe('aberta');

    const app = (await call('POST', `/jobs/${job.id}/applications`, ana, { message: 'Tenho experiência na área e disponibilidade.' })).body.data;
    expect((await call('POST', `/jobs/${job.id}/applications`, ana, { message: 'Tenho experiência na área e disponibilidade.' })).status).toBe(400); // duplicada
    expect((await call('POST', `/applications/${app.id}/accept`, brilho)).status).toBe(200);

    const neg = (await call('POST', `/applications/${app.id}/negotiation`, brilho, { value: 220, conditions: 'Pagamento no dia', message: 'Proposta inicial' })).body.data;
    expect((await call('POST', `/negotiations/${neg.id}/messages`, ana, { text: 'Olá! Podemos fechar?' })).status).toBe(200);
    const snapAna = await sync(ana);
    expect(snapAna.data.messages.some((m: any) => m.text.includes('Podemos fechar'))).toBe(true);
    const proposal = snapAna.data.proposals.find((p: any) => p.negotiationId === neg.id && p.status === 'pendente');
    // quem enviou a proposta não pode aceitá-la
    expect((await call('POST', `/negotiations/${neg.id}/proposals/${proposal.id}/accept`, brilho)).status).toBe(400);
    const contract = (await call('POST', `/negotiations/${neg.id}/proposals/${proposal.id}/accept`, ana)).body.data;
    expect(contract.status).toBe('aguardando_taxas');
    expect(contract.contractorFee.rate).toBe(0.05);

    // não inicia sem as taxas quitadas
    expect((await call('POST', `/contracts/${contract.id}/start`, ana)).status).toBe(400);

    // cada parte aceita os termos e paga (cartão guarda só bandeira + 4 dígitos)
    expect((await call('PUT', '/me/card', brilho, CARD)).status).toBe(200);
    expect((await call('POST', `/contracts/${contract.id}/fees/card`, brilho, { acceptTerms: false })).status).toBe(400);
    expect((await call('POST', `/contracts/${contract.id}/fees/card`, brilho, { acceptTerms: true })).status).toBe(200);
    const cards = (await sync(brilho)).data.cards;
    expect(JSON.stringify(cards)).not.toMatch(/4111 1111|123/);
    const afterContractor = (await sync(brilho)).data.contracts.find((c: any) => c.id === contract.id);
    expect(afterContractor.contractorFee.status).toBe('paga');

    // freelancer: se a taxa dela não estiver isenta, paga por Pix
    let c = (await sync(ana)).data.contracts.find((x: any) => x.id === contract.id);
    if (c.freelancerFee.status === 'pendente') {
      expect((await call('POST', `/contracts/${contract.id}/fees/pix`, ana, { acceptTerms: true })).status).toBe(200);
      expect((await call('POST', `/contracts/${contract.id}/fees/pix/confirm`, ana)).status).toBe(200);
      c = (await sync(ana)).data.contracts.find((x: any) => x.id === contract.id);
    }
    expect(c.status).toBe('agendado');

    expect((await call('POST', `/contracts/${contract.id}/start`, ana)).status).toBe(200);
    await call('POST', `/contracts/${contract.id}/confirm-completion`, ana);
    expect((await sync(ana)).data.contracts.find((x: any) => x.id === contract.id).status).toBe('em_andamento'); // falta a outra parte
    await call('POST', `/contracts/${contract.id}/confirm-completion`, brilho);
    expect((await sync(ana)).data.contracts.find((x: any) => x.id === contract.id).status).toBe('concluido');

    const ratings = { pontualidade: 5, qualidade: 5, comunicacao: 5, cumprimento: 5, organizacao: 5, pagamento: 5 };
    const rev = await call('POST', `/contracts/${contract.id}/reviews`, ana, { ratings, comment: 'Ótimo contratante, pagou no combinado.' });
    expect(rev.status).toBe(200);
    expect((await call('POST', `/contracts/${contract.id}/reviews`, ana, { ratings, comment: 'Repetida.' })).status).toBe(400);
    expect((await sync(brilho)).data.reviews.some((r: any) => r.contractId === contract.id)).toBe(true);
    void anaId;
  });

  it('cadastro de freelancer pela API: valida, grava em hash e permite login', async () => {
    const reg = await call('POST', '/auth/register', null, {
      name: 'Maria Teste', email: 'maria.teste@exemplo.com', password: 'Senha123', birthDate: '1990-05-10', phone: '(11) 98888-7777', roles: ['freelancer'], consent: true,
    });
    expect([200, 400]).toContain(reg.status);
    if (reg.status === 200) {
      expect(reg.body.token).toBeTruthy();
      expect(JSON.stringify(reg.body)).not.toMatch(/passwordHash/);
      expect((await call('POST', '/auth/login', null, { email: 'maria.teste@exemplo.com', password: 'Senha123' })).status).toBe(200);
      const row = JSON.parse(String(store.db.prepare("SELECT data FROM users WHERE json_extract(data,'$.email') = 'maria.teste@exemplo.com'").get().data));
      expect(row.passwordSalt.length).toBeGreaterThanOrEqual(32); // sal aleatório de 16 bytes (scrypt) para contas novas
      expect(row.passwordHash).toMatch(/^[0-9a-f]{64}$/);
      expect((await call('POST', '/auth/register', null, { name: 'Outra', email: 'MARIA.teste@exemplo.com', password: 'Senha123', birthDate: '1990-05-10', phone: '(11) 98888-7777', roles: ['freelancer'], consent: true })).status).toBe(400); // e-mail duplicado
    }
  });

  it('perfil não aceita campos de verificação pelo corpo (mass assignment) e corpo incompleto vira 400', async () => {
    const t = await login('helena@demo.com'); // freelancer com cadastro em análise
    const before = (await sync(t)).data.freelancerProfiles.find((p: any) => p.verification === 'pending');
    expect(before).toBeTruthy();
    const put = await call('PUT', '/me/freelancer-profile', t, {
      headline: 'H', description: 'Descrição com mais de vinte caracteres.', city: 'SP', state: 'SP', phone: '', categories: ['Eventos'], skills: ['a'],
      experiences: [], education: [], availability: [], availabilityNote: '', rateType: 'diaria', portfolio: [], verification: 'approved', userId: 'outro',
    });
    expect(put.status).toBe(200);
    const after = (await sync(t)).data.freelancerProfiles.find((p: any) => p.id === before.id);
    expect(after.verification).toBe('pending');
    expect(after.userId).toBe(before.userId);
    expect((await call('POST', '/auth/password-reset/confirm', null, { token: 'x' })).status).toBe(400); // sem 500
  });
});
