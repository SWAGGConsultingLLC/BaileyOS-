import assert from 'node:assert/strict';
import { test } from 'node:test';
import { linkedInMarkerMatches, signLinkedInMarker } from './marker.ts';
import { SUITE_ISSUER, decideSuiteSubject } from './verify.ts';

process.env.PLACEMENT_SECRET = '0123456789abcdef0123456789abcdef';

const SUBJECT = '11111111-1111-4111-8111-111111111111';
const SESSION = '22222222-2222-4222-8222-222222222222';
const OTHER_SESSION = '33333333-3333-4333-8333-333333333333';

function token(sessionId: string): string {
  const header = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
  const body = Buffer.from(JSON.stringify({
    iss: SUITE_ISSUER,
    aud: 'authenticated',
    sub: SUBJECT,
    role: 'authenticated',
    session_id: sessionId,
    amr: [{ method: 'oauth', timestamp: 1_700_000_000 }],
  })).toString('base64url');
  return `${header}.${body}.sig`;
}

const linkedLater = {
  id: SUBJECT,
  identities: [
    { provider: 'linkedin_oidc', identity_data: { sub: 'linkedin-sub-1' }, updated_at: '2023-12-01T00:00:00.000Z' },
    { provider: 'google', identity_data: { sub: 'google-sub-1' }, updated_at: '2023-12-02T00:00:00.000Z' },
  ],
};

test('a signed marker keeps an earlier LinkedIn session after Google is linked', async () => {
  const linkedInToken = token(SESSION);
  const marker = await signLinkedInMarker(linkedInToken, SUBJECT);
  assert.ok(marker);
  assert.equal(await linkedInMarkerMatches(linkedInToken, marker), true);
  assert.equal(decideSuiteSubject(linkedInToken, linkedLater).ok, true);
  assert.equal(decideSuiteSubject(linkedInToken, linkedLater, { linkedInMarker: true }).ok, true);
  assert.equal(decideSuiteSubject(linkedInToken, linkedLater, { suiteMarker: true }).ok, true);
});

test('a marker for one session does not open a different session', async () => {
  const marker = await signLinkedInMarker(token(SESSION), SUBJECT);
  assert.equal(await linkedInMarkerMatches(token(OTHER_SESSION), marker), false);
  assert.equal(await linkedInMarkerMatches(token(SESSION), 'v1.forged'), false);
});
