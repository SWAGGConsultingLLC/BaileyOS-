import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { SUITE_ISSUER, decideSuiteSubject } from '../suite/verify.ts';

const SUBJECT = '11111111-1111-4111-8111-111111111111';

function token(claims: Record<string, unknown>): string {
  const header = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
  const body = Buffer.from(JSON.stringify(claims)).toString('base64url');
  return `${header}.${body}.sig`;
}

const oauth = {
  iss: SUITE_ISSUER,
  aud: 'authenticated',
  sub: SUBJECT,
  role: 'authenticated',
  amr: [{ method: 'oauth', timestamp: 1_700_000_000 }],
};

test('Data Nest member check refuses a confirmed email and a Google or X session', () => {
  const src = readFileSync(new URL('./member.ts', import.meta.url), 'utf8');
  assert.match(src, /decideSuiteSubject/);
  assert.match(src, /fetchSuiteUser/);
  assert.doesNotMatch(src, /email_confirmed_at/);
  assert.equal(decideSuiteSubject(token(oauth), {
    id: SUBJECT,
    identities: [{ provider: 'email', identity_data: { sub: SUBJECT } }],
  }).ok, false);
  assert.equal(decideSuiteSubject(token(oauth), {
    id: SUBJECT,
    identities: [
      { provider: 'linkedin_oidc', identity_data: { sub: 'linkedin-sub-1' } },
      { provider: 'google', identity_data: { sub: 'google-sub-1' } },
    ],
  }).ok, false);
  assert.equal(decideSuiteSubject(token(oauth), {
    id: SUBJECT,
    identities: [{ provider: 'linkedin_oidc', identity_data: { sub: 'linkedin-sub-1' } }],
  }).ok, true);
});

test('the suite cookie route still uses the LinkedIn session check', () => {
  const route = readFileSync(new URL('../../app/api/gate/session/route.ts', import.meta.url), 'utf8');
  const session = readFileSync(new URL('../gate/session.ts', import.meta.url), 'utf8');
  assert.match(route, /readSuiteSession/);
  assert.match(route, /baileyos_suite|SUITE_COOKIE/);
  assert.match(session, /decideSuiteSubject/);
  assert.doesNotMatch(route, /email_confirmed_at|google|provider === 'x'/);
});
