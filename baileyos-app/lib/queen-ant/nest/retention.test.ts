import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { isWithinRetention, respectRetention } from './retention.ts';
import { RETENTION_DAYS, type NestSignal } from './types.ts';

const now = new Date('2027-01-01T00:00:00.000Z');

test('nest retention stays 28 days and does not extend it', () => {
  assert.equal(RETENTION_DAYS, 28);
  const fresh = new Date(now.getTime() - 27 * 24 * 60 * 60 * 1000).toISOString();
  const stale = new Date(now.getTime() - 29 * 24 * 60 * 60 * 1000).toISOString();
  assert.equal(isWithinRetention(fresh, now), true);
  assert.equal(isWithinRetention(stale, now), false);
});

test('retained sources drop rows older than 28 days', () => {
  const rows: NestSignal[] = [
    {
      source: 'visit_events',
      kind: 'visit',
      occurred_at: '2026-11-01T00:00:00.000Z',
      privacy_class: 'steward_only',
      region_h3: null,
      summary: 'Visit event blocked',
      ref: 'visit_events:1',
    },
    {
      source: 'visit_events',
      kind: 'visit',
      occurred_at: '2026-12-20T00:00:00.000Z',
      privacy_class: 'steward_only',
      region_h3: null,
      summary: 'Visit event logged_in',
      ref: 'visit_events:2',
    },
    {
      source: 'placed_count',
      kind: 'placement_total',
      occurred_at: '2026-01-01T00:00:00.000Z',
      privacy_class: 'public_aggregate',
      region_h3: null,
      summary: 'Placement total: 4',
      ref: 'placed_count:1',
    },
  ];
  const kept = respectRetention(rows, now);
  assert.deepEqual(kept.map((row) => row.ref), ['visit_events:2', 'placed_count:1']);
});

test('nest migration SQL keeps 28-day filters and does not lengthen retention', () => {
  const sql = readFileSync(new URL('../../../supabase/migrations/20270101081000_nest_signals.sql', import.meta.url), 'utf8');
  assert.match(sql, /interval '28 days'/);
  assert.equal(sql.includes("interval '29 days'"), false);
  assert.equal(sql.includes("interval '90 days'"), false);
  assert.match(sql, /create view public\.nest_signals/);
  assert.match(sql, /canon_reads_book_totals/);
  assert.match(sql, /'steward_only'::text/);
  assert.equal(/from public\.canon_reads r\s+group by r\.book/.test(sql), false);
  assert.equal(sql.includes('l.reveals'), false);
  assert.equal(sql.includes('\u2014'), false);
});
