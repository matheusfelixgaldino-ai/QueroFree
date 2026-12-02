import { beforeEach } from 'vitest';
// Os testes da API (src/test/api.test.ts) rodam em Node com o armazenamento SQLite do servidor:
// aqui os serviços só são carregados nos testes de regras (jsdom), para não fixar o armazenamento antes do servidor.
beforeEach(async () => {
  if (typeof window === 'undefined' || (globalThis as { __QF_SERVER__?: boolean }).__QF_SERVER__) return;
  const { seedService } = await import('../services/seedService');
  localStorage.clear();
  seedService.initializeIfNeeded();
});
