/**
 * Live telemetry status for the 3D compass cockpit.
 * Realtime is used only when the public Supabase client is configured.
 * Empty or unconfigured feeds stay honest. Nothing here invents a point.
 */

export const STREAM_STATUSES = [
  'Live stream',
  'Live refresh',
  'Degraded',
  'Dark / Offline',
  'Telemetry not configured',
] as const;

export type StreamStatus = (typeof STREAM_STATUSES)[number];

export const PULSE_MS = 4500;
export const REFRESH_MS = 20000;
export const BACKOFF_CAP_MS = 60000;

export type StreamInput = {
  online: boolean;
  degradedLink: boolean;
  realtimeConfigured: boolean;
  realtimeSubscribed: boolean;
  lastFetchOk: boolean | null;
  consecutiveFailures: number;
};

export function streamStatus(input: StreamInput): StreamStatus {
  if (!input.online) return 'Dark / Offline';
  if (input.degradedLink) return 'Degraded';
  if (input.realtimeSubscribed) return 'Live stream';
  if (input.lastFetchOk === true) return 'Live refresh';
  if (!input.realtimeConfigured) return 'Telemetry not configured';
  if (input.consecutiveFailures >= 2 || input.lastFetchOk === false) return 'Degraded';
  return 'Live refresh';
}

export function nextBackoffMs(failures: number, baseMs = REFRESH_MS): number {
  const n = Number.isFinite(failures) ? Math.max(0, Math.floor(failures)) : 0;
  if (n < 1) return baseMs;
  return Math.min(BACKOFF_CAP_MS, baseMs * 2 ** Math.min(n, 4));
}

export function shouldPauseStream(hidden: boolean, online: boolean): boolean {
  return hidden || !online;
}

export type HexPulseSeed = {
  hex: string;
  count: number;
  kinds: string;
};

export function changedHexIds(previous: HexPulseSeed[], next: HexPulseSeed[]): string[] {
  const before = new Map(previous.map((row) => [row.hex, `${row.count}|${row.kinds}`]));
  const changed: string[] = [];
  for (const row of next) {
    const prior = before.get(row.hex);
    if (prior !== `${row.count}|${row.kinds}`) changed.push(row.hex);
  }
  return changed;
}

export function stillPulsing(updatedAt: number, now: number, windowMs = PULSE_MS): boolean {
  return now - updatedAt >= 0 && now - updatedAt < windowMs;
}

export function formatLocalStamp(value: string | number | Date | null | undefined, locale?: string): string {
  if (value == null || value === '') return 'not updated yet';
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) return 'not updated yet';
  return date.toLocaleString(locale, {
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
    month: 'short',
    day: 'numeric',
  });
}

export function realtimeConfigured(url: string | undefined, key: string | undefined): boolean {
  return Boolean((url || '').trim() && (key || '').trim());
}
