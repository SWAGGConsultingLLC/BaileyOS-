import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { test } from 'node:test';
import { MoonEnochNote } from '../../components/moon/MoonEnochNote.tsx';
import {
  MOON_COPY_STATUS,
  MOON_GATE_LINK,
  MOON_PROMPTS,
  MOON_SHARE_CYCLE,
} from './copy.ts';
import {
  MOON_ENOCH_CITATIONS,
  MOON_ENOCH_HEADING,
  MOON_ENOCH_SOON_LABEL,
  moonEnochCitationLabel,
} from './enoch.ts';
import {
  denverCalendarDate,
  moonCalendar,
  moonCountdown,
  moonCountdownShouldReload,
  moonCyclePhase,
  moonCycleStartInstant,
  moonDayUnlocked,
  moonDayView,
  moonIsoDate,
} from './cycle.ts';
import { moonPhaseAt } from './phase.ts';
import {
  emptyMoonProgress,
  maskFromDays,
  progressFromMask,
  readMoonProgressCookie,
  signMoonProgress,
} from './progress.ts';
import { cleanShareName, linkedInShareHref, moonShareUrl } from './share.ts';

process.env.PLACEMENT_SECRET = '0123456789abcdef0123456789abcdef';

const FORBIDDEN = /\bSAFE\b|proof|tamper-proof/i;
const EM_DASH = /[\u2014\u2013]/;
const SUBJECT = '11111111-1111-4111-8111-111111111111';

/** USNO Astronomical Applications, 2027 primary phases, Universal Time. */
const USNO_2027 = [
  { phase: 'New Moon', iso: '2027-01-07T20:24:00Z' },
  { phase: 'Full Moon', iso: '2027-01-22T12:17:00Z' },
  { phase: 'New Moon', iso: '2027-02-06T15:56:00Z' },
  { phase: 'Full Moon', iso: '2027-02-20T23:23:00Z' },
  { phase: 'New Moon', iso: '2027-03-08T09:29:00Z' },
  { phase: 'Full Moon', iso: '2027-03-22T10:44:00Z' },
  { phase: 'New Moon', iso: '2027-04-06T23:51:00Z' },
  { phase: 'Full Moon', iso: '2027-04-20T22:27:00Z' },
  { phase: 'New Moon', iso: '2027-05-06T10:58:00Z' },
  { phase: 'Full Moon', iso: '2027-05-20T10:59:00Z' },
  { phase: 'New Moon', iso: '2027-06-04T19:40:00Z' },
  { phase: 'Full Moon', iso: '2027-06-19T00:44:00Z' },
  { phase: 'New Moon', iso: '2027-07-04T03:02:00Z' },
  { phase: 'Full Moon', iso: '2027-07-18T15:45:00Z' },
  { phase: 'New Moon', iso: '2027-08-02T10:05:00Z' },
  { phase: 'Full Moon', iso: '2027-08-17T07:29:00Z' },
  { phase: 'New Moon', iso: '2027-08-31T17:41:00Z' },
  { phase: 'Full Moon', iso: '2027-09-15T23:03:00Z' },
  { phase: 'New Moon', iso: '2027-09-30T02:36:00Z' },
  { phase: 'Full Moon', iso: '2027-10-15T13:47:00Z' },
  { phase: 'New Moon', iso: '2027-10-29T13:36:00Z' },
  { phase: 'Full Moon', iso: '2027-11-14T03:26:00Z' },
  { phase: 'New Moon', iso: '2027-11-28T03:24:00Z' },
  { phase: 'Full Moon', iso: '2027-12-13T16:09:00Z' },
  { phase: 'New Moon', iso: '2027-12-27T20:12:00Z' },
] as const;

function angleGap(actual: number, expected: number): number {
  const gap = Math.abs(actual - expected) % 360;
  return gap > 180 ? 360 - gap : gap;
}

