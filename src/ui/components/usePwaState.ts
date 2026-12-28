import { useSyncExternalStore } from 'react';
import { useServices } from '../app/services';
import type { PwaState } from '../app/pwa';

export function usePwaState(): PwaState {
  const { pwa } = useServices();
  return useSyncExternalStore(pwa.subscribe, pwa.getState, pwa.getState);
}
