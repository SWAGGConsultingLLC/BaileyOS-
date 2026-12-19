/**
 * AG-VERIFY-001 v1.3 override boundary.
 * Hard vetoes never open. Recoverable exceptions need a verified PII-free Witness Log entry.
 */

import type { AssuranceReadout } from './assurance';
import { containsForbiddenWitnessFields, type WitnessEntry } from './witness';

export const BUNDLE_STALE_HOURS = 672;

export type HardVetoReason =
  | 'axis1-fail'
  | 'confirmed-revocation'
  | 'replay-hit'
  | 'invalid-utc'
  | 'stale-bundle';

export type OverrideContext = {
  replayHit?: boolean;
  evaluationTimeUtc?: string | null;
  bundleAgeHours?: number | null;
  bundleSkewHours?: number | null;
};

const UTC_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?Z$/;

export function isValidUtcTime(value: unknown): boolean {
  if (typeof value !== 'string' || !UTC_TIME.test(value)) return false;
  return !Number.isNaN(Date.parse(value));
}

export function hardVetoReasons(readout: AssuranceReadout, context: OverrideContext = {}): HardVetoReason[] {
  const reasons: HardVetoReason[] = [];
  if (readout.verificationValidity === 'Fail') reasons.push('axis1-fail');
  if (readout.revocationStatus === 'Revoked') reasons.push('confirmed-revocation');
  if (context.replayHit === true) reasons.push('replay-hit');
  if (context.evaluationTimeUtc !== undefined && !isValidUtcTime(context.evaluationTimeUtc)) {
    reasons.push('invalid-utc');
  }
  const age = context.bundleAgeHours;
  if (typeof age === 'number' && Number.isFinite(age)) {
    const skew = typeof context.bundleSkewHours === 'number' && Number.isFinite(context.bundleSkewHours)
      ? Math.max(0, context.bundleSkewHours)
      : 0;
    if (age > BUNDLE_STALE_HOURS + skew) reasons.push('stale-bundle');
  }
  return reasons;
}

export function isHardVeto(readout: AssuranceReadout, context: OverrideContext = {}): boolean {
  return hardVetoReasons(readout, context).length > 0;
}

export function isRecoverableException(readout: AssuranceReadout, context: OverrideContext = {}): boolean {
  if (isHardVeto(readout, context)) return false;
  return readout.failClosed || readout.credentialTrust !== 'Trusted' || readout.operationalAssurance !== 'Sufficient';
}

export function witnessEntryVerified(entry: WitnessEntry | null | undefined): boolean {
  if (!entry) return false;
  if (containsForbiddenWitnessFields(entry)) return false;
  if (entry.authority !== 'steward-logged') return false;
  if (entry.action !== 'steward-override' && entry.action !== 'self-attestation-acceptance') return false;
  return true;
}

export function overrideButtonLabel(input: {
  stewardReachable: boolean;
  hardVeto: boolean;
  recoverable: boolean;
}): string {
  if (!input.stewardReachable) return 'Steward unreachable · gate holds';
  if (input.hardVeto) return 'Hard veto · override refused';
  if (input.recoverable) return 'Record recoverable override';
  return 'No override needed';
}

export function gateHoldReadout(input: { gateHolds: boolean; overrideLogged: boolean; hardVeto: boolean }): string {
  if (!input.gateHolds && input.overrideLogged) return 'OVERRIDE LOGGED · RECOVERABLE EXCEPTION · GATE OPEN';
  if (input.hardVeto) return 'HARD VETO · GATE HOLDS';
  if (input.overrideLogged) return 'OVERRIDE LOGGED · GATE HOLDS';
  return 'HELD';
}
