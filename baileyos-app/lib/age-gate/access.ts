/**
 * Age Gate cookie access. Signature, expiry, and Steward grant are all required
 * for an override. Any error fails closed.
 */

import { isActiveSteward, type StewardGrant } from '../steward/decide';
import { readAgeGateToken, type AgeGateToken } from './token';

export type AgeGateGrantReader = (subject: string) => Promise<StewardGrant | null>;

export async function ageGateCookieAllows(
  value: string | undefined | null,
  deps: {
    now?: number;
    readGrant?: AgeGateGrantReader;
  } = {},
): Promise<boolean> {
  try {
    const token = await readAgeGateToken(value, deps.now ?? Date.now());
    if (!token) return false;
    if (token.kind === 'visitor') return true;
    if (!deps.readGrant) return false;
    const grant = await deps.readGrant(token.subject);
    return isActiveSteward(token.subject, grant);
  } catch {
    return false;
  }
}

export async function readVerifiedAgeGateToken(
  value: string | undefined | null,
  now = Date.now(),
): Promise<AgeGateToken | null> {
  try {
    return await readAgeGateToken(value, now);
  } catch {
    return null;
  }
}
