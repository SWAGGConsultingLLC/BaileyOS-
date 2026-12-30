import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  MOON_CYCLE_DURING_HEADLINE,
  MOON_CYCLE_HEADLINE,
  MOON_CYCLE_PAID_NOTE,
  denverCalendarDate,
  moonCycleAnnouncement,
  moonCycleBannerVisible,
  moonCycleCountdown,
  moonCyclePhase,
  moonCycleStartInstant,
} from './moonCycle.ts';

const FORBIDDEN = /\bSAFE\b|proof|tamper-proof/i;
const EM_DASH = /[\u2014\u2013]/;

test('moon cycle phases follow America/Denver calendar days', () => {
  assert.equal(denverCalendarDate(new Date('2026-12-31T06:59:59.000Z')), '2026-12-30');
  assert.equal(denverCalendarDate(new Date('2026-12-31T07:00:00.000Z')), '2026-12-31');
  assert.equal(moonCyclePhase(new Date('2026-12-29T18:00:00.000Z')), 'before');
  assert.equal(moonCyclePhase(new Date('2027-01-01T06:59:59.000Z')), 'before');
  assert.equal(moonCyclePhase(new Date('2027-01-01T07:00:00.000Z')), 'during');
  assert.equal(moonCyclePhase(new Date('2027-01-29T06:59:59.000Z')), 'during');
  assert.equal(moonCyclePhase(new Date('2027-01-29T07:00:00.000Z')), 'after');
  assert.equal(moonCycleBannerVisible(new Date('2027-01-28T18:00:00.000Z')), true);
  assert.equal(moonCycleBannerVisible(new Date('2027-01-29T07:00:00.000Z')), false);
});

test('countdown reaches zero at the Denver start of January 1, 2027', () => {
  const start = moonCycleStartInstant();
  assert.equal(start.toISOString(), '2027-01-01T07:00:00.000Z');
  const before = moonCycleCountdown(new Date('2026-12-31T07:00:00.000Z'));
  assert.equal(before.days, 1);
  assert.equal(before.hours, 0);
  const atStart = moonCycleCountdown(start);
  assert.equal(atStart.totalMs, 0);
  assert.equal(atStart.days, 0);
});

test('announcement copy stays plain and hides after January 28', () => {
  assert.equal(moonCycleAnnouncement(new Date('2026-12-29T18:00:00.000Z')), MOON_CYCLE_HEADLINE);
  assert.equal(moonCycleAnnouncement(new Date('2027-01-15T18:00:00.000Z')), MOON_CYCLE_DURING_HEADLINE);
  assert.equal(moonCycleAnnouncement(new Date('2027-01-29T07:00:00.000Z')), null);
  const blob = [MOON_CYCLE_HEADLINE, MOON_CYCLE_DURING_HEADLINE, MOON_CYCLE_PAID_NOTE].join('\n');
  assert.equal(FORBIDDEN.test(blob), false);
  assert.equal(EM_DASH.test(blob), false);
  assert.equal(/\$\d/.test(blob), false);
  assert.match(MOON_CYCLE_HEADLINE, /January 1 to 28, 2027/);
  assert.match(MOON_CYCLE_HEADLINE, /Sign in with LinkedIn to save your seat/);
});

test('gate banner source stays free of forbidden words and prices', () => {
  const banner = readFileSync(new URL('../../components/gate/MoonCycleBanner.tsx', import.meta.url), 'utf8');
  const page = readFileSync(new URL('../../app/gate/page.tsx', import.meta.url), 'utf8');
  const og = readFileSync(new URL('../../app/gate/opengraph-image.tsx', import.meta.url), 'utf8');
  const files = [banner, page, og].join('\n');
  assert.match(page, /MoonCycleBanner/);
  assert.match(page, /gateJsonLd/);
  assert.match(banner, /MOON_CYCLE_DURING_HEADLINE/);
  assert.match(banner, /href="\/moon"/);
  assert.match(readFileSync(new URL('./moonCycle.ts', import.meta.url), 'utf8'), /Free now through Jan 28/);
  assert.equal(FORBIDDEN.test(files), false);
  assert.equal(EM_DASH.test(files), false);
  assert.equal(/\$\d/.test(files), false);
});
