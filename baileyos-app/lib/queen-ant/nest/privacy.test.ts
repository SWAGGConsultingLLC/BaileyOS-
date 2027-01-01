import assert from 'node:assert/strict';
import { test } from 'node:test';
import { filterByPrivacy, publicNeverSeesStewardOnly } from './privacy.ts';
import { searchNest } from './search.ts';
import type { NestSignal } from './types.ts';

const rows: NestSignal[] = [
  {
    source: 'visit_category_totals',
    kind: 'visit_total',
    occurred_at: '2027-01-01T00:00:00.000Z',
    privacy_class: 'public_aggregate',
    region_h3: null,
    summary: 'Visit total logged_in: 3',
    ref: 'visit_category_totals:logged_in',
  },
  {
    source: 'visit_events',
    kind: 'visit',
    occurred_at: '2027-01-01T00:00:00.000Z',
    privacy_class: 'steward_only',
    region_h3: null,
    summary: 'Visit event blocked',
    ref: 'visit_events:9',
  },
];

test('public callers never receive steward_only rows', () => {
  const visible = filterByPrivacy(rows, false);
  assert.equal(visible.length, 1);
  assert.equal(visible[0]?.privacy_class, 'public_aggregate');
  assert.equal(publicNeverSeesStewardOnly(visible), true);
});

test('steward callers receive steward_only rows too', () => {
  const visible = filterByPrivacy(rows, true);
  assert.equal(visible.length, 2);
  assert.equal(visible.some((row) => row.privacy_class === 'steward_only'), true);
});

test('search hides steward_only rows from a public caller', async () => {
  const result = await searchNest({
    q: 'visit',
    steward: false,
    now: new Date('2027-01-01T12:00:00.000Z'),
    signals: rows,
    canonVerses: [],
  });
  assert.equal(result.signals.every((row) => row.privacy_class === 'public_aggregate'), true);
  assert.equal(result.signals.some((row) => row.ref === 'visit_events:9'), false);
});