test('computed phases match USNO 2027 new and full moon instants', () => {
  for (const event of USNO_2027) {
    const phase = moonPhaseAt(new Date(event.iso));
    if (event.phase === 'New Moon') {
      assert.equal(angleGap(phase.elongation, 0) < 1.5, true, `${event.iso} elongation ${phase.elongation}`);
      assert.equal(phase.illumination < 0.01, true, `${event.iso} illumination ${phase.illumination}`);
      assert.equal(phase.name, 'New moon');
    } else {
      assert.equal(angleGap(phase.elongation, 180) < 1.5, true, `${event.iso} elongation ${phase.elongation}`);
      assert.equal(phase.illumination > 0.99, true, `${event.iso} illumination ${phase.illumination}`);
      assert.equal(phase.name, 'Full moon');
    }
  }
});

test('January 2027 calendar days use computed Denver-noon phases', () => {
  const newMoonDay = moonDayView(7, new Date('2027-01-07T19:00:00Z'));
  const fullMoonDay = moonDayView(22, new Date('2027-01-22T19:00:00Z'));
  assert.equal(newMoonDay?.phase.name, 'New moon');
  assert.equal(fullMoonDay?.phase.name, 'Full moon');
  assert.equal(moonIsoDate(1), '2027-01-01');
  assert.equal(moonIsoDate(28), '2027-01-28');
  assert.equal(moonCalendar(new Date('2026-12-29T18:00:00Z')).every(day => day.unlocked === false), true);
  assert.equal(moonDayUnlocked(1, new Date('2027-01-01T07:00:00Z')), true);
  assert.equal(moonDayUnlocked(2, new Date('2027-01-01T07:00:00Z')), false);
});

test('cycle states follow America/Denver dates', () => {
  assert.equal(denverCalendarDate(new Date('2026-12-31T06:59:59.000Z')), '2026-12-30');
  assert.equal(moonCyclePhase(new Date('2026-12-29T18:00:00.000Z')), 'before');
  assert.equal(moonCyclePhase(new Date('2027-01-01T07:00:00.000Z')), 'during');
  assert.equal(moonCyclePhase(new Date('2027-01-29T07:00:00.000Z')), 'after');
  assert.equal(moonCycleStartInstant().toISOString(), '2027-01-01T07:00:00.000Z');
  const before = moonCountdown(new Date('2026-12-31T07:00:00.000Z'));
  assert.equal(before.days, 1);
});

test('the countdown reloads once when it reaches zero', () => {
  const start = moonCycleStartInstant();
  const before = moonCountdown(new Date('2026-12-31T07:00:00.000Z'));
  const atStart = moonCountdown(start);
  assert.equal(before.totalMs > 0, true);
  assert.equal(atStart.totalMs, 0);
  assert.equal(moonCountdownShouldReload(before.totalMs, false), false);
  assert.equal(moonCountdownShouldReload(atStart.totalMs, false), true);
  assert.equal(moonCountdownShouldReload(atStart.totalMs, true), false);
  const countdown = readFileSync(new URL('../../components/moon/MoonCountdown.tsx', import.meta.url), 'utf8');
  assert.match(countdown, /moonCountdownShouldReload/);
  assert.match(countdown, /window\.location\.reload\(\)/);
  assert.match(countdown, /baileyos_moon_open_reload/);
  assert.equal(EM_DASH.test(countdown), false);
});

test('proposed copy has 28 prompts and stays plain', () => {
  assert.equal(MOON_COPY_STATUS, 'PROPOSED');
  assert.equal(MOON_PROMPTS.length, 28);
  const copy = readFileSync(new URL('./copy.ts', import.meta.url), 'utf8');
  assert.match(copy, /STATUS: PROPOSED/);
  const blob = [copy, MOON_PROMPTS.join('\n'), MOON_SHARE_CYCLE, MOON_GATE_LINK].join('\n');
  assert.equal(FORBIDDEN.test(blob), false);
  assert.equal(EM_DASH.test(blob), false);
  const files = [
    '../../app/moon/page.tsx',
    '../../app/moon/day/[n]/page.tsx',
    '../../app/moon/og/route.tsx',
    '../../components/moon/MoonShare.tsx',
    '../../components/moon/MoonCountdown.tsx',
    '../../components/moon/MoonEnochNote.tsx',
    './share.ts',
    './cycle.ts',
    './enoch.ts',
  ].map(rel => readFileSync(new URL(rel, import.meta.url), 'utf8')).join('\n');
  assert.equal(FORBIDDEN.test(files), false);
  assert.equal(EM_DASH.test(files), false);
  assert.match(files, /linkedin.com\/sharing\/share-offsite\/\?url=/);
  assert.equal(files.includes('streetAddress'), false);
});

