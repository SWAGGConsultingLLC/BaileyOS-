/**
 * Local Witness Log for Age Gate OS.
 * Every steward override, including self-attestation acceptance, writes a PII-free entry.
 * Entries expire after 28 days. Raw issuer signatures, birth years, and linkable nullifiers are never stored.
 */

import type { OperatingMode } from '../drone/continuity';
import {
  isCredentialTrust,
  isOperationalAssurance,
  isVerificationValidity,
  type CredentialTrust,
  type OperationalAssurance,
  type VerificationValidity,
} from './assurance';
import { RETENTION_MS, containsPii, expiresAt, isExpired } from './retention';

export const WITNESS_KEY = 'baileyos_age_gate_witness_v1';

export const WITNESS_ACTIONS = ['steward-override', 'self-attestation-acceptance', 'hold'] as const;
export type WitnessAction = (typeof WITNESS_ACTIONS)[number];

const FORBIDDEN_KEYS = [
  'birthYear',
  'birth_year',
  'dob',
  'dateOfBirth',
  'birthDate',
  'birth_date',
  'signature',
  'issuerSignature',
  'rawSignature',
  'nullifier',
  'linkableNullifier',
  'name',
  'email',
  'governmentId',
] as const;

export type WitnessEntry = {
  id: string;
  recordedAt: number;
  expiresAt: number;
  action: WitnessAction;
  verificationValidity: VerificationValidity;
  credentialTrust: CredentialTrust;
  operationalAssurance: OperationalAssurance;
  failClosed: boolean;
  authority: 'steward-logged';
  mode: OperatingMode;
};

export function containsForbiddenWitnessFields(value: unknown): boolean {
  if (!value || typeof value !== 'object') return false;
  if (containsPii(value)) return true;
  const record = value as Record<string, unknown>;
  return FORBIDDEN_KEYS.some((key) => key in record && record[key] != null && record[key] !== '');
}

export function isWitnessAction(value: unknown): value is WitnessAction {
  return value === 'steward-override' || value === 'self-attestation-acceptance' || value === 'hold';
}

export function buildWitnessEntry(input: {
  id: string;
  recordedAt: number;
  action: WitnessAction;
  verificationValidity: VerificationValidity;
  credentialTrust: CredentialTrust;
  operationalAssurance: OperationalAssurance;
  failClosed: boolean;
  mode: OperatingMode;
}): WitnessEntry {
  return {
    id: input.id,
    recordedAt: input.recordedAt,
    expiresAt: expiresAt(input.recordedAt),
    action: input.action,
    verificationValidity: input.verificationValidity,
    credentialTrust: input.credentialTrust,
    operationalAssurance: input.operationalAssurance,
    failClosed: input.failClosed,
    authority: 'steward-logged',
    mode: input.mode,
  };
}

function parseEntry(value: unknown, now: number): WitnessEntry | null {
  if (!value || typeof value !== 'object') return null;
  if (containsForbiddenWitnessFields(value)) return null;
  const parsed = value as Partial<WitnessEntry> & Record<string, unknown>;
  if (typeof parsed.id !== 'string' || parsed.id.length < 1 || parsed.id.length > 80) return null;
  if (typeof parsed.recordedAt !== 'number' || typeof parsed.expiresAt !== 'number') return null;
  if (!isWitnessAction(parsed.action)) return null;
  if (!isVerificationValidity(parsed.verificationValidity)) return null;
  if (!isCredentialTrust(parsed.credentialTrust)) return null;
  if (!isOperationalAssurance(parsed.operationalAssurance)) return null;
  if (typeof parsed.failClosed !== 'boolean') return null;
  if (parsed.authority !== 'steward-logged') return null;
  if (parsed.mode !== 'online' && parsed.mode !== 'degraded' && parsed.mode !== 'dark') return null;
  if (parsed.expiresAt !== expiresAt(parsed.recordedAt)) return null;
  if (isExpired(parsed.expiresAt, now)) return null;
  if (now - parsed.recordedAt >= RETENTION_MS) return null;
  return {
    id: parsed.id,
    recordedAt: parsed.recordedAt,
    expiresAt: parsed.expiresAt,
    action: parsed.action,
    verificationValidity: parsed.verificationValidity,
    credentialTrust: parsed.credentialTrust,
    operationalAssurance: parsed.operationalAssurance,
    failClosed: parsed.failClosed,
    authority: 'steward-logged',
    mode: parsed.mode,
  };
}

export function readWitnessLog(
  storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null,
  now: number,
): WitnessEntry[] {
  if (!storage) return [];
  const raw = storage.getItem(WITNESS_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) {
      storage.removeItem(WITNESS_KEY);
      return [];
    }
    const kept = parsed
      .map((entry) => parseEntry(entry, now))
      .filter((entry): entry is WitnessEntry => entry != null);
    if (kept.length === 0) {
      storage.removeItem(WITNESS_KEY);
      return [];
    }
    if (kept.length !== parsed.length) {
      storage.setItem(WITNESS_KEY, JSON.stringify(kept));
    }
    return kept;
  } catch {
    storage.removeItem(WITNESS_KEY);
    return [];
  }
}

export function appendWitnessEntry(
  storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null,
  entry: WitnessEntry,
  now: number,
): WitnessEntry[] {
  if (!storage) return [];
  if (containsForbiddenWitnessFields(entry)) return readWitnessLog(storage, now);
  const current = readWitnessLog(storage, now);
  const next = [...current, entry];
  storage.setItem(WITNESS_KEY, JSON.stringify(next));
  return next;
}

export function clearWitnessLog(storage: Pick<Storage, 'removeItem'> | null): void {
  storage?.removeItem(WITNESS_KEY);
}

export function purgeExpiredWitnessLog(
  storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null,
  now: number,
): boolean {
  if (!storage) return false;
  const before = storage.getItem(WITNESS_KEY);
  const kept = readWitnessLog(storage, now);
  return before != null && kept.length === 0;
}
