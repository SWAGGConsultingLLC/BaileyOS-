/**
 * Live H3 hex telemetry for the 3D compass ui.view.
 * Hexes come only from real feed points and public placement neighborhoods.
 * An empty list stays empty. Nothing here invents a point.
 */

import { cellToBoundary, latLngToCell } from 'h3-js';
import { H3_RES } from '@/lib/neighborhood';

export const GRAND_JUNCTION = { lat: 39.0639, lon: -108.5506, name: 'Grand Junction, CO' } as const;

/** About 70 km across, inside the placements 80 km view cap. */
export const GRAND_JUNCTION_VIEW = {
  west: -108.90,
  south: 38.85,
  east: -108.20,
  north: 39.30,
} as const;

export const UI_VIEW_PITCH = 68;
export const UI_VIEW_ZOOM = 12.05;

export type LivePoint = {
  id: string;
  lat: number;
  lon: number;
  kind: string;
  weight?: number;
  title?: string;
  layer?: string;
  sourceUrl?: string;
  sourceName?: string;
  issuedAt?: string | null;
};

export type PlacementNeighborhood = {
  hex: string;
  phones: number;
};

export type HexCell = {
  hex: string;
  count: number;
  kinds: string[];
  height: number;
  color: string;
};

export type HexFeature = {
  type: 'Feature';
  id: string;
  properties: { hex: string; count: number; height: number; color: string; kinds: string; pulse: number };
  geometry: { type: 'Polygon'; coordinates: [number, number][][] };
};

const KIND_COLOR: Record<string, string> = {
  placement: '#C9943A',
  quake: '#7dd3fc',
  weather: '#fbbf24',
  nws: '#fbbf24',
  roads: '#fb7185',
  amber: '#f97316',
  silver: '#e2e8f0',
  observation: '#67e8f9',
};

export function isLiveCoordinate(lat: unknown, lon: unknown): lat is number {
  return typeof lat === 'number' && typeof lon === 'number'
    && Number.isFinite(lat) && Number.isFinite(lon)
    && lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180
    && !(lat === 0 && lon === 0);
}

export function hexHeight(count: number): number {
  const n = Number.isFinite(count) ? Math.max(0, count) : 0;
  return Math.min(420, 36 + n * 48);
}

export function hexColor(kinds: string[]): string {
  if (kinds.includes('placement')) return KIND_COLOR.placement;
  for (const kind of kinds) {
    if (KIND_COLOR[kind]) return KIND_COLOR[kind];
  }
  return '#C9943A';
}

function addCell(cells: Map<string, HexCell>, hex: string, kind: string, weight: number) {
  const current = cells.get(hex) || { hex, count: 0, kinds: [], height: 0, color: KIND_COLOR.placement };
  current.count += weight;
  if (!current.kinds.includes(kind)) current.kinds.push(kind);
  current.height = hexHeight(current.count);
  current.color = hexColor(current.kinds);
  cells.set(hex, current);
}

export function cellsFromLiveData(
  points: LivePoint[],
  neighborhoods: PlacementNeighborhood[],
): HexCell[] {
  const cells = new Map<string, HexCell>();
  for (const point of points) {
    if (!isLiveCoordinate(point.lat, point.lon)) continue;
    const hex = latLngToCell(point.lat, point.lon, H3_RES);
    addCell(cells, hex, point.kind || 'feed', point.weight && point.weight > 0 ? point.weight : 1);
  }
  for (const area of neighborhoods) {
    if (typeof area.hex !== 'string' || !area.hex) continue;
    const phones = typeof area.phones === 'number' && area.phones > 0 ? area.phones : 0;
    if (phones < 1) continue;
    addCell(cells, area.hex, 'placement', phones);
  }
  return [...cells.values()].sort((a, b) => a.hex.localeCompare(b.hex));
}

export function hexPolygon(hex: string): [number, number][] | null {
  try {
    const ring = cellToBoundary(hex).map(([lat, lon]) => [lon, lat] as [number, number]);
    if (ring.length < 3) return null;
    const first = ring[0];
    const last = ring[ring.length - 1];
    if (first[0] !== last[0] || first[1] !== last[1]) ring.push([first[0], first[1]]);
    return ring;
  } catch {
    return null;
  }
}

export function hexFeatureCollection(
  cells: HexCell[],
  pulseHexes: Iterable<string> = [],
): { type: 'FeatureCollection'; features: HexFeature[] } {
  const pulse = new Set(pulseHexes);
  const features: HexFeature[] = [];
  for (const cell of cells) {
    const ring = hexPolygon(cell.hex);
    if (!ring) continue;
    features.push({
      type: 'Feature',
      id: cell.hex,
      properties: {
        hex: cell.hex,
        count: cell.count,
        height: cell.height,
        color: pulse.has(cell.hex) ? '#f2e2c4' : cell.color,
        kinds: cell.kinds.join(','),
        pulse: pulse.has(cell.hex) ? 1 : 0,
      },
      geometry: { type: 'Polygon', coordinates: [ring] },
    });
  }
  return { type: 'FeatureCollection', features };
}

export function pointsByHex(points: LivePoint[]): Map<string, LivePoint[]> {
  const grouped = new Map<string, LivePoint[]>();
  for (const point of points) {
    if (!isLiveCoordinate(point.lat, point.lon)) continue;
    const hex = latLngToCell(point.lat, point.lon, H3_RES);
    const list = grouped.get(hex) || [];
    list.push(point);
    grouped.set(hex, list);
  }
  return grouped;
}

export function emptyLiveMessage(input: { feedsLoaded: boolean; placementsLoaded: boolean; hexCount: number }): string | null {
  if (input.hexCount > 0) return null;
  if (!input.feedsLoaded && !input.placementsLoaded) return 'Waiting for live feeds and placements.';
  if (!input.feedsLoaded) return 'Waiting for live feeds. Placement hexes are not on the map yet.';
  if (!input.placementsLoaded) return 'Waiting for placements. Feed hexes are not on the map yet.';
  return '0 live signals in radius. This is not an all-clear.';
}
