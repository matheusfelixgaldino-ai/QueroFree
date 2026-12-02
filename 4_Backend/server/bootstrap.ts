import { fileURLToPath } from 'node:url';
import { installShim } from './shim';

/**
 * Deve ser o PRIMEIRO import do servidor: instala o armazenamento SQLite (window.localStorage)
 * antes de qualquer módulo de src/services ser carregado. O arquivo do banco vem de QF_DB.
 */
export const store = installShim(process.env.QF_DB ?? fileURLToPath(new URL('./data/querofree.db', import.meta.url)));
