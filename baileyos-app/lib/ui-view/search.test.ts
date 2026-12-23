import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_RADIUS_KM,
  PLACE_CHIPS,
  PUBLIC_PLACE_NAME,
  cardinalFromBearing,
  clampRadiusKm,
  defaultCenter,
  distanceBandKm,
  filterSignals,
  formatBearing,
  formatDistanceBand,
  hudPlaceLabel,
  liveSignalCountLabel,
  matchPlaceChip,
  viewBoxForRadius,
} from './search.ts';
import {
  LUNAR_CAP_DAYS,
  lockContainsRawFix,
  makeLocationLock,
  parseLocationLock,
  readLocationLock,
  writeLocationLock,
} from './locationLock.ts';
import { hexInspect, inspectHasRawCoordinates, inspectSummary } from './inspect.ts';
import {
  changedHexIds,
  formatLocalStamp,
  nextBackoffMs,
  realtimeConfigured,
  shouldPauseStream,
  streamStatus,
} from './stream.ts';
import { latLngToCell } from 'h3-js';
import { H3_RES } from '../neighborhood.ts';

test('place chips stay coarsened and the public label stays Grand Junction, CO', () => {
  assert.equal(PUBLIC_PLACE_NAME, 'Grand Junction, CO');
  assert.equal(defaultCenter().name, 'Grand Junction, CO');
  assert.equal(hudPlaceLabel(defaultCenter()), 'Grand Junction, CO');
  assert.equal(PLACE_CHIPS[0].name, 'Grand Junction, CO');
  const fruita = matchPlaceChip('Fruita');
  assert.ok(fruita);
  assert.equal(fruita?.name, 'Fruita, CO');
  assert.equal(fruita?.lat, 39.16);
  assert.equal(fruita?.lon, -108.73);
  assert.equal(hudPlaceLabel(fruita!), 'Grand Junction, CO');
  assert.equal(matchPlaceChip('x'), null);
});

test('radius snaps to the quantized band model and the view stays inside the placement cap', () => {
  assert.equal(clampRadiusKm(80), 80);
  assert.equal(clampRadiusKm(27), 25);
  assert.equal(clampRadiusKm(148), 150);
  assert.equal(clampRadiusKm('nope'), DEFAULT_RADIUS_KM);
  const box = viewBoxForRadius({ lat: 39.06, lon: -108.55 }, 80);
  const heightKm = (box.north - box.south) * 110.574;
  const widthKm = (box.east - box.west) * 111.32 * Math.cos(39.06 * Math.PI / 180);
  assert.ok(heightKm <= 80.5);
  assert.ok(widthKm <= 80.5);
});

test('bearing readout and distance bands stay quantized', () => {
  assert.equal(cardinalFromBearing(0), 'N');
  assert.equal(cardinalFromBearing(44), 'NE');
  assert.equal(cardinalFromBearing(90), 'E');
  assert.equal(formatBearing(42.2), '042° NE');
  assert.equal(distanceBandKm(0), 0);
  assert.equal(distanceBandKm(4.9), 0);
  assert.equal(distanceBandKm(5), 5);
  assert.equal(formatDistanceBand(12.2), '10–15 km band');
});

test('keyword and category search keep only matching live signals', () => {
  const rows = [
    { id: 'nws-1', kind: 'nws', title: 'Winter Weather Advisory', layer: 'nws' },
    { id: 'q-1', kind: 'quake', title: 'M 2.1 Colorado', layer: 'quakes' },
    { id: 'p-1', kind: 'placement', title: 'neighborhood phones', layer: 'placement' },
  ];
  assert.deepEqual(filterSignals(rows, 'winter', null).map((row) => row.id), ['nws-1']);
  assert.deepEqual(filterSignals(rows, '', 'quakes').map((row) => row.id), ['q-1']);
  assert.deepEqual(filterSignals(rows, 'missing', null), []);
  assert.equal(liveSignalCountLabel(0), '0 live signals in radius');
  assert.equal(liveSignalCountLabel(1), '1 live signal in radius');
});

