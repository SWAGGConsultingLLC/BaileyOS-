import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { DEFAULT_CENTER, placeRelative } from '../landing-stone/compass';
import {
  AMBER_RED,
  CAP_MSL_FT,
  CAP_RELATIVE_FT,
  GOLD,
  GROUND_COLOR,
  HEADING_STYLE,
  HAZARD_STYLE,
  ORIGIN_MSL_FT,
  buildSampleCockpit,
  isOnCap,
  terrainRelativeFt,
} from './sampleView';

const page = readFileSync(new URL('../../app/cockpit/view/page.tsx', import.meta.url), 'utf8');
const viewSource = readFileSync(new URL('../../components/cockpit/SampleCockpitView.tsx', import.meta.url), 'utf8');
const modelSource = readFileSync(new URL('./sampleView.ts', import.meta.url), 'utf8');

test('the sample origin is the default center at (0, 0, 0)', () => {
  const view = buildSampleCockpit();
  const placed = placeRelative(DEFAULT_CENTER, { lat: DEFAULT_CENTER.lat, lon: DEFAULT_CENTER.lon });
  assert.deepEqual(view.origin.position, { x: 0, y: 0, z: 0 });
  assert.equal(view.origin.distanceKm, 0);
  assert.equal(placed?.distanceKm, 0);
  assert.equal(view.origin.label, 'Grand Junction, CO (origin)');
  assert.equal(view.origin.name, DEFAULT_CENTER.name);
  assert.equal(view.origin.mslFt, ORIGIN_MSL_FT);
  assert.equal(view.origin.relativeFt, 0);
  assert.equal(terrainRelativeFt(0, 0), 0);
  assert.equal(view.groundColor, GROUND_COLOR);
  assert.match(modelSource, /placeRelative/);
  assert.match(modelSource, /DEFAULT_CENTER/);
});

test('every constellation node has a vertical plumb to the terrain below it', () => {
  const view = buildSampleCockpit();
  const names = view.nodes.map((node) => node.name);
  assert.deepEqual(names, [
    'Steward Origin',
    'Kimi Verification',
    'Grok Execution',
    'Signal Ark / Landing Stone hash chain',
  ]);
  assert.equal(view.nodes.length, 4);
  for (const node of view.nodes) {
    assert.equal(node.plumb.id, `${node.id}-plumb`);
    assert.equal(node.plumb.x, node.position.x);
    assert.equal(node.plumb.z, node.position.z);
    assert.equal(node.plumb.fromY, node.symbolicUpFt);
    assert.equal(node.plumb.toY, node.terrainBelowFt);
    assert.equal(node.plumb.toY, terrainRelativeFt(node.position.x, node.position.z));
    assert.ok(node.plumb.fromY > node.plumb.toY);
    assert.equal(node.aglFt, node.symbolicUpFt - node.terrainBelowFt);
    assert.ok(node.aglFt > 0);
    assert.ok(Math.abs(node.bearing - node.declaredBearing) <= 2);
  }
  assert.ok(view.nodes.some((node) => node.color === GOLD));
  assert.ok(view.nodes.some((node) => node.color === AMBER_RED));
  assert.match(viewSource, /plumb/);
});

test('heading and hazard styles differ', () => {
  const view = buildSampleCockpit();
  assert.equal(view.heading.style.stroke, 'solid');
  assert.equal(view.heading.style, HEADING_STYLE);
  assert.equal(view.hazards.length >= 4, true);
  for (const hazard of view.hazards) {
    assert.equal(hazard.style, HAZARD_STYLE);
    assert.notEqual(hazard.style.stroke, view.heading.style.stroke);
    assert.notEqual(hazard.style.color, view.heading.style.color);
    assert.equal(hazard.style.stroke, 'dashed');
    assert.notDeepEqual(hazard.style.dash, undefined);
  }
  assert.equal(view.heading.style.dash, undefined);
  const planned = view.hazards.filter((hazard) => hazard.status === 'PLANNED').map((hazard) => hazard.name);
  assert.deepEqual(planned, ['NWS', 'USGS', 'CoTrip']);
  assert.equal(view.hazards.find((hazard) => hazard.name === 'Drift')?.status, 'SAMPLE');
  assert.match(viewSource, /setLineDash\(\[\]\)/);
  assert.match(viewSource, /setLineDash\(mark\.style\.dash\)/);
});

test('the SAMPLE label is present and the picture stays a sample', () => {
  const view = buildSampleCockpit();
  const blob = `${page}\n${viewSource}\n${modelSource}`;
  assert.equal(view.sampleLabel, 'SAMPLE');
  assert.match(page, /SAMPLE/);
  assert.match(viewSource, />SAMPLE</);
  assert.equal(/\bproof\b/i.test(blob), false);
  assert.equal(/\bSAFE\b/.test(blob), false);
  assert.equal(/tamper-proof|tamperproof/i.test(blob), false);
  assert.equal(/fetch\s*\(/.test(page + viewSource), false);
  assert.equal(/geolocation|WebSocket|XMLHttpRequest/.test(blob), false);
  assert.match(blob, /symbolic visualization layer — not physical altitudes/);
  assert.match(blob, /Grand Mesa \(illustrative\)/);
  assert.match(blob, /I-70 corridor \(illustrative\)/);
  assert.match(blob, /Consensus requires Steward review/);
  assert.match(blob, /default center only/);
  assert.equal(view.terrain.label, 'Grand Mesa (illustrative)');
  assert.equal(view.terrain.capMslFt, CAP_MSL_FT);
  assert.equal(view.terrain.capRelativeFt, CAP_RELATIVE_FT);
  assert.equal(view.terrain.cap.mslFt, 11000);
  assert.equal(view.terrain.cap.relativeFt, 6407);
  assert.ok(view.terrain.cap.eastKm > 0);
  assert.ok(view.terrain.cap.northKm < 0);
  const onCap = view.terrain.vertices.filter((vertex) => isOnCap(vertex.eastKm, vertex.northKm));
  assert.ok(onCap.length > 8);
  const meanNorth = onCap.reduce((sum, vertex) => sum + vertex.northKm, 0) / onCap.length;
  assert.ok(meanNorth < 0);
  for (const vertex of onCap) {
    assert.equal(vertex.relativeFt, CAP_RELATIVE_FT);
    assert.equal(vertex.mslFt, CAP_MSL_FT);
    assert.ok(vertex.eastKm > 0);
  }
  assert.equal(view.corridor.label, 'I-70 corridor (illustrative)');
  for (const point of view.corridor.points) {
    assert.equal(isOnCap(point.eastKm, point.northKm), false);
    assert.ok(point.relativeFt < 2000);
    assert.equal(point.mslFt, ORIGIN_MSL_FT + point.relativeFt);
  }
});
