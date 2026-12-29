import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { completeSuiteLogin, isActiveSteward, suiteStatusText } from './decide.ts';
import { decideSuiteSubject } from '../suite/verify.ts';

const STEWARD = '11111111-1111-4111-8111-111111111111';
const OTHER = '22222222-2222-4222-8222-222222222222';

test('only the exact active subject is steward', () => {
  assert.equal(isActiveSteward(STEWARD, { subjectId: STEWARD, revokedAt: null }), true);
  assert.equal(isActiveSteward(OTHER, { subjectId: STEWARD, revokedAt: null }), false);
  assert.equal(isActiveSteward(STEWARD, { subjectId: STEWARD, revokedAt: '2026-11-09T00:00:00Z' }), false);
  assert.equal(isActiveSteward(STEWARD, null), false);
  assert.equal(isActiveSteward('not-a-uuid', { subjectId: 'not-a-uuid', revokedAt: null }), false);
});

test('a verified sign-in stays ordinary unless the grant row is active', async () => {
  const seen: string[] = [];
  const ordinary = await completeSuiteLogin(OTHER, 'linkedin-sub-2', {
    remember: async (subject, providerSub) => { seen.push(`${subject}:${providerSub}`); },
    readGrant: async () => null,
  });
  assert.deepEqual(ordinary, { subject: OTHER, steward: false, recorded: true });
  const steward = await completeSuiteLogin(STEWARD, 'linkedin-sub-1', {
    remember: async () => undefined,
    readGrant: async () => ({ subjectId: STEWARD, revokedAt: null }),
  });
  assert.equal(steward.steward, true);
  const revoked = await completeSuiteLogin(STEWARD, 'linkedin-sub-1', {
    remember: async () => undefined,
    readGrant: async () => ({ subjectId: STEWARD, revokedAt: '2026-11-09T00:00:00Z' }),
  });
  assert.equal(revoked.steward, false);
  const closed = await completeSuiteLogin(STEWARD, 'linkedin-sub-1', {
    remember: async () => { throw new Error('table missing'); },
    readGrant: async () => ({ subjectId: STEWARD, revokedAt: null }),
  });
  assert.equal(closed.steward, false);
  assert.equal(closed.recorded, false);
  assert.equal(suiteStatusText(closed), '360° Brewing recognized this sign-in, but the map did not record it.');
  assert.equal(suiteStatusText({ recorded: true, steward: false }), 'Signed in with 360° Brewing. Not the steward.');
  assert.equal(suiteStatusText({ recorded: true, steward: true }), 'Signed in with 360° Brewing. Steward.');
  assert.deepEqual(seen, [`${OTHER}:linkedin-sub-2`]);
});

test('the return page shows steward only from the server flag', () => {
  const src = readFileSync(new URL('../../app/suite/page.tsx', import.meta.url), 'utf8');
  assert.match(src, /body\.recorded === true/);
  assert.match(src, /suiteCallbackMessage/);
  assert.match(src, /role=\{failed \? 'alert' : 'status'\}/);
  assert.match(src, /SuiteBadge/);
  assert.doesNotMatch(src, /user_metadata|email ===/);
});

test('a Google or X identity cannot become steward by email or by a grant lookup alone', () => {
  const grant = readFileSync(new URL('./store.ts', import.meta.url), 'utf8');
  const decide = readFileSync(new URL('./decide.ts', import.meta.url), 'utf8');
  const suite = readFileSync(new URL('../../app/api/suite/route.ts', import.meta.url), 'utf8');
  assert.match(grant, /eq\('subject_id', subject\)/);
  assert.doesNotMatch(grant, /email/);
  assert.doesNotMatch(decide, /email/);
  assert.match(suite, /acceptSuiteSession/);
  assert.equal(isActiveSteward(OTHER, { subjectId: STEWARD, revokedAt: null }), false);
});

test('a Steward LinkedIn session still passes when Google is linked on that account', () => {
  const tokenBody = {
    iss: 'https://rxckxwdvhjszzuqsvxdk.supabase.co/auth/v1',
    aud: 'authenticated',
    sub: STEWARD,
    role: 'authenticated',
    amr: [{ method: 'oauth', timestamp: 1_700_000_000 }],
  };
  const header = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
  const body = Buffer.from(JSON.stringify(tokenBody)).toString('base64url');
  const decision = decideSuiteSubject(`${header}.${body}.sig`, {
    id: STEWARD,
    identities: [
      { provider: 'linkedin_oidc', identity_data: { sub: 'linkedin-sub-1' }, updated_at: '2023-11-14T22:13:20.000Z' },
      { provider: 'google', identity_data: { sub: 'google-sub-1' }, updated_at: '2023-11-01T00:00:00.000Z' },
    ],
  });
  assert.equal(decision.ok, true);
  assert.equal(isActiveSteward(STEWARD, { subjectId: STEWARD, revokedAt: null }), true);
});
