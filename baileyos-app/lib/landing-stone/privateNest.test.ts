import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  NEST_AWAITING,
  NEST_EMPTY,
  NEST_PLACE_LABEL,
  PRIVATE_NEST_MIGRATION,
  cleanNestPin,
  emptyPrivateNest,
  grandJunctionPlace,
  pinFromRow,
  placeFromRow,
} from './privateNest.ts';

const MEMBER = '11111111-1111-4111-8111-111111111111';
const OTHER = '22222222-2222-4222-8222-222222222222';

test('a member nest keeps only that member place and pins', () => {
  const place = grandJunctionPlace();
  assert.equal(place.label, NEST_PLACE_LABEL);
  assert.equal(place.label, 'Grand Junction, CO');
  assert.equal(placeFromRow({ subject_id: OTHER, place_label: NEST_PLACE_LABEL, lat: place.lat, lon: place.lon }, MEMBER), null);
  assert.equal(placeFromRow({ subject_id: MEMBER, place_label: NEST_PLACE_LABEL, lat: place.lat, lon: place.lon }, MEMBER)?.label, NEST_PLACE_LABEL);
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

test('a missing nest table fails closed to an empty nest', () => {
  const nest = emptyPrivateNest(false, NEST_AWAITING);
  assert.equal(nest.ready, false);
  assert.equal(nest.empty, true);
  assert.equal(nest.place, null);
  assert.deepEqual(nest.pins, []);
  assert.equal(nest.note, NEST_AWAITING);
  assert.match(NEST_EMPTY, /Your Data Nest is empty/);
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
  assert.match(route, /pin_private_nest_feed/);
  assert.match(store, /\.eq\('subject_id', subject\)/);
  assert.match(store, /subject_id: subject/);
  assert.match(view, /LIVE DATA/);
  assert.match(view, /Your Data Nest/);
  assert.equal(view.includes('DEMONSTRATION'), false);
  assert.match(sql, /NOT APPLIED/);
  assert.match(sql, /force row level security/);
  assert.equal(sql.includes('age_verifications'), false);
  assert.equal(sql.includes('age_assertions'), false);
  assert.equal(/\bproof\b/i.test(files), false);
  assert.equal(/tamper-proof/i.test(files), false);
  assert.equal(/\bSAFE\b/.test(files), false);
  assert.equal(/[\u2014\u2013]/.test(files), false);
});
