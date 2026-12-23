/**
 * Tap-to-inspect readout for a quantized H3 hex.
 * Bearing and distance band are computed from the compass center.
 * The card never includes raw coordinates or personal details.
 */

import { cellToLatLng } from 'h3-js';
import { bearingDeg, haversineKm } from '@/lib/data-nest/geo';
import { formatBearing, formatDistanceBand } from './search';
import { formatLocalStamp } from './stream';

export type InspectSignal = {
  id: string;
  title: string;
  kind: string;
  sourceUrl?: string | null;
  sourceName?: string | null;
  issuedAt?: string | null;
};

export type HexInspect = {
  hex: string;
  count: number;
  kinds: string[];
  bearingDeg: number;
  bearingLabel: string;
  distanceBand: string;
  freshness: string;
  signals: InspectSignal[];
  sourceUrl: string | null;
};

const COORD_PAIR = /-?\d{1,3}\.\d{3,}/;

export function inspectHasRawCoordinates(text: string): boolean {
  return COORD_PAIR.test(text);
}

export function hexInspect(input: {
  hex: string;
  count: number;
  kinds: string[];
  center: { lat: number; lon: number };
  signals?: InspectSignal[];
  updatedAt?: string | number | Date | null;
}): HexInspect | null {
  if (typeof input.hex !== 'string' || !/^[0-9a-f]+$/i.test(input.hex)) return null;
  let lat: number;
  let lon: number;
  try {
    [lat, lon] = cellToLatLng(input.hex);
  } catch {
    return null;
  }
  const bearing = bearingDeg(input.center.lon, input.center.lat, lon, lat);
  const distanceKm = haversineKm(input.center.lon, input.center.lat, lon, lat);
  const signals = (input.signals || []).map((signal) => ({
    id: signal.id,
    title: signal.title,
    kind: signal.kind,
    sourceUrl: safeSourceUrl(signal.sourceUrl),
    sourceName: signal.sourceName || null,
    issuedAt: signal.issuedAt || null,
  }));
  const sourceUrl = signals.find((signal) => signal.sourceUrl)?.sourceUrl || null;
  return {
    hex: input.hex,
    count: input.count,
    kinds: input.kinds,
    bearingDeg: Math.round(bearing),
    bearingLabel: formatBearing(bearing),
    distanceBand: formatDistanceBand(distanceKm),
    freshness: formatLocalStamp(input.updatedAt ?? null),
    signals,
    sourceUrl,
  };
}

export function safeSourceUrl(value: unknown): string | null {
  if (typeof value !== 'string' || !value.trim()) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    return url.toString();
  } catch {
    return null;
  }
}

export function inspectSummary(readout: HexInspect): string {
  const kinds = readout.kinds.length ? readout.kinds.join(', ') : 'live';
  return `${readout.hex} · ${readout.bearingLabel} · ${readout.distanceBand} · ${readout.count} · ${kinds} · ${readout.freshness}`;
}
