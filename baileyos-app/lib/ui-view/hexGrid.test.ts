import assert from 'node:assert/strict';
import test from 'node:test';
import { latLngToCell } from 'h3-js';
import { H3_RES } from '../neighborhood.ts';
import {
  GRAND_JUNCTION,
  cellsFromLiveData,
  emptyLiveMessage,
  hexFeatureCollection,
  hexHeight,
  isLiveCoordinate,
} from './hexGrid.ts';
import { parseLiveReport } from './liveReport.ts';
import { continuityBadge, hudSeats } from './hud.ts';

test('hex extrusion uses only real live coordinates and placement hexes', () => {
  assert.equal(GRAND_JUNCTION.name, 'Grand Junction, CO');
  assert.equal(isLiveCoordinate(39.06, -108.55), true);
  assert.equal(isLiveCoordinate(0, 0), false);
  assert.equal(isLiveCoordinate(null, -108.55), false);
  const cells = cellsFromLiveData(
    [
      { id: 'nws-1', lat: 39.07, lon: -108.55, kind: 'nws' },
      { id: 'missing', lat: 0, lon: 0, kind: 'nws' },
    ],
    [{ hex: latLngToCell(39.06, -108.55, H3_RES), phones: 3 }],
  );
  assert.ok(cells.length >= 1);
  assert.ok(cells.every((cell) => cell.count > 0));
  const empty = cellsFromLiveData([{ id: 'ghost', lat: 0, lon: 0, kind: 'nws' }], []);
  assert.deepEqual(empty, []);
  const features = hexFeatureCollection(cells);
  assert.equal(features.features.length, cells.length);
  assert.equal(features.features[0].geometry.coordinates[0].length >= 4, true);
  assert.equal(hexHeight(0), 36);
  assert.ok(hexHeight(4) > hexHeight(1));
});

test('an empty live map stays honest and does not invent points', () => {
  assert.equal(emptyLiveMessage({ feedsLoaded: false, placementsLoaded: false, hexCount: 0 }), 'Waiting for live feeds and placements.');
  assert.equal(emptyLiveMessage({ feedsLoaded: true, placementsLoaded: true, hexCount: 0 }), 'No live points in this view. This is not an all-clear.');
  assert.equal(emptyLiveMessage({ feedsLoaded: true, placementsLoaded: true, hexCount: 2 }), null);
});

test('a live report needs the sealed Data Nest fields', () => {
  assert.equal(parseLiveReport(null), null);
  assert.equal(parseLiveReport({ report_sha256: 'ab' }), null);
  const report = parseLiveReport({
    report_canonical_json: '{"ok":true}',
    report_sha256: 'a'.repeat(64),
    input_sha256: 'b'.repeat(64),
    input_canonical_json: '{"cell":{}}',
    report: { summary: { overall: 'WARN' } },
  });
  assert.ok(report);
  assert.equal(report?.report_sha256.length, 64);
});

test('HUD seats stay on the approved cardinals and label missing keys', () => {
  const seats = hudSeats(
    [
      { id: 'A', name: 'Grok', status: 'not configured' },
      { id: 'B', name: 'Gemini', status: 'ready' },
      { id: 'D', name: 'Kimi', status: 'disabled' },
    ],
    { signedIn: true, steward: false },
  );
  assert.deepEqual(seats.map((seat) => `${seat.cardinal} - ${seat.name}`), ['N - GEMINI', 'E - GROK', 'W - STEWARD', 'S - KIMI']);
  assert.equal(seats.find((seat) => seat.name === 'GROK')?.status, 'not configured');
  assert.equal(seats.find((seat) => seat.name === 'KIMI')?.status, 'disabled');
  assert.equal(continuityBadge('degraded'), 'Degraded');
  assert.equal(continuityBadge('dark'), 'Dark');
  assert.equal(continuityBadge('online'), 'Online');
});
