/**
 * Localized Signal Finder search for the 3D compass HUD.
 * Place chips reuse the Data Nest list. Coordinates stay coarsened.
 * Public HUD copy names Grand Junction, CO unless the viewer picks a chip or locks a coarsened area.
 */

import { coarsen, isCoarsened } from '@/lib/data-nest/geo';
import { CONFIG } from '@/lib/config';
import { GRAND_JUNCTION } from './hexGrid';

export const PUBLIC_PLACE_NAME = GRAND_JUNCTION.name;

export const PLACE_CHIPS = [
  { name: 'Grand Junction, CO', lat: 39.06, lon: -108.55 },
  { name: 'Fruita, CO', lat: 39.16, lon: -108.73 },
  { name: 'Palisade, CO', lat: 39.11, lon: -108.35 },
  { name: 'Rifle, CO', lat: 39.53, lon: -107.78 },
  { name: 'Glenwood Springs, CO', lat: 39.55, lon: -107.32 },
  { name: 'Moab, UT', lat: 38.57, lon: -109.55 },
  { name: 'Green River, UT', lat: 39.00, lon: -110.16 },
] as const;

/** Same quantized radius steps Data Nest uses, plus the cockpit default of 80 km. */
export const RADIUS_BANDS_KM = [25, 50, 75, 80, 100, 125, 150] as const;
export const DEFAULT_RADIUS_KM = 80;
export const PLACEMENT_VIEW_CAP_KM = 80;

export const SIGNAL_CATEGORIES = ['quakes', 'nws', 'roads', 'amber', 'silver', 'observation', 'placement'] as const;
export type SignalCategory = (typeof SIGNAL_CATEGORIES)[number];

export type SearchCenter = {
  lat: number;
  lon: number;
  name: string;
  source: 'default' | 'chip' | 'lookup' | 'lock';
};

export type LiveSignal = {
  id: string;
  kind: string;
  title: string;
  layer?: string;
};

const CARDINALS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as const;

export function defaultCenter(): SearchCenter {
  return { lat: 39.06, lon: -108.55, name: PUBLIC_PLACE_NAME, source: 'default' };
}

export function coarsenedCenter(lat: number, lon: number, name: string, source: SearchCenter['source']): SearchCenter | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  const cell = coarsen(lat, lon);
  if (!isCoarsened(cell.lat, cell.lon)) return null;
  return { lat: cell.lat, lon: cell.lon, name, source };
}

export function matchPlaceChip(query: string): SearchCenter | null {
  const needle = query.trim().toLowerCase();
  if (needle.length < 2) return null;
  const chip = PLACE_CHIPS.find((place) => place.name.toLowerCase() === needle || place.name.toLowerCase().startsWith(needle));
  if (!chip) return null;
  return coarsenedCenter(chip.lat, chip.lon, chip.name, 'chip');
}

export function clampRadiusKm(value: unknown): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return DEFAULT_RADIUS_KM;
  let best: number = RADIUS_BANDS_KM[0];
  let gap = Math.abs(n - best);
  for (const band of RADIUS_BANDS_KM) {
    const next = Math.abs(n - band);
    if (next < gap) {
      best = band;
      gap = next;
    }
  }
  return best;
}

export function viewBoxForRadius(center: { lat: number; lon: number }, radiusKm: number): {
  west: number;
  south: number;
  east: number;
  north: number;
} {
  const spanKm = Math.min(PLACEMENT_VIEW_CAP_KM, Math.max(10, radiusKm));
  const half = spanKm / 2;
  const dLat = half / 110.574;
  const mid = center.lat * Math.PI / 180;
  const dLon = half / Math.max(0.2, 111.32 * Math.cos(mid));
  return {
    west: Number((center.lon - dLon).toFixed(2)),
    south: Number((center.lat - dLat).toFixed(2)),
    east: Number((center.lon + dLon).toFixed(2)),
    north: Number((center.lat + dLat).toFixed(2)),
  };
}

export function cardinalFromBearing(bearing: number): (typeof CARDINALS)[number] {
  const deg = ((bearing % 360) + 360) % 360;
  return CARDINALS[Math.round(deg / 45) % 8];
}

export function formatBearing(bearing: number): string {
  const deg = Math.round(((bearing % 360) + 360) % 360);
  return `${String(deg).padStart(3, '0')}° ${cardinalFromBearing(deg)}`;
}

export function distanceBandKm(distanceKm: number, bandKm = CONFIG.bandKm): number {
  const band = Number.isFinite(bandKm) && bandKm > 0 ? bandKm : 5;
  const km = Number.isFinite(distanceKm) ? Math.max(0, distanceKm) : 0;
  return Math.floor(km / band) * band;
}

export function formatDistanceBand(distanceKm: number, bandKm = CONFIG.bandKm): string {
  const start = distanceBandKm(distanceKm, bandKm);
  const band = Number.isFinite(bandKm) && bandKm > 0 ? bandKm : 5;
  return `${start}–${start + band} km band`;
}

export function normalizeCategory(value: string): string {
  const kind = value.trim().toLowerCase();
  if (kind === 'quake' || kind === 'quakes') return 'quakes';
  if (kind === 'weather' || kind === 'nws') return 'nws';
  if (kind === 'closure' || kind === 'crash' || kind === 'chain' || kind === 'roads') return 'roads';
  if (kind === 'amber') return 'amber';
  if (kind === 'silver') return 'silver';
  if (kind === 'observation') return 'observation';
  if (kind === 'placement') return 'placement';
  return kind || 'feed';
}

export function signalMatches(
  signal: LiveSignal,
  query: string,
  category: string | null,
): boolean {
  if (category && normalizeCategory(signal.layer || signal.kind) !== normalizeCategory(category)) return false;
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  const hay = `${signal.title} ${signal.kind} ${signal.layer || ''} ${signal.id}`.toLowerCase();
  return hay.includes(needle);
}

export function filterSignals<T extends LiveSignal>(
  signals: T[],
  query: string,
  category: string | null,
): T[] {
  return signals.filter((signal) => signalMatches(signal, query, category));
}

export function hudPlaceLabel(center?: SearchCenter): string {
  if (center && center.source !== 'default' && center.name.trim()) return center.name.trim();
  return PUBLIC_PLACE_NAME;
}

export function liveSignalCountLabel(count: number): string {
  if (count < 1) return '0 live signals in radius';
  return `${count} live signal${count === 1 ? '' : 's'} in radius`;
}
