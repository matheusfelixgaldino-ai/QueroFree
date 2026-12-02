import { db } from './db';
import { KEYS, backupAll, readValue, wipeAll, writeValue } from './storage';
import { buildSeed } from '../data/seed';

const SEED_VERSION = 4;
interface Meta { seedVersion: number; seededAt: string }

function populate(): void {
  const s = buildSeed();
  db.users.replaceAll(s.users);
  db.freelancerProfiles.replaceAll(s.freelancerProfiles);
  db.contractorProfiles.replaceAll(s.contractorProfiles);
  db.jobs.replaceAll(s.jobs);
  db.applications.replaceAll(s.applications);
  db.negotiations.replaceAll(s.negotiations);
  db.proposals.replaceAll(s.proposals);
  db.messages.replaceAll(s.messages);
  db.contracts.replaceAll(s.contracts);
  db.reviews.replaceAll(s.reviews);
  db.reports.replaceAll(s.reports);
  db.notifications.replaceAll(s.notifications);
  db.sessions.replaceAll([]);
  db.resetTokens.replaceAll([]);
  writeValue<Meta>(KEYS.meta, { seedVersion: SEED_VERSION, seededAt: new Date().toISOString() });
}

export const seedService = {
  /**
   * Primeira execução: popula dados fictícios SOMENTE se não houver nenhum usuário utilizável.
   * Dados existentes nunca são apagados por atualização de versão: apenas o metadado é atualizado.
   * Se houver conteúdo ilegível/corrompido, uma cópia de segurança bruta é guardada antes de repopular.
   */
  initializeIfNeeded(): void {
    const meta = readValue<Meta | null>(KEYS.meta, null);
    if (db.users.all().length === 0) {
      backupAll('antes-do-seed');
      wipeAll();
      populate();
      return;
    }
    if (!meta || meta.seedVersion !== SEED_VERSION) {
      writeValue<Meta>(KEYS.meta, { seedVersion: SEED_VERSION, seededAt: meta?.seededAt ?? new Date().toISOString() });
    }
  },
  /** Restaura os dados de demonstração (apaga tudo o que foi cadastrado e encerra a sessão). Guarda uma cópia antes. */
  resetDemoData(): void {
    backupAll('antes-da-restauracao');
    wipeAll();
    populate();
  },
  meta(): Meta | null {
    return readValue<Meta | null>(KEYS.meta, null);
  },
};
