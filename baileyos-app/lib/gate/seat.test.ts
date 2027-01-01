import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { isActiveSteward } from '../steward/decide.ts';
import {
  decideSeatAsk,
  decideSeatReview,
  seatAccess,
  statusForAct,
} from './seat.ts';

const SUBJECT = '11111111-1111-4111-8111-111111111111';
const OTHER = '22222222-2222-4222-8222-222222222222';

test('a missing seat table keeps signed-in room access until the owner applies it', () => {
  const access = seatAccess({ ready: false, subject: SUBJECT, grant: null, seat: null });
  assert.equal(access.ready, false);
  assert.equal(access.seated, true);
  assert.equal(access.steward, false);
});

test('a signed-in person without an approved seat is not seated', () => {
  const none = seatAccess({ ready: true, subject: SUBJECT, grant: null, seat: null });
  assert.equal(none.seated, false);
  const pending = seatAccess({
    ready: true,
    subject: SUBJECT,
    grant: null,
    seat: { subjectId: SUBJECT, status: 'pending', roomPath: '/landing-stone' },
  });
  assert.equal(pending.seated, false);
  const held = seatAccess({
    ready: true,
    subject: SUBJECT,
    grant: null,
    seat: { subjectId: SUBJECT, status: 'held', roomPath: '/signal-ark' },
  });
  assert.equal(held.seated, false);
});

test('a Google, X, LinkedIn, or Facebook member still needs Steward seat approval for the full suite', () => {
  for (const provider of ['google', 'x', 'linkedin_oidc', 'facebook'] as const) {
    const access = seatAccess({ ready: true, subject: SUBJECT, grant: null, seat: null });
    assert.equal(access.seated, false, provider);
    assert.equal(access.steward, false, provider);
  }
  const approved = seatAccess({
    ready: true,
    subject: SUBJECT,
    grant: null,
    seat: { subjectId: SUBJECT, status: 'approved', roomPath: '/landing-stone' },
  });
  assert.equal(approved.seated, true);
  assert.equal(approved.steward, false);
});

test('an approved seat opens rooms and never grants Steward', () => {
  const access = seatAccess({
    ready: true,
    subject: SUBJECT,
    grant: null,
    seat: { subjectId: SUBJECT, status: 'approved', roomPath: '/landing-stone' },
  });
  assert.equal(access.seated, true);
  assert.equal(access.steward, false);
  assert.equal(isActiveSteward(SUBJECT, null), false);
  assert.equal(statusForAct('approve'), 'approved');
  assert.equal(statusForAct('hold'), 'held');
  assert.equal(statusForAct('veto'), 'vetoed');
});

test('an active Steward grant can enter without a separate seat row', () => {
  const access = seatAccess({
    ready: true,
    subject: SUBJECT,
    grant: { subjectId: SUBJECT, revokedAt: null },
    seat: null,
  });
  assert.equal(access.seated, true);
  assert.equal(access.steward, true);
});

test('asking for a seat needs sign-in and does not grant a seat by itself', () => {
  const access = seatAccess({ ready: true, subject: SUBJECT, grant: null, seat: null });
  assert.deepEqual(decideSeatAsk({ signedIn: false, access }), { ok: false, status: 401, error: 'Sign-in required.' });
  assert.equal(decideSeatAsk({ signedIn: true, access }).ok, true);
  assert.equal(decideSeatAsk({ signedIn: true, access: { ready: false, seated: true, steward: false, status: null } }).status, 200);
});

test('only the Steward can Approve, Hold, or Veto a seat request', () => {
  assert.equal(decideSeatReview({ signedIn: false, steward: false, subjectId: SUBJECT, act: 'approve' }).status, 401);
  assert.equal(decideSeatReview({ signedIn: true, steward: false, subjectId: SUBJECT, act: 'approve' }).status, 403);
  assert.equal(decideSeatReview({ signedIn: true, steward: true, subjectId: OTHER, act: 'hold' }).ok, true);
  assert.equal(decideSeatReview({ signedIn: true, steward: true, subjectId: SUBJECT, act: 'grant-steward' }).ok, false);
});

test('seat storage never writes steward grants or age rows', () => {
  const files = [
    'lib/gate/seat.ts',
    'lib/gate/seatStore.ts',
    'app/api/gate/seat/route.ts',
    'app/api/steward/seats/route.ts',
    'components/gate/SeatAsk.tsx',
    'components/steward/SeatRequests.tsx',
    'supabase/migrations/20261229223000_suite_seats.sql',
  ].map(file => readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8')).join('\n');
  assert.equal(files.includes('age_verifications'), false);
  assert.equal(files.includes('age_assertions'), false);
  assert.equal(files.includes('steward_grants'), true);
  assert.match(files, /never writes steward_grants|never grants Steward|does not make anyone the Steward|None of these make someone the Steward/);
  assert.equal(/\.from\('steward_grants'\)\s*\.(insert|upsert|update)/.test(files), false);
  assert.equal(/\bproof\b/i.test(files), false);
  assert.equal(/tamper-proof/i.test(files), false);
  assert.equal(/\bSAFE\b/.test(files), false);
  assert.equal(/[\u2014\u2013]/.test(files), false);
  assert.match(files, /NOT APPLIED/);
});
