import { coarsen, isCoarsened } from '../data-nest/geo';
import { ownsPrivateItem, schemaMissing } from './privateSpace';

export const PRIVATE_NEST_MIGRATION = '20261229230000_landing_stone_private_nests.sql';
export const NEST_PLACE_LABEL = 'Grand Junction, CO';
export const NEST_EMPTY =
  'Your Data Nest is empty. Save Grand Junction, CO to see live weather, roads, and quakes for that area. Other members cannot see your nest.';
export const NEST_AWAITING =
  'Your Data Nest is not open yet. Nothing from anyone else is shown.';
export const NEST_READ_FAILED =
  'Your Data Nest could not be read. Nothing from anyone else is shown.';

export type NestPlace = {
  label: string;
  lat: number;
  lon: number;
};

export type NestPin = {
  id: number;
  feedId: string;
  title: string;
  sourceName: string;
  sourceUrl: string;
  issuedAt: string | null;
};

export type PrivateNestView = {
  ready: boolean;
  empty: boolean;
  place: NestPlace | null;
  pins: NestPin[];
  note: string;
};

export { schemaMissing };

export function grandJunctionPlace(): NestPlace {
  const cell = coarsen(39.0639, -108.5506);
  return { label: NEST_PLACE_LABEL, lat: cell.lat, lon: cell.lon };
}

export function emptyPrivateNest(ready: boolean, note: string): PrivateNestView {
  return { ready, empty: true, place: null, pins: [], note };
}

export function livePrivateNest(place: NestPlace | null, pins: NestPin[]): PrivateNestView {
  const empty = place === null && pins.length === 0;
  return {
    ready: true,
    empty,
    place,
    pins,
    note: empty ? NEST_EMPTY : 'This is your private Data Nest. Only you can see the place and pins you keep here.',
  };
}

export function placeFromRow(row: {
  subject_id?: unknown;
  place_label?: unknown;
  lat?: unknown;
  lon?: unknown;
}, subject: string): NestPlace | null {
  if (!ownsPrivateItem(subject, row.subject_id)) return null;
  if (row.place_label !== NEST_PLACE_LABEL) return null;
  const lat = Number(row.lat);
  const lon = Number(row.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || !isCoarsened(lat, lon)) return null;
  return { label: NEST_PLACE_LABEL, lat, lon };
}

export function pinFromRow(row: {
  id?: unknown;
  subject_id?: unknown;
  feed_id?: unknown;
  title?: unknown;
  source_name?: unknown;
  source_url?: unknown;
  issued_at?: unknown;
}, subject: string): NestPin | null {
  if (!ownsPrivateItem(subject, row.subject_id)) return null;
  if (typeof row.id !== 'number' || row.id < 1) return null;
  if (typeof row.feed_id !== 'string' || !row.feed_id.trim()) return null;
  if (typeof row.title !== 'string' || !row.title.trim()) return null;
  if (typeof row.source_name !== 'string' || !row.source_name.trim()) return null;
  if (typeof row.source_url !== 'string' || !row.source_url.trim()) return null;
  return {
    id: row.id,
    feedId: row.feed_id.trim(),
    title: row.title.trim(),
    sourceName: row.source_name.trim(),
    sourceUrl: row.source_url.trim(),
    issuedAt: typeof row.issued_at === 'string' && row.issued_at.trim() ? row.issued_at : null,
  };
}

export function cleanNestPin(input: unknown): { ok: true; pin: Omit<NestPin, 'id'> } | { ok: false; error: string } {
  if (!input || typeof input !== 'object') return { ok: false, error: 'Choose a live feed item to pin.' };
  const body = input as Record<string, unknown>;
  const feedId = typeof body.feedId === 'string' ? body.feedId.trim() : '';
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const sourceName = typeof body.sourceName === 'string' ? body.sourceName.trim() : '';
  const sourceUrl = typeof body.sourceUrl === 'string' ? body.sourceUrl.trim() : '';
  if (!feedId || !title || !sourceName || !sourceUrl) return { ok: false, error: 'Choose a live feed item to pin.' };
  if (feedId.length > 160 || title.length > 200 || sourceName.length > 120 || sourceUrl.length > 400) {
    return { ok: false, error: 'That feed item is too long to pin.' };
  }
  if (!/^https:\/\//.test(sourceUrl)) return { ok: false, error: 'Pin only a feed with a public source link.' };
  return {
    ok: true,
    pin: {
      feedId,
      title,
      sourceName,
      sourceUrl,
      issuedAt: typeof body.issuedAt === 'string' && body.issuedAt.trim() ? body.issuedAt.trim() : null,
    },
  };
}
