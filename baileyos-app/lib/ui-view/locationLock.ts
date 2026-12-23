/**
 * Opt-in location lock for the 3D compass.
 * The browser fix is coarsened at once. Raw coordinates are not stored.
 * A saved lock expires after the 28-day lunar cap.
 */

import { coarsen } from '@/lib/data-nest/geo';
import { RETENTION_DAYS, RETENTION_MS } from '@/lib/age-gate/retention';

export const LOCATION_LOCK_KEY = 'baileyos_ui_view_lock_v1';
export const LUNAR_CAP_DAYS = RETENTION_DAYS;
export const LUNAR_CAP_MS = RETENTION_MS;

export type LocationLock = {
  lat: number;
  lon: number;
  recordedAt: number;
  expiresAt: number;
};

export function coarsenFix(lat: number, lon: number): { lat: number; lon: number } | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return null;
  return coarsen(lat, lon);
}

export function makeLocationLock(lat: number, lon: number, now = Date.now()): LocationLock | null {
  const cell = coarsenFix(lat, lon);
  if (!cell) return null;
  return {
    lat: cell.lat,
    lon: cell.lon,
    recordedAt: now,
    expiresAt: now + LUNAR_CAP_MS,
  };
}

export function lockIsFresh(lock: LocationLock | null, now = Date.now()): lock is LocationLock {
  if (!lock) return false;
  if (!Number.isFinite(lock.lat) || !Number.isFinite(lock.lon)) return false;
  if (!Number.isFinite(lock.expiresAt) || now >= lock.expiresAt) return false;
  const cell = coarsenFix(lock.lat, lock.lon);
  return Boolean(cell && cell.lat === lock.lat && cell.lon === lock.lon);
}

export function parseLocationLock(value: unknown): LocationLock | null {
  if (!value || typeof value !== 'object') return null;
  const row = value as Record<string, unknown>;
  if (typeof row.lat !== 'number' || typeof row.lon !== 'number') return null;
  if (typeof row.recordedAt !== 'number' || typeof row.expiresAt !== 'number') return null;
  const lock = makeLocationLock(row.lat, row.lon, row.recordedAt);
  if (!lock) return null;
  if (lock.lat !== row.lat || lock.lon !== row.lon) return null;
  if (row.expiresAt !== lock.expiresAt) return null;
  return lock;
}

export function readLocationLock(
  storage: Pick<Storage, 'getItem' | 'removeItem'> | null,
  now = Date.now(),
): LocationLock | null {
  if (!storage) return null;
  try {
    const parsed = parseLocationLock(JSON.parse(storage.getItem(LOCATION_LOCK_KEY) || 'null'));
    if (!lockIsFresh(parsed, now)) {
      storage.removeItem(LOCATION_LOCK_KEY);
      return null;
    }
    return parsed;
  } catch {
    storage.removeItem(LOCATION_LOCK_KEY);
    return null;
  }
}

export function writeLocationLock(
  storage: Pick<Storage, 'setItem'> | null,
  lat: number,
  lon: number,
  now = Date.now(),
): LocationLock | null {
  const lock = makeLocationLock(lat, lon, now);
  if (!storage || !lock) return null;
  storage.setItem(LOCATION_LOCK_KEY, JSON.stringify(lock));
  return lock;
}

export function clearLocationLock(storage: Pick<Storage, 'removeItem'> | null): void {
  storage?.removeItem(LOCATION_LOCK_KEY);
}

export function lockContainsRawFix(serialized: string, rawLat: number, rawLon: number): boolean {
  return serialized.includes(String(rawLat)) || serialized.includes(String(rawLon));
}
