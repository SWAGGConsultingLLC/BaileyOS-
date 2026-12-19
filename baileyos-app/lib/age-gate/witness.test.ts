import assert from 'node:assert/strict';
import test from 'node:test';
import { RETENTION_MS } from './retention.ts';
import {
  WITNESS_KEY,
  appendWitnessEntry,
  buildWitnessEntry,
  clearWitnessLog,
  containsForbiddenWitnessFields,
  purgeExpiredWitnessLog,
  readWitnessLog,
} from './witness.ts';
import { AGE_GATE_LOCAL_KEYS, clearAgeGateLocalState } from './localState.ts';
import { CACHE_KEY } from './retention.ts';
import { FRESHNESS_KEY } from './freshness.ts';
import { REPLAY_KEY } from './replay.ts';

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

function sampleEntry(recordedAt: number, id = 'witness-1') {
  return buildWitnessEntry({
    id,
    recordedAt,
    action: 'self-attestation-acceptance',
    verificationValidity: 'Pass',
    credentialTrust: 'Untrusted',
    operationalAssurance: 'Requires steward review',
    failClosed: true,
    mode: 'online',
  });
}

test('a steward override writes a PII-free Witness Log entry', () => {
  const storage = memoryStorage();
  const recordedAt = 1_700_000_000_000;
  const entry = sampleEntry(recordedAt);
  const log = appendWitnessEntry(storage, entry, recordedAt);
  assert.equal(log.length, 1);
  assert.equal(JSON.stringify(log).includes('birthYear'), false);
  assert.equal(JSON.stringify(log).includes('1990'), false);
  assert.equal(JSON.stringify(log).includes('signature'), false);
  assert.equal(JSON.stringify(log).includes('nullifier'), false);
  assert.equal(entry.authority, 'steward-logged');
  assert.equal(entry.expiresAt, recordedAt + RETENTION_MS);
});

test('Witness Log entries expire at the 28-day hard cap and forbidden fields are dropped', () => {
  const storage = memoryStorage();
  const recordedAt = 1_700_000_000_000;
  appendWitnessEntry(storage, sampleEntry(recordedAt), recordedAt);
  assert.equal(readWitnessLog(storage, recordedAt + RETENTION_MS - 1).length, 1);
  assert.equal(readWitnessLog(storage, recordedAt + RETENTION_MS).length, 0);
  assert.equal(storage.getItem(WITNESS_KEY), null);

  const dirty = { ...sampleEntry(recordedAt, 'dirty'), birthYear: 1990, signature: 'raw', nullifier: 'linkable' };
  assert.equal(containsForbiddenWitnessFields(dirty), true);
  storage.setItem(WITNESS_KEY, JSON.stringify([dirty]));
  assert.equal(readWitnessLog(storage, recordedAt).length, 0);
  assert.equal(storage.getItem(WITNESS_KEY), null);
});

test('purgeExpiredWitnessLog reports when a 28-day record is dropped', () => {
  const storage = memoryStorage();
  const recordedAt = 1_700_000_000_000;
  appendWitnessEntry(storage, sampleEntry(recordedAt), recordedAt);
  assert.equal(purgeExpiredWitnessLog(storage, recordedAt + 1000), false);
  assert.equal(purgeExpiredWitnessLog(storage, recordedAt + RETENTION_MS), true);
});

test('Clear wipes Witness Log and every other Age Gate local key', () => {
  const storage = memoryStorage();
  const recordedAt = Date.now();
  appendWitnessEntry(storage, sampleEntry(recordedAt), recordedAt);
  storage.setItem(CACHE_KEY, '{"outcome":"above"}');
  storage.setItem(FRESHNESS_KEY, '{"obtainedAt":1}');
  storage.setItem(REPLAY_KEY, '[]');
  assert.equal(AGE_GATE_LOCAL_KEYS.includes(WITNESS_KEY), true);
  clearWitnessLog(storage);
  assert.equal(storage.getItem(WITNESS_KEY), null);
  appendWitnessEntry(storage, sampleEntry(recordedAt), recordedAt);
  clearAgeGateLocalState(storage);
  for (const key of AGE_GATE_LOCAL_KEYS) {
    assert.equal(storage.getItem(key), null);
  }
});
