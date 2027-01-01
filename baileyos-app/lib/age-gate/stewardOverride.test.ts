import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { stewardOverrideAccess } from './stewardOverride.ts';

const STEWARD = '11111111-1111-4111-8111-111111111111';
const MEMBER = '22222222-2222-4222-8222-222222222222';
const ROOT = new URL('../../', import.meta.url);

test('only an active steward grant can record an override', () => {
  assert.deepEqual(stewardOverrideAccess(null, null), { ok: false, status: 403, error: 'Steward override only.' });
  assert.deepEqual(stewardOverrideAccess(MEMBER, null), { ok: false, status: 403, error: 'Steward override only.' });
  assert.deepEqual(
    stewardOverrideAccess(STEWARD, { subjectId: STEWARD, revokedAt: '2027-01-01T00:00:00.000Z' }),
    { ok: false, status: 403, error: 'Steward override only.' },
  );
  assert.deepEqual(
    stewardOverrideAccess(STEWARD, { subjectId: STEWARD, revokedAt: null }),
    { ok: true, subject: STEWARD },
  );
});

test('the override API and page refuse everyone except an active steward', () => {
  const route = readFileSync(new URL('app/api/age-gate/override/route.ts', ROOT), 'utf8');
  const app = readFileSync(new URL('components/age-gate/AgeGateApp.tsx', ROOT), 'utf8');
  const render = readFileSync(new URL('lib/restored-pages/render.ts', ROOT), 'utf8');
  assert.match(route, /readStewardGrant/);
  assert.match(route, /stewardOverrideAccess/);
  assert.match(route, /status: 403/);
  assert.match(route, /AGE_GATE_COOKIE/);
  assert.match(app, /Only a signed-in Steward can record an override/);
  assert.match(app, /steward \?/);
  assert.equal(render.includes("document.cookie = 'baileyos_age_gate=open"), false);
  assert.equal(route.includes('age_assertions'), false);
  assert.equal(/\u2014/.test(route + app), false);
});
