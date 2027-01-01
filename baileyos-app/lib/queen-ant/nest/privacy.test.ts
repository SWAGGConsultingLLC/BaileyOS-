import assert from 'node:assert/strict';
import { test } from 'node:test';
import { failClosedPrivacy, filterByPrivacy, publicNeverSeesStewardOnly } from './privacy.ts';
import { normalizePrivacy } from './record.ts';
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

test('privacy fails closed unless the label is exactly public_aggregate', () => {
  assert.equal(failClosedPrivacy('public_aggregate'), 'public_aggregate');
  assert.equal(failClosedPrivacy('steward_only'), 'steward_only');
  assert.equal(failClosedPrivacy('public'), 'steward_only');
  assert.equal(failClosedPrivacy(''), 'steward_only');
  assert.equal(failClosedPrivacy(null), 'steward_only');
  assert.equal(normalizePrivacy('PUBLIC_AGGREGATE'), 'steward_only');
  assert.equal(normalizePrivacy('public_aggregate'), 'public_aggregate');
});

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

test('public search hides locked canon_reads rows and keeps book totals', async () => {
  const result = await searchNest({
    q: 'Canon',
    steward: false,
    now: new Date('2027-01-01T12:00:00.000Z'),
    signals: [
      {
        source: 'canon_reads_book_totals',
        kind: 'canon_read_count',
        occurred_at: '2027-01-01T12:00:00.000Z',
        privacy_class: 'public_aggregate',
        region_h3: null,
        summary: 'Canon reads for Genesis: 4',
        ref: 'canon_reads_book_totals:Genesis',
      },
      {
        source: 'canon_reads',
        kind: 'canon_read',
        occurred_at: '2027-01-01T11:00:00.000Z',
        privacy_class: 'steward_only',
        region_h3: null,
        summary: 'Canon read book 1 chapter 1',
        ref: 'canon_reads:12',
      },
    ],
    canonVerses: [],
  });
  assert.equal(result.signals.some((row) => row.ref === 'canon_reads:12'), false);
  assert.equal(result.signals.some((row) => row.ref === 'canon_reads_book_totals:Genesis'), true);
  assert.equal(result.signals.every((row) => row.privacy_class === 'public_aggregate'), true);
});

test('a public caller agreement count never includes steward_only sources', async () => {
  const result = await searchNest({
    q: 'Grand Junction',
    steward: false,
    now: new Date('2027-01-01T12:00:00.000Z'),
    signals: [
      {
        source: 'usgs',
        kind: 'quake',
        occurred_at: '2027-01-01T10:00:00.000Z',
        privacy_class: 'public_aggregate',
        region_h3: null,
        summary: 'M 2.1 Grand Junction earthquake',
        ref: 'usgs:1',
      },
      {
        source: 'visit_events',
        kind: 'visit',
        occurred_at: '2027-01-01T10:00:00.000Z',
        privacy_class: 'steward_only',
        region_h3: null,
        summary: 'Visit event Grand Junction blocked',
        ref: 'visit_events:3',
      },
    ],
    canonVerses: [],
  });
  const quake = result.signals.find((row) => row.source === 'usgs');
  assert.ok(quake);
  assert.equal(quake?.agreement, 1);
  assert.equal(result.signals.some((row) => row.source === 'visit_events'), false);
});

test('incomplete sources are named in the panels and API result', async () => {
  const result = await searchNest({
    q: '',
    steward: false,
    now: new Date('2027-01-01T12:00:00.000Z'),
    signals: [],
    incompleteSources: ['visit_category_totals', 'live_feeds'],
    canonVerses: [],
  });
  assert.deepEqual(result.incomplete_sources, ['visit_category_totals', 'live_feeds']);
  assert.equal(result.panels.happening.some((line) => line.includes('source unavailable in this read')), true);
});
