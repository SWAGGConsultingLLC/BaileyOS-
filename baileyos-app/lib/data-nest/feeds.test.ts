import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { isAmber, isSilver, missingWaterValue, roadKind, schemaStatus } from './liveFeeds.ts';

test('AMBER is only the NWS child-abduction event', () => {
  assert.equal(isAmber('Child Abduction Emergency'), true);
  assert.equal(isAmber('Winter Weather Advisory'), false);
});

test('Silver needs the alert text, not every local emergency', () => {
  assert.equal(isSilver('Local Area Emergency', 'Silver Alert', ''), true);
  assert.equal(isSilver('Local Area Emergency', 'Wind advisory', 'gusts'), false);
  assert.equal(isSilver('Child Abduction Emergency', 'Silver Alert', ''), false);
});

test('a 200 with the wrong shape is degraded and a feature list is ok', () => {
  assert.equal(schemaStatus('usgs', { features: [] }), 'ok');
  assert.equal(schemaStatus('usgs', { type: 'FeatureCollection' }), 'degraded');
  assert.equal(schemaStatus('nws-obs', { properties: { timestamp: '2026-11-14T12:00:00Z' } }), 'ok');
  assert.equal(schemaStatus('cdot', { error: { code: 400 } }), 'degraded');
});

test('road text is classified without inventing an event', () => {
  assert.equal(roadKind('Chain law in effect'), 'chain');
  assert.equal(roadKind('Full closure'), 'closure');
  assert.equal(roadKind('Crash on I-70'), 'crash');
  assert.equal(roadKind('Scheduled work'), 'other');
});

test('EONET, WFIGS, and SWPC shapes are checked without inventing records', () => {
  assert.equal(schemaStatus('eonet', { features: [] }), 'ok');
  assert.equal(schemaStatus('wfigs', { features: [] }), 'ok');
  assert.equal(schemaStatus('swpc', { '0': { R: { Scale: '0' } } }), 'ok');
  assert.equal(schemaStatus('swpc', { scales: [] }), 'degraded');
});

test('USGS water -999999 is treated as missing', () => {
  assert.equal(missingWaterValue(-999999), true);
  assert.equal(missingWaterValue('-999999'), true);
  assert.equal(missingWaterValue(12.4), false);
});

test('EONET, WFIGS, and SWPC stay display-only and are not scored', () => {
  const limits = JSON.parse(readFileSync(new URL('../../validation/freshness_limits.json', import.meta.url), 'utf8')) as Record<string, unknown>;
  assert.equal('eonet' in limits, false);
  assert.equal('wfigs' in limits, false);
  assert.equal('swpc' in limits, false);
});
