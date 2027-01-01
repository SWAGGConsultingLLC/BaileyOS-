import { RETENTION_MS, RETAINED_SOURCES, type NestSignal } from './types';

export function cutoffIso(now: Date, retentionMs = RETENTION_MS): string {
  return new Date(now.getTime() - retentionMs).toISOString();
}

export function isWithinRetention(occurredAt: string, now: Date, retentionMs = RETENTION_MS): boolean {
  const t = Date.parse(occurredAt);
  if (!Number.isFinite(t)) return false;
  return now.getTime() - t <= retentionMs;
}

/** Drop rows older than 28 days for sources that already use that window. Do not extend retention. */
export function respectRetention(rows: NestSignal[], now: Date): NestSignal[] {
  return rows.filter((row) => {
    if (!RETAINED_SOURCES.has(row.source)) return true;
    return isWithinRetention(row.occurred_at, now);
  });
}

export function parseSince(value: string | null, now: Date): Date | null {
  if (!value || !value.trim()) return null;
  const t = Date.parse(value);
  if (!Number.isFinite(t)) return null;
  const since = new Date(t);
  if (since.getTime() > now.getTime()) return now;
  return since;
}

export function inWindow(occurredAt: string, since: Date | null, now: Date): boolean {
  const t = Date.parse(occurredAt);
  if (!Number.isFinite(t)) return false;
  if (t > now.getTime() + 60_000) return false;
  if (since && t < since.getTime()) return false;
  return true;
}
