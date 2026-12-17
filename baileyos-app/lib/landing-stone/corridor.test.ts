import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { gateOutcome } from '../gate/policy.ts';
import { CORRIDOR_NAMES, corridorReport } from './corridor.ts';

const NAMES = [...CORRIDOR_NAMES];

test('the corridor steps stay in the confirmed order', () => {
  const report = corridorReport({ configured: true, records: [] });
  assert.deepEqual(report.steps.map((step) => step.name), NAMES);
  assert.equal(report.steps[0].mark, 'linked');
  assert.equal(report.steps[0].href, '/canon');
  assert.equal(report.steps[1].mark, 'linked');
  assert.equal(report.steps[1].href, '/signal-ark');
  for (const name of ['Type Check', 'Replay Validation', 'Witness Log', 'Independent Verification', 'Steward Review']) {
    assert.equal(report.steps.find((step) => step.name === name)?.mark, 'PENDING');
  }
  assert.equal(report.steps[7].reason, 'Only Brian decides.');
});

test('LIVE appears only after a successful read', () => {
  const empty = corridorReport({ configured: true, records: [] });
  assert.equal(empty.steps[2].mark, 'LIVE · PENDING');
  assert.equal(empty.steps[2].reason, 'no ruling records yet');

  const stored = corridorReport({ configured: true, records: [{}, {}] });
  assert.equal(stored.steps[2].mark, 'LIVE · PENDING');
  assert.equal(stored.steps[2].reason, '2 ruling records stored');

  const failed = corridorReport({ configured: false, records: [], error: 'The ruling log could not be read.' });
  assert.equal(failed.steps[2].mark, 'SAMPLE · PENDING');
  assert.equal(JSON.stringify(failed).includes('LIVE'), false);

  const missing = corridorReport({ configured: false, records: [] });
  assert.equal(missing.steps[2].mark, 'SAMPLE · PENDING');
  assert.equal(JSON.stringify(missing).includes('LIVE'), false);
});

test('a signed-out request for the corridor is unauthorized', () => {
  assert.deepEqual(gateOutcome({ pathname: '/api/landing-stone/corridor', hasSession: false, oasisMatches: false }), {
    action: 'unauthorized',
    noindex: true,
  });
  assert.equal(gateOutcome({ pathname: '/api/landing-stone/corridor', hasSession: true, oasisMatches: false }).action, 'allow');
});

test('the corridor route only selects ruling records and avoids banned words', () => {
  const route = readFileSync(new URL('../../app/api/landing-stone/corridor/route.ts', import.meta.url), 'utf8');
  const report = readFileSync(new URL('./corridor.ts', import.meta.url), 'utf8');
  const text = route + report;
  assert.match(route, /listRulingBodies/);
  assert.equal(route.includes('export async function POST'), false);
  assert.equal(/\.(insert|update|delete|upsert)\(/.test(text), false);
  assert.equal(text.includes('.rpc('), false);
  assert.equal(text.includes('appendSequenced'), false);
  assert.equal(text.includes('appendLinkage'), false);
  assert.equal(text.toLowerCase().includes('proof'), false);
  assert.equal(text.includes('tamper-proof'), false);
  assert.equal(/\bSAFE\b/.test(text), false);
});
