/**
 * Optional on-device outcome cache. Local cache and any future sync queue expire after 28 days.
 * The cache stores a threshold outcome only. Birth year and other PII are never written.
 */

import type { OperatingMode } from '../drone/continuity';
import type { ThresholdOutcome } from './threshold';

export const RETENTION_DAYS = 28;
export const RETENTION_MS = RETENTION_DAYS * 24 * 60 * 60 * 1000;
export const CACHE_KEY = 'baileyos_age_gate_v1';

const PII_KEYS = [
  'birthYear',
  'birth_year',
  'dob',
  'dateOfBirth',
  'name',
  'email',
  'ip',
  'governmentId',
  'government_id',
] as const;

export type CachedOutcome = {
  outcome: Exclude<ThresholdOutcome, 'invalid'>;
  threshold: number;
  recordedAt: number;
  expiresAt: number;
  mode: OperatingMode;
  authorized: boolean;
};

export function expiresAt(recordedAt: number): number {
  return recordedAt + RETENTION_MS;
}

export function isExpired(expiry: number, now: number): boolean {
  return now >= expiry;
}

export function containsPii(value: unknown): boolean {
  if (!value || typeof value !== 'object') return false;
  const record = value as Record<string, unknown>;
  return PII_KEYS.some((key) => key in record && record[key] != null && record[key] !== '');
}

export function buildCachedOutcome(input: {
  outcome: Exclude<ThresholdOutcome, 'invalid'>;
  threshold: number;
  recordedAt: number;
  mode: OperatingMode;
  authorized: boolean;
}): CachedOutcome {
  return {
    outcome: input.outcome,
    threshold: input.threshold,
    recordedAt: input.recordedAt,
    expiresAt: expiresAt(input.recordedAt),
    mode: input.mode,
    authorized: input.authorized,
  };
}

function parseCached(raw: string, now: number): CachedOutcome | null {
  try {
    const parsed = JSON.parse(raw) as Partial<CachedOutcome> & Record<string, unknown>;
    if (containsPii(parsed)) return null;
    if (parsed.outcome !== 'above' && parsed.outcome !== 'below' && parsed.outcome !== 'boundary') return null;
    if (!Number.isInteger(parsed.threshold) || (parsed.threshold as number) < 1) return null;
    if (typeof parsed.recordedAt !== 'number' || typeof parsed.expiresAt !== 'number') return null;
    if (parsed.mode !== 'online' && parsed.mode !== 'degraded' && parsed.mode !== 'dark') return null;
    if (typeof parsed.authorized !== 'boolean') return null;
    if (parsed.expiresAt !== expiresAt(parsed.recordedAt)) return null;
    if (isExpired(parsed.expiresAt, now)) return null;
    return {
      outcome: parsed.outcome,
      threshold: parsed.threshold as number,
      recordedAt: parsed.recordedAt,
      expiresAt: parsed.expiresAt,
      mode: parsed.mode,
      authorized: parsed.authorized,
    };
  } catch {
    return null;
  }
}

export function readCache(storage: Pick<Storage, 'getItem' | 'removeItem'> | null, now: number): CachedOutcome | null {
  if (!storage) return null;
  const raw = storage.getItem(CACHE_KEY);
  if (!raw) return null;
  const cached = parseCached(raw, now);
  if (!cached) {
    storage.removeItem(CACHE_KEY);
    return null;
  }
  return cached;
}

export function writeCache(
  storage: Pick<Storage, 'setItem'> | null,
  entry: CachedOutcome,
): boolean {
  if (!storage) return false;
  if (containsPii(entry)) return false;
  storage.setItem(CACHE_KEY, JSON.stringify(entry));
  return true;
}

export function clearCache(storage: Pick<Storage, 'removeItem'> | null): void {
  storage?.removeItem(CACHE_KEY);
}

/** Drop expired local records. A cloud sync queue is not configured, so this is the only retention path. */
export function purgeExpiredCache(storage: Pick<Storage, 'getItem' | 'removeItem'> | null, now: number): boolean {
  const before = storage?.getItem(CACHE_KEY) ?? null;
  const kept = readCache(storage, now);
  return before != null && kept == null;
}
