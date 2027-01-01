/**
 * Steward-only Age Gate override.
 * A signed-out visitor, a signed-in member, and a revoked grant all fail closed.
 * Email is not an input. The cookie is set only after this check passes.
 */

import { evaluateGate } from './assurance';
import { hardVetoReasons, type OverrideContext } from './override';
import type { ThresholdOutcome } from './threshold';
import type { OperatingMode } from '../drone/continuity';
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

export type OverrideClaim = {
  source?: unknown;
  thresholdOutcome?: unknown;
  mode?: unknown;
  replayHit?: unknown;
  bundleAgeHours?: unknown;
};

export function serverOverrideHardVetoes(claim: OverrideClaim, now = new Date()): string[] {
  const source = claim.source === 'self-attestation' || claim.source === 'authoritative' || claim.source === 'none'
    ? claim.source
    : 'none';
  const thresholdOutcome: ThresholdOutcome | null =
    claim.thresholdOutcome === 'above' || claim.thresholdOutcome === 'below'
    || claim.thresholdOutcome === 'boundary' || claim.thresholdOutcome === 'invalid'
      ? claim.thresholdOutcome
      : null;
  const mode: OperatingMode = claim.mode === 'degraded' || claim.mode === 'dark' || claim.mode === 'online'
    ? claim.mode
    : 'online';
  const readout = evaluateGate({
    source,
    thresholdOutcome,
    mode,
    stewardReachable: mode !== 'dark',
    authoritative: {
      issuerConfigured: false,
      issuerTrusted: false,
      signatureValid: false,
      credentialFresh: false,
      revoked: null,
    },
  });
  const context: OverrideContext = {
    replayHit: claim.replayHit === true,
    evaluationTimeUtc: now.toISOString().replace(/\.\d{3}Z$/, 'Z'),
    bundleAgeHours: typeof claim.bundleAgeHours === 'number' ? claim.bundleAgeHours : null,
  };
  return hardVetoReasons(readout, context);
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
