/**
 * Member corridor, map, and Data Nest views frame on that member's own place.
 * Grand Junction, CO is only the fallback when the member has no place saved.
 * Another member never receives this frame.
 */

import { coarsen, isCoarsened } from '../data-nest/geo';
import type { NestPlace } from './privateNest';

export const FALLBACK_MEMBER_FRAME = {
  label: 'Grand Junction, CO',
  lat: 39.06,
  lon: -108.55,
  fallback: true,
} as const;

export type MemberFrame = {
  label: string;
  lat: number;
  lon: number;
  fallback: boolean;
};

export function memberFrame(place: NestPlace | null | undefined): MemberFrame {
  if (!place) return { ...FALLBACK_MEMBER_FRAME };
  const lat = Number(place.lat);
  const lon = Number(place.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return { ...FALLBACK_MEMBER_FRAME };
  const cell = isCoarsened(lat, lon) ? { lat, lon } : coarsen(lat, lon);
  if (cell.lat < -90 || cell.lat > 90 || cell.lon < -180 || cell.lon > 180) {
    return { ...FALLBACK_MEMBER_FRAME };
  }
  const label = typeof place.label === 'string' && place.label.trim() ? place.label.trim() : FALLBACK_MEMBER_FRAME.label;
  return { label, lat: cell.lat, lon: cell.lon, fallback: false };
}

export function memberFrameNote(frame: MemberFrame): string {
  if (frame.fallback) {
    return 'No place is saved. The corridor uses Grand Junction, CO as the fallback.';
  }
  return `Your corridor is centered on ${frame.label}. Other members cannot see this place.`;
}
