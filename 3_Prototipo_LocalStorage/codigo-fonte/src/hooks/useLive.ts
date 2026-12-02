import { useMemo, useSyncExternalStore } from 'react';
import type { DependencyList } from 'react';
import { getVersion, subscribe } from '../services/storage';

/**
 * Sincroniza a interface com os dados persistidos: reexecuta `fn` sempre que
 * qualquer coleção do localStorage mudar (nesta aba ou em outra).
 */
export function useLive<T>(fn: () => T, deps: DependencyList = []): T {
  const v = useSyncExternalStore(subscribe, getVersion, getVersion);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(fn, [v, ...deps]);
}
