/**
 * Read the existing Age Gate Witness Log. This does not write a row, a cache, or a cookie.
 */

import { witnessEntryVerified } from '../age-gate/override';
import { readWitnessLog, type WitnessEntry } from '../age-gate/witness';

export const AGE_GATE_COOKIE = 'baileyos_age_gate';
export const AGE_GATE_OPEN = 'open';

export function ageGatePassed(entries: WitnessEntry[]): boolean {
  return entries.some(entry => witnessEntryVerified(entry));
}

export function readAgeGatePassed(
  storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null,
  now: number,
): boolean {
  return ageGatePassed(readWitnessLog(storage, now));
}

export function ageGateCookieOpen(value: string | undefined | null): boolean {
  return value === AGE_GATE_OPEN;
}
