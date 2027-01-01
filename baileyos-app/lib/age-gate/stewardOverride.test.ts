import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { ageGateCookieAllows } from './access.ts';
import { serverOverrideHardVetoes, stewardOverrideAccess } from './stewardOverride.ts';
import { readAgeGateToken, signAgeGateToken } from './token.ts';

process.env.PLACEMENT_SECRET = '0123456789abcdef0123456789abcdef';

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

test('a hand-set open cookie and a forged signature are refused', async () => {
  assert.equal(await readAgeGateToken('open'), null);
  assert.equal(await ageGateCookieAllows('open'), false);
  const signed = await signAgeGateToken({ kind: 'visitor' });
  assert.ok(signed);
  const forged = signed.replace(/[0-9a-f]{64}$/i, '0'.repeat(64));
  assert.equal(await readAgeGateToken(forged), null);
  assert.equal(await ageGateCookieAllows(forged), false);
  assert.equal(await ageGateCookieAllows(signed), true);
});

test('an override after grant revocation is refused', async () => {
  const token = await signAgeGateToken({ kind: 'steward', subject: STEWARD });
  assert.ok(token);
  assert.equal(await ageGateCookieAllows(token, {
    readGrant: async () => ({ subjectId: STEWARD, revokedAt: null }),
  }), true);
  assert.equal(await ageGateCookieAllows(token, {
    readGrant: async () => ({ subjectId: STEWARD, revokedAt: '2027-01-01T00:00:00.000Z' }),
  }), false);
  assert.equal(await ageGateCookieAllows(token, {
    readGrant: async () => { throw new Error('grant read failed'); },
  }), false);
});

test('a hard veto is refused on the server', () => {
  assert.deepEqual(serverOverrideHardVetoes({ source: 'none', mode: 'online' }), ['axis1-fail']);
  assert.deepEqual(serverOverrideHardVetoes({
    source: 'self-attestation',
    thresholdOutcome: 'above',
    mode: 'online',
  }), []);
  assert.equal(serverOverrideHardVetoes({
    source: 'self-attestation',
    thresholdOutcome: 'below',
    mode: 'online',
  }).includes('axis1-fail'), true);
});

test('the override API and page refuse everyone except an active steward', () => {
  const route = readFileSync(new URL('app/api/age-gate/override/route.ts', ROOT), 'utf8');
  const app = readFileSync(new URL('components/age-gate/AgeGateApp.tsx', ROOT), 'utf8');
  const render = readFileSync(new URL('lib/restored-pages/render.ts', ROOT), 'utf8');
  const middleware = readFileSync(new URL('middleware.ts', ROOT), 'utf8');
  const serve = readFileSync(new URL('lib/restored-pages/serve.ts', ROOT), 'utf8');
  const sql = readFileSync(new URL('supabase/migrations/20270101090000_gate_events_and_fish_progress.sql', ROOT), 'utf8');
  assert.match(route, /readStewardGrant/);
  assert.match(route, /stewardOverrideAccess/);
  assert.match(route, /serverOverrideHardVetoes/);
  assert.match(route, /age_gate_override_acts/);
  assert.match(route, /status: 403/);
  assert.match(route, /signAgeGateToken/);
  assert.equal(route.includes("loggedAuthority"), false);
  assert.match(app, /Only a signed-in Steward can record an override/);
  assert.match(app, /steward \?/);
  assert.equal(app.includes('birthYear') && app.includes('thresholdOutcome'), true);
  assert.equal(render.includes("document.cookie = 'baileyos_age_gate=open"), false);
  assert.match(middleware, /ageGateCookieOpen/);
  assert.match(serve, /ageGateCookieOpen/);
  assert.equal(middleware.includes("=== AGE_GATE_OPEN"), false);
  assert.match(sql, /age_gate_override_acts/);
  assert.match(sql, /force row level security/);
  assert.equal(route.includes('age_assertions'), false);
  assert.equal(/\u2014/.test(route + app), false);
});

test('a signed-out override is refused by the access check', () => {
  assert.equal(stewardOverrideAccess(null, null).status, 403);
});
