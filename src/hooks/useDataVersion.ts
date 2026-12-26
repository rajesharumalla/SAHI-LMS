import { useSyncExternalStore } from 'react';
import { dataVersion, subscribeToChanges } from '../services/liveData';

/** A number that goes up whenever stored data changes. Use it to recompute values read directly from the store. */
export function useDataVersion(): number {
  return useSyncExternalStore(subscribeToChanges, dataVersion);
}
