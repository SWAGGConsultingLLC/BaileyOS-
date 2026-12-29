import { coarsen, isCoarsened } from '../data-nest/geo';
import { hasBannedCopy, hasEmDash, hasSecretOrEmail } from './handover';
import { ownsPrivateItem, schemaMissing } from './privateSpace';

export const PRIVATE_NEST_MIGRATION = '20261229230000_landing_stone_private_nests.sql';
export const NEST_LABEL_MAX = 80;
export const NEST_PIN_DAYS = 28;
export const NEST_EMPTY =
  'Your Data Nest is empty. Save your own place to see live weather, roads, and quakes for that area. Other members cannot see your nest.';
export const NEST_AWAITING =
  'Your Data Nest is not open yet. Nothing from anyone else is shown.';
export const NEST_READ_FAILED =
  'Your Data Nest could not be read. Nothing from anyone else is shown.';
export const NEST_PIN_RETENTION =
  'Pins stay for 28 days. Older pins are removed when your nest is opened or changed.';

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

export type NestFeedLike = {
  id: string;
  layer?: string;
  title: string;
  summary?: string;
  sourceName: string;
  sourceUrl: string;
  issuedAt?: string | null;
};

export { schemaMissing };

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

export function cleanNestPlace(input: unknown): { ok: true; place: NestPlace } | { ok: false; error: string } {
  if (!input || typeof input !== 'object') return { ok: false, error: 'Enter a city or area, or allow your location.' };
  const body = input as Record<string, unknown>;
  const label = typeof body.label === 'string' ? body.label.trim() : '';
  if (!label) return { ok: false, error: 'Enter a city or area name.' };
  if (label.length > NEST_LABEL_MAX) return { ok: false, error: 'The place name is too long.' };
  if (hasEmDash(label)) return { ok: false, error: 'Use a comma, a period, or a colon in place of an em dash.' };
  if (hasBannedCopy(label)) return { ok: false, error: 'Use plain words in place of a banned word.' };
  if (hasSecretOrEmail(label)) return { ok: false, error: 'Leave out secrets, tokens, and email addresses.' };
  const lat = Number(body.lat);
  const lon = Number(body.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return { ok: false, error: 'Find the place first, then save it.' };
  if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return { ok: false, error: 'That place is outside the map.' };
  const cell = coarsen(lat, lon);
  return { ok: true, place: { label, lat: cell.lat, lon: cell.lon } };
}

export function placeFromRow(row: {
  subject_id?: unknown;
  place_label?: unknown;
  lat?: unknown;
  lon?: unknown;
}, subject: string): NestPlace | null {
  if (!ownsPrivateItem(subject, row.subject_id)) return null;
  if (typeof row.place_label !== 'string' || !row.place_label.trim()) return null;
  const lat = Number(row.lat);
  const lon = Number(row.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || !isCoarsened(lat, lon)) return null;
  if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return null;
  return { label: row.place_label.trim(), lat, lon };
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

export function pinCutoffIso(now = new Date()): string {
  return new Date(now.getTime() - NEST_PIN_DAYS * 24 * 60 * 60 * 1000).toISOString();
}

export function inUnitedStates(lat: number, lon: number): boolean {
  const lower = lat >= 24.4 && lat <= 49.4 && lon >= -124.8 && lon <= -66.9;
  const alaska = lat >= 51.2 && lat <= 71.5 && lon >= -179.2 && lon <= -129.0;
  const hawaii = lat >= 18.8 && lat <= 22.3 && lon >= -160.3 && lon <= -154.7;
  return lower || alaska || hawaii;
}

export function inColorado(lat: number, lon: number): boolean {
  return lat >= 36.99 && lat <= 41.01 && lon >= -109.06 && lon <= -102.04;
}

export function inColoradoOrUtah(lat: number, lon: number): boolean {
  const utah = lat >= 36.99 && lat <= 42.01 && lon >= -114.06 && lon <= -109.04;
  return inColorado(lat, lon) || utah;
}

export function nestFeedCoverage(place: NestPlace): { notes: string[]; allow: (item: NestFeedLike) => boolean } {
  const notes: string[] = [];
  const us = inUnitedStates(place.lat, place.lon);
  const mountain = inColoradoOrUtah(place.lat, place.lon);
  const colorado = inColorado(place.lat, place.lon);
  if (!us) notes.push('Weather and safety alerts are not available for this place. Those feeds cover the United States.');
  else if (!mountain) notes.push('Weather and safety alerts are not available for this place. This nest currently loads those feeds for Colorado and Utah only.');
  if (!colorado) notes.push('Colorado road alerts are not available for this place. That feed covers Colorado.');
  return {
    notes,
    allow: (item) => {
      const layer = item.layer || '';
      if (layer === 'quakes') return true;
      if (layer === 'roads') return colorado;
      if (layer === 'nws' || layer === 'amber' || layer === 'silver' || layer === 'observation') return us && mountain;
      return us;
    },
  };
}
