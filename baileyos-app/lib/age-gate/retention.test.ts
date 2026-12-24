import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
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

const MIGRATIONS_DIR = fileURLToPath(new URL('../../supabase/migrations/', import.meta.url));
const INIT_SQL_SHA256 = 'bb308ab6c65991e7873a24910b61dfbb3a3c265480c09453c42ff8d678809fde';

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

test('the latest purge_old_placements migration defaults to 28 days and keeps live grants', () => {
  const files = readdirSync(MIGRATIONS_DIR).filter((name) => name.endsWith('.sql')).sort();
  const defining = files.filter((name) =>
    readFileSync(join(MIGRATIONS_DIR, name), 'utf8').includes('purge_old_placements'),
  );
  assert.ok(defining.length >= 1);
  const latestName = defining[defining.length - 1];
  const latest = readFileSync(join(MIGRATIONS_DIR, latestName), 'utf8');

  assert.match(latest, /p_days integer default 28/);
  assert.equal(latest.includes('p_days integer default 90'), false);
  assert.equal(latest.includes('p_days int default 90'), false);
  assert.match(latest, /public\.archive_then_purge_placement/);
  assert.match(latest, /public\.checkin_archive_cycles/);
  assert.match(latest, /search_path to 'public', 'extensions'/);
  assert.match(
    latest,
    /revoke execute on function public\.purge_old_placements\(integer\) from public, anon, authenticated/,
  );
  assert.match(
    latest,
    /grant execute on function public\.purge_old_placements\(integer\) to service_role/,
  );

  const initSql = readFileSync(join(MIGRATIONS_DIR, '001_init.sql'));
  assert.equal(createHash('sha256').update(initSql).digest('hex'), INIT_SQL_SHA256);
  assert.match(initSql.toString('utf8'), /create function purge_old_placements\(p_days int default 90\)/);
});