test('signed progress cookie stays bound to the member and needs no table', async () => {
  const signed = await signMoonProgress(SUBJECT, maskFromDays([1, 2, 28]));
  assert.equal(Boolean(signed), true);
  const progress = await readMoonProgressCookie(SUBJECT, signed);
  assert.deepEqual(progress.days, [1, 2, 28]);
  assert.equal(progress.badge, false);
  const other = await readMoonProgressCookie('22222222-2222-4222-8222-222222222222', signed);
  assert.deepEqual(other, emptyMoonProgress());
  const full = progressFromMask(maskFromDays(Array.from({ length: 28 }, (_, i) => i + 1)));
  assert.equal(full.badge, true);
  const source = readFileSync(new URL('./progress.ts', import.meta.url), 'utf8');
  assert.equal(source.includes('create table'), false);
  assert.equal(source.includes('cron'), false);
});

test('the Enoch explainer renders on the calendar with cited chapter links', () => {
  const html = renderToStaticMarkup(createElement(MoonEnochNote));
  const page = readFileSync(new URL('../../app/moon/page.tsx', import.meta.url), 'utf8');
  assert.match(page, /MoonEnochNote/);
  assert.match(html, new RegExp(MOON_ENOCH_HEADING));
  assert.match(html, /364 days/);
  assert.match(html, /354-day moon year/);
  assert.match(html, /10 days behind the sun/);
  assert.match(html, /Steward/);
  assert.match(html, /28-day rule/);
  assert.match(html, /month length/);
  assert.equal(html.includes('January 7 at 1:24 PM MST'), true);
  assert.equal(html.includes('January 22 at 5:17 AM MST'), true);
  assert.match(html, new RegExp(MOON_ENOCH_SOON_LABEL));
  assert.match(html, /spring equinox/);
  assert.equal(MOON_ENOCH_CITATIONS.length, 8);
  for (const item of MOON_ENOCH_CITATIONS) {
    assert.equal(html.includes(item.quote), true, item.quote);
    assert.equal(html.includes(`href="${item.href}"`), true, item.href);
    assert.equal(html.includes(moonEnochCitationLabel(item)), true, moonEnochCitationLabel(item));
    assert.equal(item.href, `https://os.swaggconsulting.com/canon/enoch/${item.chapter}/`);
  }
  assert.equal(FORBIDDEN.test(html), false);
  assert.equal(EM_DASH.test(html), false);
});

test('LinkedIn share uses the offsite URL and keeps the name optional', () => {
  const plain = moonShareUrl(4, null, 'https://baileyos-app.vercel.app');
  assert.equal(plain, 'https://baileyos-app.vercel.app/moon/day/4');
  const named = moonShareUrl(4, 'Ada Lovelace', 'https://baileyos-app.vercel.app');
  assert.equal(named, 'https://baileyos-app.vercel.app/moon/day/4?as=Ada%20Lovelace');
  assert.equal(
    linkedInShareHref(plain),
    'https://www.linkedin.com/sharing/share-offsite/?url=https%3A%2F%2Fbaileyos-app.vercel.app%2Fmoon%2Fday%2F4',
  );
  assert.equal(cleanShareName('ada@example.test'), null);
  assert.equal(cleanShareName(SUBJECT), null);
  assert.equal(cleanShareName('Ada Lovelace'), 'Ada Lovelace');
});
