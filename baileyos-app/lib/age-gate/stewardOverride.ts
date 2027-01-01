/**
 * Steward-only Age Gate override.
 * A signed-out visitor, a signed-in member, and a revoked grant all fail closed.
 * Email is not an input. The cookie is set only after this check passes.
 */

import { isActiveSteward, type StewardGrant } from '../steward/decide';

export const AGE_GATE_COOKIE_MAX_AGE = 28 * 24 * 60 * 60;

export type OverrideAccess =
  | { ok: true; subject: string }
  | { ok: false; status: 403; error: string };

export function stewardOverrideAccess(
  subject: string | null,
  grant: StewardGrant | null,
): OverrideAccess {
  if (!subject || !isActiveSteward(subject, grant)) {
    return { ok: false, status: 403, error: 'Steward override only.' };
  }
  return { ok: true, subject };
}

export function overrideCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: AGE_GATE_COOKIE_MAX_AGE,
  };
}
