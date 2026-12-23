/**
 * 72 h credential freshness bound and Dark-mode continuity rules.
 * Remaining freshness is a clock reading.
 * Dark-mode revocation status is always Unknown.
 */

export const FRESHNESS_HOURS = 72;
export const FRESHNESS_MS = FRESHNESS_HOURS * 60 * 60 * 1000;
export const DEFAULT_CACHE_WARMING_HOURS = 12;
export const FRESHNESS_KEY = 'baileyos_age_gate_freshness_v1';
export const CACHE_WARMING_KEY = 'baileyos_age_gate_cache_warming_v1';

export type FreshnessRecord = {
  obtainedAt: number;
  expiresAt: number;
};

export function freshnessExpiresAt(obtainedAt: number): number {
  return obtainedAt + FRESHNESS_MS;
}

export function remainingFreshnessMs(obtainedAt: number, now: number): number {
  return Math.max(0, freshnessExpiresAt(obtainedAt) - now);
}

export function remainingFreshnessHours(obtainedAt: number, now: number): number {
  return remainingFreshnessMs(obtainedAt, now) / (60 * 60 * 1000);
}

export function isCredentialFresh(obtainedAt: number, now: number): boolean {
  return now < freshnessExpiresAt(obtainedAt) && now >= obtainedAt;
}

export function clampCacheWarmingHours(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_CACHE_WARMING_HOURS;
  return Math.min(FRESHNESS_HOURS, Math.max(1, Math.round(value)));
}

export function cacheWarmingWarning(remainingMs: number, warningHours: number): boolean {
  const bound = clampCacheWarmingHours(warningHours) * 60 * 60 * 1000;
  return remainingMs <= bound;
}

export function darkModeRevocationStatus(): 'Unknown' {
  return 'Unknown';
}

export function formatRemainingFreshness(remainingMs: number): string {
  const hours = remainingMs / (60 * 60 * 1000);
  const rounded = Math.round(hours * 10) / 10;
  return `${rounded} h remaining of the ${FRESHNESS_HOURS} h freshness bound`;
}

function parseFreshness(raw: string, now: number): FreshnessRecord | null {
  try {
    const parsed = JSON.parse(raw) as Partial<FreshnessRecord> & Record<string, unknown>;
    if (typeof parsed.obtainedAt !== 'number' || typeof parsed.expiresAt !== 'number') return null;
    if (parsed.expiresAt !== freshnessExpiresAt(parsed.obtainedAt)) return null;
    if ('birthYear' in parsed || 'signature' in parsed || 'nullifier' in parsed) return null;
    return { obtainedAt: parsed.obtainedAt, expiresAt: parsed.expiresAt };
  } catch {
    return null;
  }
}

export function readFreshness(
  storage: Pick<Storage, 'getItem' | 'removeItem'> | null,
  now: number,
): FreshnessRecord | null {
  if (!storage) return null;
  const raw = storage.getItem(FRESHNESS_KEY);
  if (!raw) return null;
  const record = parseFreshness(raw, now);
  if (!record) {
    storage.removeItem(FRESHNESS_KEY);
    return null;
  }
  return record;
}

export function writeFreshness(
  storage: Pick<Storage, 'setItem'> | null,
  obtainedAt: number,
): FreshnessRecord | null {
  if (!storage) return null;
  const record = { obtainedAt, expiresAt: freshnessExpiresAt(obtainedAt) };
  storage.setItem(FRESHNESS_KEY, JSON.stringify(record));
  return record;
}

export function readCacheWarmingHours(storage: Pick<Storage, 'getItem'> | null): number {
  if (!storage) return DEFAULT_CACHE_WARMING_HOURS;
  const raw = storage.getItem(CACHE_WARMING_KEY);
  if (!raw) return DEFAULT_CACHE_WARMING_HOURS;
  return clampCacheWarmingHours(Number(raw));
}

export function writeCacheWarmingHours(storage: Pick<Storage, 'setItem'> | null, hours: number): number {
  const next = clampCacheWarmingHours(hours);
  storage?.setItem(CACHE_WARMING_KEY, String(next));
  return next;
}

export function clearFreshnessState(
  storage: Pick<Storage, 'removeItem'> | null,
): void {
  storage?.removeItem(FRESHNESS_KEY);
  storage?.removeItem(CACHE_WARMING_KEY);
}
