import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CACHE_KEY,
  RETENTION_DAYS,
  RETENTION_MS,
  buildCachedOutcome,
  clearCache,
  containsPii,
  expiresAt,
  isExpired,
  purgeExpiredCache,
  readCache,
  writeCache,
} from './retention.ts';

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

test('local cache and sync-queue retention is 28 days', () => {
  assert.equal(RETENTION_DAYS, 28);
  assert.equal(RETENTION_MS, 28 * 24 * 60 * 60 * 1000);
  const recordedAt = 1_700_000_000_000;
  assert.equal(expiresAt(recordedAt), recordedAt + RETENTION_MS);
  assert.equal(isExpired(expiresAt(recordedAt), recordedAt + RETENTION_MS - 1), false);
  assert.equal(isExpired(expiresAt(recordedAt), recordedAt + RETENTION_MS), true);
});

test('an unexpired outcome can be read back, and an expired one is removed', () => {
  const storage = memoryStorage();
  const recordedAt = 1_700_000_000_000;
  const entry = buildCachedOutcome({
    outcome: 'above',
    threshold: 18,
    recordedAt,
    mode: 'dark',
    authorized: true,
  });
  assert.equal(writeCache(storage, entry), true);
  assert.deepEqual(readCache(storage, recordedAt + RETENTION_MS - 1), entry);
  assert.equal(readCache(storage, recordedAt + RETENTION_MS), null);
  assert.equal(storage.getItem(CACHE_KEY), null);
});

test('the cache never keeps birth year or other PII, and Clear wipes the record', () => {
  const storage = memoryStorage();
  const recordedAt = Date.now();
  const dirty = {
    ...buildCachedOutcome({
      outcome: 'below',
      threshold: 18,
      recordedAt,
      mode: 'online',
      authorized: false,
    }),
    birthYear: 2012,
  };
  assert.equal(containsPii(dirty), true);
  assert.equal(writeCache(storage, dirty as typeof dirty & { birthYear: number }), false);
  assert.equal(storage.getItem(CACHE_KEY), null);

  storage.setItem(CACHE_KEY, JSON.stringify(dirty));
  assert.equal(readCache(storage, recordedAt), null);
  assert.equal(storage.getItem(CACHE_KEY), null);

  const clean = buildCachedOutcome({
    outcome: 'boundary',
    threshold: 18,
    recordedAt,
    mode: 'degraded',
    authorized: false,
  });
  writeCache(storage, clean);
  assert.equal(JSON.stringify(storage.data).includes('birthYear'), false);
  assert.equal(JSON.stringify(clean).includes('2012'), false);
  clearCache(storage);
  assert.equal(storage.getItem(CACHE_KEY), null);
});

test('purgeExpiredCache reports when a 28-day record is dropped', () => {
  const storage = memoryStorage();
  const recordedAt = 1_700_000_000_000;
  writeCache(storage, buildCachedOutcome({
    outcome: 'above',
    threshold: 21,
    recordedAt,
    mode: 'online',
    authorized: false,
  }));
  assert.equal(purgeExpiredCache(storage, recordedAt + 1000), false);
  assert.equal(purgeExpiredCache(storage, recordedAt + RETENTION_MS), true);
  assert.equal(storage.getItem(CACHE_KEY), null);
});
