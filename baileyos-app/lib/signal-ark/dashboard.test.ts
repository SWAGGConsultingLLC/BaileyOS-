import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  cleanBeneWrite,
  dashboardAccess,
  notStewardMessage,
  parseDashboardAction,
} from './dashboard.ts';

const STEWARD = '11111111-1111-4111-8111-111111111111';

test('dashboard access stays on the verified subject and the server grant', () => {
  assert.deepEqual(dashboardAccess(null, null), { kind: 'signed-out' });
  assert.deepEqual(dashboardAccess(STEWARD, null), { kind: 'not-steward' });
  assert.deepEqual(
    dashboardAccess(STEWARD, { subjectId: STEWARD, revokedAt: null }),
    { kind: 'steward' },
  );
  assert.deepEqual(
    dashboardAccess('Brittany', { subjectId: 'Brittany', revokedAt: null }),
    { kind: 'not-steward' },
  );
});

test('a signed-in account that is not a steward is named in the message', () => {
  assert.equal(
    notStewardMessage('Brian'),
    'Signed in as Brian, but this account is not a steward',
  );
  assert.equal(notStewardMessage(null), 'Signed in, but this account is not a steward');
  assert.equal(notStewardMessage('person@example.test'), 'Signed in, but this account is not a steward');
});

test('beneficiary writes keep a name and a known state', () => {
  assert.equal(cleanBeneWrite({ name: '  ' }), null);
  const row = cleanBeneWrite({ name: 'Ada', state: 'green', notes: 'Kept' });
  assert.equal(row?.name, 'Ada');
  assert.equal(row?.state, 'green');
  assert.equal(parseDashboardAction({ action: 'clear' })?.action, 'clear');
  assert.equal(parseDashboardAction({ action: 'delete', id: 0 }), null);
});

test('the dashboard API checks the suite cookie and the steward grant on the server', () => {
  const route = readFileSync(new URL('../../app/api/signal-ark/dashboard/route.ts', import.meta.url), 'utf8');
  const store = readFileSync(new URL('./dashboardStore.ts', import.meta.url), 'utf8');
  const migration = readFileSync(new URL('../../supabase/migrations/20270101110000_ark_beneficiaries.sql', import.meta.url), 'utf8');
  assert.match(route, /readSuiteSession/);
  assert.match(route, /readStewardGrant/);
  assert.match(route, /dashboardAccess/);
  assert.match(route, /notStewardMessage/);
  assert.doesNotMatch(route, /email ===|user_metadata|Brittany|Artem/);
  assert.match(store, /admin\(\)/);
  assert.match(migration, /force row level security/);
  assert.match(migration, /revoke all on table public.ark_beneficiaries from public, anon, authenticated/);
  assert.equal(migration.includes('aklxxrmytplbrjqunkpg'), false);
  assert.equal(/\bproof\b|tamper-proof|\bSAFE\b/.test(route + store + migration), false);
});
