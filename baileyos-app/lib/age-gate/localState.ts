/**
 * All Age Gate local keys. Clear wipes every key so no silent override or stale evidence remains.
 */

import { CACHE_KEY, clearCache } from './retention';
import { CACHE_WARMING_KEY, FRESHNESS_KEY, clearFreshnessState } from './freshness';
import { REPLAY_KEY, clearReplayLog } from './replay';
import { WITNESS_KEY, clearWitnessLog } from './witness';

export const AGE_GATE_LOCAL_KEYS = [
  CACHE_KEY,
  WITNESS_KEY,
  REPLAY_KEY,
  FRESHNESS_KEY,
  CACHE_WARMING_KEY,
] as const;

export function clearAgeGateLocalState(
  storage: Pick<Storage, 'removeItem'> | null,
): void {
  clearCache(storage);
  clearWitnessLog(storage);
  clearReplayLog(storage);
  clearFreshnessState(storage);
}
