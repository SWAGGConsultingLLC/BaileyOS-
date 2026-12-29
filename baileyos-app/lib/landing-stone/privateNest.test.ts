import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  NEST_AWAITING,
  NEST_EMPTY,
  NEST_PIN_RETENTION,
  PRIVATE_NEST_MIGRATION,
  cleanNestPin,
  cleanNestPlace,
  emptyPrivateNest,
  inColorado,
  inUnitedStates,
  nestFeedCoverage,
  pinCutoffIso,
  pinFromRow,
  placeFromRow,
} from './privateNest.ts';

const MEMBER = '11111111-1111-4111-8111-111111111111';
const OTHER = '22222222-2222-4222-8222-222222222222';

test('a member nest keeps only that member place and pins', () => {
  const place = cleanNestPlace({ label: 'Denver, CO', lat: 39.7392, lon: -104.9903 });
  assert.equal(place.ok, true);
  if (!place.ok) return;
  assert.equal(place.place.label, 'Denver, CO');
  assert.equal(place.place.lat, 39.74);
  assert.equal(place.place.lon, -104.99);
  assert.equal(placeFromRow({ subject_id: OTHER, place_label: 'Denver, CO', lat: 39.74, lon: -104.99 }, MEMBER), null);
  assert.equal(placeFromRow({ subject_id: MEMBER, place_label: 'Denver, CO', lat: 39.74, lon: -104.99 }, MEMBER)?.label, 'Denver, CO');
  assert.equal(pinFromRow({
    id: 1,
    subject_id: OTHER,
    feed_id: 'nws-1',
    title: 'Other pin',
    source_name: 'NWS',
    source_url: 'https://api.weather.gov/alerts',
    issued_at: '2026-12-29T00:00:00Z',
  }, MEMBER), null);
});

test('a place is coarsened and rejected when it is off the map', () => {
  assert.equal(cleanNestPlace({ label: 'Paris', lat: 48.8566, lon: 2.3522 }).ok, true);
  assert.equal(cleanNestPlace({ label: '', lat: 39.74, lon: -104.99 }).ok, false);
  assert.equal(cleanNestPlace({ label: 'Nowhere', lat: 99, lon: 0 }).ok, false);
});

test('feeds that do not cover a place stay hidden', () => {
  assert.equal(inUnitedStates(39.74, -104.99), true);
  assert.equal(inColorado(39.74, -104.99), true);
  assert.equal(inUnitedStates(48.86, 2.35), false);
  const paris = nestFeedCoverage({ label: 'Paris', lat: 48.86, lon: 2.35 });
  assert.equal(paris.allow({ id: 'q', layer: 'quakes', title: 'Quake', sourceName: 'USGS', sourceUrl: 'https://earthquake.usgs.gov/' }), true);
  assert.equal(paris.allow({ id: 'w', layer: 'nws', title: 'Weather', sourceName: 'NWS', sourceUrl: 'https://api.weather.gov/' }), false);
  assert.equal(paris.allow({ id: 'r', layer: 'roads', title: 'Road', sourceName: 'CDOT', sourceUrl: 'https://maps.codot.gov/' }), false);
  assert.match(paris.notes.join(' '), /United States/);
  const denver = nestFeedCoverage({ label: 'Denver, CO', lat: 39.74, lon: -104.99 });
  assert.equal(denver.allow({ id: 'r', layer: 'roads', title: 'Road', sourceName: 'CDOT', sourceUrl: 'https://maps.codot.gov/' }), true);
  const seattle = nestFeedCoverage({ label: 'Seattle, WA', lat: 47.61, lon: -122.33 });
  assert.equal(seattle.allow({ id: 'w', layer: 'nws', title: 'Weather', sourceName: 'NWS', sourceUrl: 'https://api.weather.gov/' }), true);
  assert.equal(seattle.allow({ id: 'r', layer: 'roads', title: 'Road', sourceName: 'CDOT', sourceUrl: 'https://maps.codot.gov/' }), false);
});

test('a missing nest table fails closed to an empty nest', () => {
  const nest = emptyPrivateNest(false, NEST_AWAITING);
  assert.equal(nest.ready, false);
  assert.equal(nest.empty, true);
  assert.equal(nest.place, null);
  assert.deepEqual(nest.pins, []);
  assert.equal(nest.note, NEST_AWAITING);
  assert.match(NEST_EMPTY, /Your Data Nest is empty/);
  assert.match(NEST_PIN_RETENTION, /28 days/);
  assert.equal(pinCutoffIso(new Date('2026-12-29T00:00:00.000Z')), '2026-12-01T00:00:00.000Z');
});

test('a pin keeps the live source and rejects a missing source', () => {
  assert.equal(cleanNestPin({
    feedId: 'nws-1',
    title: 'Winter weather',
    sourceName: 'National Weather Service',
    sourceUrl: 'https://api.weather.gov/alerts',
    issuedAt: '2026-12-29T00:00:00Z',
  }).ok, true);
  assert.equal(cleanNestPin({ feedId: 'nws-1', title: 'Winter weather' }).ok, false);
});

test('private nest sources stay server-scoped, unapplied, and free of banned copy', () => {
  const files = [
    'lib/landing-stone/privateNest.ts',
    'lib/landing-stone/privateNestStore.ts',
    'app/api/landing-stone/workspace/route.ts',
    'components/landing-stone/WorkspaceView.tsx',
    `supabase/migrations/${PRIVATE_NEST_MIGRATION}`,
  ].map(file => readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8')).join('\n');
  const route = readFileSync(new URL('../../app/api/landing-stone/workspace/route.ts', import.meta.url), 'utf8');
  const store = readFileSync(new URL('./privateNestStore.ts', import.meta.url), 'utf8');
  const view = readFileSync(new URL('../../components/landing-stone/WorkspaceView.tsx', import.meta.url), 'utf8');
  const sql = readFileSync(new URL(`../../supabase/migrations/${PRIVATE_NEST_MIGRATION}`, import.meta.url), 'utf8');
  assert.match(route, /readPrivateNest/);
  assert.match(route, /save_private_nest_place/);
  assert.match(route, /clear_private_nest_place/);
  assert.match(route, /pin_private_nest_feed/);
  assert.match(route, /unpin_private_nest_feed/);
  assert.match(store, /\.eq\('subject_id', subject\)/);
  assert.match(store, /subject_id: subject/);
  assert.match(store, /purgeOldPins/);
  assert.match(view, /LIVE DATA/);
  assert.match(view, /Your Data Nest/);
  assert.match(view, /Save my place/);
  assert.match(view, /28 days/);
  assert.equal(view.includes('Save Grand Junction, CO'), false);
  assert.equal(sql.includes("place_label = 'Grand Junction, CO'"), false);
  assert.match(sql, /NOT APPLIED/);
  assert.match(sql, /force row level security/);
  assert.match(sql, /grant select, insert, update, delete on table public.landing_stone_private_nests to service_role/);
  assert.match(sql, /grant select, insert, delete on table public.landing_stone_private_nest_pins to service_role/);
  assert.equal(sql.includes('age_verifications'), false);
  assert.equal(sql.includes('age_assertions'), false);
  assert.equal(/\bproof\b/i.test(files), false);
  assert.equal(/tamper-proof/i.test(files), false);
  assert.equal(/\bSAFE\b/.test(files), false);
  assert.equal(/[\u2014\u2013]/.test(files), false);
});
