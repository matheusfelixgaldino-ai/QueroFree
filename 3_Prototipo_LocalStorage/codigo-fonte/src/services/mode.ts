/**
 * Modo de execução:
 *  - local (padrão): dados no localStorage do navegador, sem servidor (arquivo único index.html);
 *  - api (VITE_API=1): o site conversa com o servidor (Node + SQLite) pela API REST em /api.
 */
const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
export const API_MODE = env?.VITE_API === '1';
export const API_BASE = env?.VITE_API_URL ?? '/api';
