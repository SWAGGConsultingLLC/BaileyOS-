/**
 * Age Gate pass checks. The cookie must be a signed token.
 * A plain "open" value never counts as a pass.
 */

import { witnessEntryVerified } from '../age-gate/override';
import { readWitnessLog, type WitnessEntry } from '../age-gate/witness';
import { ageGateCookieAllows } from '../age-gate/access';
import { readStewardGrant } from '../steward/store';

export const AGE_GATE_COOKIE = 'baileyos_age_gate';

export function ageGatePassed(entries: WitnessEntry[]): boolean {
  return entries.some(entry => witnessEntryVerified(entry));
}

export function readAgeGatePassed(
  storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null,
  now: number,
): boolean {
  return ageGatePassed(readWitnessLog(storage, now));
}

export async function ageGateCookieOpen(value: string | undefined | null): Promise<boolean> {
  return ageGateCookieAllows(value, { readGrant: readStewardGrant });
}