test('an opt-in lock stores only a coarsened cell and expires after 28 days', () => {
  assert.equal(LUNAR_CAP_DAYS, 28);
  const rawLat = 39.06391;
  const rawLon = -108.55064;
  const lock = makeLocationLock(rawLat, rawLon, 1_000);
  assert.ok(lock);
  assert.equal(lock?.lat, 39.06);
  assert.equal(lock?.lon, -108.55);
  const serialized = JSON.stringify(lock);
  assert.equal(lockContainsRawFix(serialized, rawLat, rawLon), false);
  assert.equal(parseLocationLock({ ...lock, lat: rawLat }), null);
  const store = new Map<string, string>();
  const storage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => { store.set(key, value); },
    removeItem: (key: string) => { store.delete(key); },
  };
  writeLocationLock(storage, rawLat, rawLon, 1_000);
  assert.ok(readLocationLock(storage, 1_000 + 1000));
  assert.equal(readLocationLock(storage, 1_000 + 28 * 24 * 60 * 60 * 1000), null);
});

test('hex inspect reports bearing and band without raw coordinates', () => {
  const hex = latLngToCell(39.07, -108.55, H3_RES);
  const readout = hexInspect({
    hex,
    count: 2,
    kinds: ['nws'],
    center: { lat: 39.06, lon: -108.55 },
    updatedAt: '2026-12-19T20:00:00Z',
    signals: [{ id: 'nws-1', title: 'Winter Weather Advisory', kind: 'nws', sourceUrl: 'https://api.weather.gov/alerts' }],
  });
  assert.ok(readout);
  assert.equal(readout?.hex, hex);
  assert.match(readout?.bearingLabel || '', /°/);
  assert.match(readout?.distanceBand || '', /km band/);
  const summary = inspectSummary(readout!);
  assert.equal(inspectHasRawCoordinates(summary), false);
  assert.equal(summary.includes('39.07'), false);
  assert.equal(summary.includes('-108.55'), false);
  assert.equal(hexInspect({ hex: 'nope', count: 1, kinds: [], center: { lat: 39.06, lon: -108.55 } }), null);
});

test('stream status, backoff, pause, and hex pulse stay honest', () => {
  assert.equal(streamStatus({
    online: false, degradedLink: false, realtimeConfigured: true, realtimeSubscribed: true, lastFetchOk: true, consecutiveFailures: 0,
  }), 'Dark / Offline');
  assert.equal(streamStatus({
    online: true, degradedLink: true, realtimeConfigured: true, realtimeSubscribed: false, lastFetchOk: true, consecutiveFailures: 0,
  }), 'Degraded');
  assert.equal(streamStatus({
    online: true, degradedLink: false, realtimeConfigured: true, realtimeSubscribed: true, lastFetchOk: true, consecutiveFailures: 0,
  }), 'Live stream');
  assert.equal(streamStatus({
    online: true, degradedLink: false, realtimeConfigured: false, realtimeSubscribed: false, lastFetchOk: true, consecutiveFailures: 0,
  }), 'Live refresh');
  assert.equal(streamStatus({
    online: true, degradedLink: false, realtimeConfigured: false, realtimeSubscribed: false, lastFetchOk: false, consecutiveFailures: 1,
  }), 'Telemetry not configured');
  assert.equal(streamStatus({
    online: true, degradedLink: false, realtimeConfigured: false, realtimeSubscribed: false, lastFetchOk: false, consecutiveFailures: 3,
  }), 'Telemetry not configured');
  assert.equal(nextBackoffMs(0), 20000);
  assert.ok(nextBackoffMs(3) > nextBackoffMs(1));
  assert.equal(nextBackoffMs(9), 60000);
  assert.equal(shouldPauseStream(true, true), true);
  assert.equal(shouldPauseStream(false, false), true);
  assert.equal(shouldPauseStream(false, true), false);
  assert.deepEqual(
    changedHexIds(
      [{ hex: 'a', count: 1, kinds: 'nws' }],
      [{ hex: 'a', count: 2, kinds: 'nws' }, { hex: 'b', count: 1, kinds: 'quake' }],
    ),
    ['a', 'b'],
  );
  assert.equal(realtimeConfigured('', 'key'), false);
  assert.equal(realtimeConfigured('https://example.supabase.co', 'pub'), true);
  assert.equal(formatLocalStamp(null), 'not updated yet');
});

test('new Signal Finder copy avoids banned labels', () => {
  const blob = [
    liveSignalCountLabel(0),
    hudPlaceLabel(defaultCenter()),
    formatBearing(12),
    'Live stream Live refresh Degraded Dark / Offline Telemetry not configured Lock my location',
  ].join(' ');
  assert.equal(/\bSAFE\b/.test(blob), false);
  assert.equal(/\bGO\b/.test(blob), false);
  assert.equal(blob.toLowerCase().includes('proof'), false);
  assert.equal(blob.includes('tamper-proof'), false);
});
