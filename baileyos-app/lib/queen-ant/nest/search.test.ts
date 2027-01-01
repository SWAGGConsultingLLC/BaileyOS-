import assert from 'node:assert/strict';
import { test } from 'node:test';
import { searchNest } from './search.ts';
import { agreementScore, matchingSources, queryTokens } from './score.ts';
import type { NestSignal } from './types.ts';

const now = new Date('2027-01-01T12:00:00.000Z');

const signals: NestSignal[] = [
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
    source: 'nws',
    kind: 'weather',
    occurred_at: '2027-01-01T09:00:00.000Z',
    privacy_class: 'public_aggregate',
    region_h3: null,
    summary: 'Winter weather advisory for Grand Junction',
    ref: 'nws:1',
  },
  {
    source: 'visit_category_totals',
    kind: 'visit_total',
    occurred_at: '2027-01-01T12:00:00.000Z',
    privacy_class: 'public_aggregate',
    region_h3: null,
    summary: 'Visit total logged_in: 2',
    ref: 'visit_category_totals:logged_in',
  },
];

test('query tokens drop short words', () => {
  assert.deepEqual(queryTokens('Grand Junction quake'), ['grand', 'junction', 'quake']);
});

test('agreement counts distinct source labels that mention the same term', async () => {
  const tokens = queryTokens('Grand Junction');
  const sources = matchingSources(signals, [], tokens);
  assert.equal(agreementScore(sources), 2);
  const result = await searchNest({
    q: 'Grand Junction',
    steward: false,
    now,
    signals,
    canonVerses: [{
      book: 1,
      bookName: 'Genesis',
      chapter: 1,
      verse: 1,
      text: 'In the beginning God created the heaven and the earth.',
    }],
  });
  const quake = result.signals.find((row) => row.source === 'usgs');
  assert.ok(quake);
  assert.equal(quake?.agreement, 2);
  assert.equal(quake?.evidence_label, 'evidence weighting');
  assert.match(result.agreement_formula, /evidence weighting/);
  assert.match(result.agreement_formula, /does not prove independent observations/);
  assert.equal(result.v3, 'WITHHELD pending D18');
});

test('Canon verses add canon_81 as an independent source', async () => {
  const result = await searchNest({
    q: 'Enoch',
    steward: false,
    now,
    signals: [{
      source: 'signal_ark_inquiry',
      kind: 'canon_inquiry',
      occurred_at: now.toISOString(),
      privacy_class: 'public_aggregate',
      region_h3: null,
      summary: 'Signal Ark inquiry Enoch: 15 Canon lines in the committed index.',
      ref: 'inquiry-index:Enoch',
    }],
    canonVerses: [{
      book: 1,
      bookName: 'Genesis',
      chapter: 5,
      verse: 24,
      text: 'And Enoch walked with God: and he was not; for God took him.',
    }],
  });
  assert.equal(result.canon.length, 1);
  assert.equal(result.canon[0]?.agreement, 2);
  assert.equal(result.signals[0]?.agreement, 2);
});

test('substring hits such as Rio Grande do not count as Grand', async () => {
  const result = await searchNest({
    q: 'Grand Junction',
    steward: false,
    now,
    signals: [{
      source: 'eonet',
      kind: 'natural_event',
      occurred_at: now.toISOString(),
      privacy_class: 'public_aggregate',
      region_h3: null,
      summary: 'Prescribed Fire RX - Race Piles, Rio Grande, Colorado',
      ref: 'eonet:rio',
    }, ...signals],
    canonVerses: [{
      book: 62,
      bookName: '2 Timothy',
      chapter: 1,
      verse: 5,
      text: 'which dwelt first in thy grandmother Lois',
    }],
  });
  assert.equal(result.signals.some((row) => row.ref === 'eonet:rio'), false);
  assert.equal(result.canon.length, 0);
  assert.equal(result.signals.some((row) => row.source === 'usgs'), true);
});

test('source filter keeps one source', async () => {
  const result = await searchNest({
    q: 'Grand',
    source: 'usgs',
    steward: false,
    now,
    signals,
    canonVerses: [],
  });
  assert.equal(result.signals.every((row) => row.source === 'usgs'), true);
});
