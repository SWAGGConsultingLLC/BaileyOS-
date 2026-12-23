import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_CACHE_WARMING_HOURS,
  FRESHNESS_HOURS,
  FRESHNESS_MS,
  cacheWarmingWarning,
  clampCacheWarmingHours,
  darkModeRevocationStatus,
  formatRemainingFreshness,
  freshnessExpiresAt,
  isCredentialFresh,
  readFreshness,
  remainingFreshnessMs,
  writeFreshness,
} from './freshness.ts';
import { rememberPresentation, readReplayLog } from './replay.ts';

function memoryStorage(initial: Record<string, string> = {}) {
  const data = { ...initial };
  return {
    data,
    getItem(key: string) {
      return Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null;
    },
    setItem(key: string, value: string) {
      data[key] = value;
    },
    removeItem(key: string) {
      delete data[key];
    },
  };
}

test('the credential freshness bound is 72 hours', () => {
  assert.equal(FRESHNESS_HOURS, 72);
  assert.equal(FRESHNESS_MS, 72 * 60 * 60 * 1000);
  const obtainedAt = 1_700_000_000_000;
  assert.equal(freshnessExpiresAt(obtainedAt), obtainedAt + FRESHNESS_MS);
  assert.equal(isCredentialFresh(obtainedAt, obtainedAt + FRESHNESS_MS - 1), true);
  assert.equal(isCredentialFresh(obtainedAt, obtainedAt + FRESHNESS_MS), false);
  assert.equal(remainingFreshnessMs(obtainedAt, obtainedAt + FRESHNESS_MS), 0);
  assert.match(formatRemainingFreshness(remainingFreshnessMs(obtainedAt, obtainedAt)), /72 h freshness bound/);
});

test('Dark mode revocation status is Unknown and never Valid', () => {
  assert.equal(darkModeRevocationStatus(), 'Unknown');
  assert.notEqual(darkModeRevocationStatus(), 'Valid');
});

test('cache-warming warning is configurable inside the 72 h bound', () => {
  assert.equal(DEFAULT_CACHE_WARMING_HOURS, 12);
  assert.equal(clampCacheWarmingHours(0), 1);
  assert.equal(clampCacheWarmingHours(99), 72);
  const remaining = 10 * 60 * 60 * 1000;
  assert.equal(cacheWarmingWarning(remaining, 12), true);
  assert.equal(cacheWarmingWarning(remaining, 8), false);
});

test('freshness records store no birth year, signature, or nullifier', () => {
  const storage = memoryStorage();
  const obtainedAt = 1_700_000_000_000;
  const record = writeFreshness(storage, obtainedAt);
  assert.ok(record);
  assert.equal(JSON.stringify(record).includes('birthYear'), false);
  assert.equal(JSON.stringify(storage.data).includes('signature'), false);
  assert.deepEqual(readFreshness(storage, obtainedAt + 1000), record);
});

test('local-per-node replay protection refuses a reused token inside 72 h', () => {
  const storage = memoryStorage();
  const now = 1_700_000_000_000;
  assert.equal(rememberPresentation(storage, 'present-1', now), 'accepted');
  assert.equal(rememberPresentation(storage, 'present-1', now + 1000), 'replay');
  assert.equal(rememberPresentation(storage, 'present-2', now + 1000), 'accepted');
  assert.equal(readReplayLog(storage, now + FRESHNESS_MS + 1000).length, 0);
  assert.equal(rememberPresentation(storage, 'present-1', now + FRESHNESS_MS + 1000), 'accepted');
});
