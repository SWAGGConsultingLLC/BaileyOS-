import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  PRIVATE_AWAITING,
  PRIVATE_EMPTY,
  PRIVATE_SPACE_MIGRATION,
  cleanPrivateDraft,
  decidePrivateWrite,
  emptyPrivateSpace,
  itemFromRow,
  livePrivateSpace,
  ownsPrivateItem,
} from './privateSpace.ts';

const MEMBER = '11111111-1111-4111-8111-111111111111';
const OTHER = '22222222-2222-4222-8222-222222222222';

test('a member owns only rows for their own subject', () => {
  assert.equal(ownsPrivateItem(MEMBER, MEMBER), true);
  assert.equal(ownsPrivateItem(MEMBER, OTHER), false);
  assert.equal(itemFromRow({
    id: 1,
    subject_id: OTHER,
    title: 'Other note',
    body: 'Should stay hidden.',
    updated_at: '2026-12-29T00:00:00.000Z',
  }, MEMBER), null);
  assert.equal(itemFromRow({
    id: 2,
    subject_id: MEMBER,
    title: 'My note',
    body: 'Kept in my space.',
    updated_at: '2026-12-29T00:00:00.000Z',
  }, MEMBER)?.title, 'My note');
});

test('a missing private table fails closed to an empty space', () => {
  const space = emptyPrivateSpace(false, PRIVATE_AWAITING);
  assert.equal(space.space, 'private');
  assert.equal(space.ready, false);
  assert.equal(space.empty, true);
  assert.deepEqual(space.items, []);
  assert.equal(space.note, PRIVATE_AWAITING);
  assert.equal(livePrivateSpace([]).note, PRIVATE_EMPTY);
});

test('only a signed-in member can write a private note', () => {
  assert.equal(decidePrivateWrite({ signedIn: false, steward: false }).status, 401);
  assert.equal(decidePrivateWrite({ signedIn: true, steward: true }).status, 403);
  assert.equal(decidePrivateWrite({ signedIn: true, steward: false }).ok, true);
  assert.equal(cleanPrivateDraft({ title: 'Mine', body: 'A private note.' }).ok, true);
  assert.equal(cleanPrivateDraft({ title: '', body: 'A private note.' }).ok, false);
});

test('private space sources stay server-scoped, unapplied, and free of banned copy', () => {
  const files = [
    'lib/landing-stone/privateSpace.ts',
    'lib/landing-stone/privateSpaceStore.ts',
    'app/api/landing-stone/workspace/route.ts',
    'components/landing-stone/WorkspaceView.tsx',
    `supabase/migrations/${PRIVATE_SPACE_MIGRATION}`,
  ].map(file => readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8')).join('\n');
  const route = readFileSync(new URL('../../app/api/landing-stone/workspace/route.ts', import.meta.url), 'utf8');
  const store = readFileSync(new URL('./privateSpaceStore.ts', import.meta.url), 'utf8');
  const sql = readFileSync(new URL(`../../supabase/migrations/${PRIVATE_SPACE_MIGRATION}`, import.meta.url), 'utf8');
  assert.match(route, /readPrivateSpace/);
  assert.match(route, /who.steward/);
  assert.match(route, /save_private_item/);
  assert.match(store, /\.eq\('subject_id', subject\)/);
  assert.match(store, /subject_id: subject/);
  assert.equal(store.includes('email ==='), false);
  assert.match(sql, /Applied Dec 29, 2026 on the owner's go/);
  assert.equal(sql.includes('NOT APPLIED'), false);
  assert.match(sql, /force row level security/);
  assert.match(sql, /revoke all on table public.landing_stone_private_items from public, anon, authenticated, service_role/);
  assert.equal(sql.includes('age_verifications'), false);
  assert.equal(sql.includes('age_assertions'), false);
  assert.equal(/\bproof\b/i.test(files), false);
  assert.equal(/tamper-proof/i.test(files), false);
  assert.equal(/\bSAFE\b/.test(files), false);
  assert.equal(/[\u2014\u2013]/.test(files), false);
});
