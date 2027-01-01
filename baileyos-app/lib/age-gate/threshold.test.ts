import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { CACHE_KEY, buildCachedOutcome, writeCache } from './retention.ts';
import { canAuthorizeOpen, checkAgeThreshold, parseBirthYear } from './threshold.ts';

test('birth year parsing stays local and rejects impossible years', () => {
  assert.equal(parseBirthYear('1990', 2026), 1990);
  assert.equal(parseBirthYear(' 2008 ', 2026), 2008);
  assert.equal(parseBirthYear('1899', 2026), null);
  assert.equal(parseBirthYear('2027', 2026), null);
  assert.equal(parseBirthYear('90', 2026), null);
  assert.equal(parseBirthYear('1990-01-01', 2026), null);
});

test('the on-device threshold check prepares a recommendation and never returns the birth year', () => {
  const above = checkAgeThreshold(1990, 18, 2026);
  const below = checkAgeThreshold(2012, 18, 2026);
  const boundary = checkAgeThreshold(2008, 18, 2026);
  const invalid = checkAgeThreshold(null, 18, 2026);

  assert.equal(above.outcome, 'above');
  assert.equal(below.outcome, 'below');
  assert.equal(boundary.outcome, 'boundary');
  assert.equal(invalid.outcome, 'invalid');
  for (const result of [above, below, boundary, invalid]) {
    assert.equal(result.humanAuthorizationRequired, true);
    assert.equal(JSON.stringify(result).includes('1990'), false);
    assert.equal(JSON.stringify(result).includes('2012'), false);
    assert.equal(JSON.stringify(result).includes('2008'), false);
    assert.equal('birthYear' in result, false);
  }
  assert.equal(canAuthorizeOpen('above'), true);
  assert.equal(canAuthorizeOpen('boundary'), true);
  assert.equal(canAuthorizeOpen('below'), false);
  assert.equal(canAuthorizeOpen('invalid'), false);
});

test('remembering an outcome writes no PII into storage', () => {
  const data: Record<string, string> = {};
  const storage = {
    setItem(key: string, value: string) {
      data[key] = value;
    },
  };
  const birthYear = 1994;
  const check = checkAgeThreshold(birthYear, 18, 2026);
  assert.equal(check.outcome, 'above');
  writeCache(storage, buildCachedOutcome({
    outcome: 'above',
    threshold: 18,
    recordedAt: 1_700_000_000_000,
    mode: 'online',
    authorized: true,
  }));
  assert.equal(CACHE_KEY in data, true);
  assert.equal(data[CACHE_KEY].includes('1994'), false);
  assert.equal(data[CACHE_KEY].includes('birthYear'), false);
  assert.equal(data[CACHE_KEY].includes('birth_year'), false);
});

test('the threshold module and page never send or persist a birth year', () => {
  const files = [
    'lib/age-gate/threshold.ts',
    'lib/age-gate/retention.ts',
    'app/age-gate/page.tsx',
    'components/age-gate/AgeGateApp.tsx',
  ];
  const src = files.map((file) => readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8')).join('\n');
  const app = readFileSync(new URL('../../components/age-gate/AgeGateApp.tsx', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /localStorage\.setItem\([^)]*birthYear/);
  assert.doesNotMatch(app, /JSON\.stringify\([^)]*birthYear/);
  assert.doesNotMatch(app, /fetch\([^)]*birthYear/);
  assert.match(src, /never sent/i);
  assert.match(app, /birthYear/);
});
