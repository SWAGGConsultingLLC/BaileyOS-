import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  SUITE_FACEBOOK_PROVIDER,
  SUITE_GOOGLE_PROVIDER,
  SUITE_LINKEDIN_PROVIDER,
  SUITE_X_PROVIDER,
  canonicalMemberProvider,
  enabledAuthProviders,
  isSuiteMemberProvider,
} from './providers.ts';

test('LinkedIn stays on by default and the other buttons stay hidden', () => {
  assert.deepEqual(enabledAuthProviders({}), [SUITE_LINKEDIN_PROVIDER]);
  assert.deepEqual(enabledAuthProviders({
    NEXT_PUBLIC_AUTH_GOOGLE: '0',
    NEXT_PUBLIC_AUTH_X: '',
    NEXT_PUBLIC_AUTH_FACEBOOK: 'false',
  }), [SUITE_LINKEDIN_PROVIDER]);
});

test('each extra button appears only when its flag is on', () => {
  assert.deepEqual(enabledAuthProviders({
    NEXT_PUBLIC_AUTH_GOOGLE: '1',
    NEXT_PUBLIC_AUTH_X: '1',
    NEXT_PUBLIC_AUTH_LINKEDIN: '1',
    NEXT_PUBLIC_AUTH_FACEBOOK: '1',
  }), [
    SUITE_GOOGLE_PROVIDER,
    SUITE_X_PROVIDER,
    SUITE_LINKEDIN_PROVIDER,
    SUITE_FACEBOOK_PROVIDER,
  ]);
  assert.deepEqual(enabledAuthProviders({ NEXT_PUBLIC_AUTH_LINKEDIN: '0', NEXT_PUBLIC_AUTH_GOOGLE: '1' }), [
    SUITE_GOOGLE_PROVIDER,
  ]);
});

test('X identities stored as twitter still count as a member provider', () => {
  assert.equal(isSuiteMemberProvider('twitter'), true);
  assert.equal(canonicalMemberProvider('twitter'), 'x');
  assert.equal(isSuiteMemberProvider('github'), false);
  assert.equal(isSuiteMemberProvider('email'), false);
});
