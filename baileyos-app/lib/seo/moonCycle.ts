/** Free moon cycle dates use America/Denver calendar days. */

export const MOON_CYCLE_TIME_ZONE = 'America/Denver';
export const MOON_CYCLE_START_DATE = '2027-01-01';
export const MOON_CYCLE_END_DATE = '2027-01-28';
export const MOON_CYCLE_PROMO_END_DATE = '2026-12-31';

export const MOON_CYCLE_HEADLINE =
  'Free for everyone for one moon cycle: January 1 to 28, 2027. Sign in with LinkedIn to save your seat.';
export const MOON_CYCLE_DURING_HEADLINE =
  'Free now through Jan 28. BaileyOS is free for everyone, fully interactive, during this moon cycle.';
export const MOON_CYCLE_PAID_NOTE = 'Paid seats come after the cycle.';
export const MOON_CYCLE_OG_LINE = 'Free for one moon cycle';
export const MOON_CYCLE_OG_DATES = 'Jan 1 to 28, 2027';
export const MOON_CYCLE_OG_ALT =
  'BaileyOS free for one moon cycle, January 1 to 28, 2027, Grand Junction, CO';

export type MoonCyclePhase = 'before' | 'during' | 'after';

export type MoonCycleCountdown = {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  totalMs: number;
};

const DATE_PARTS = new Intl.DateTimeFormat('en-CA', {
  timeZone: MOON_CYCLE_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const ZONE_PARTS = new Intl.DateTimeFormat('en-US', {
  timeZone: MOON_CYCLE_TIME_ZONE,
  hourCycle: 'h23',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
});

function partValue(parts: Intl.DateTimeFormatPart[], type: Intl.DateTimeFormatPartTypes): string {
  return parts.find(part => part.type === type)?.value ?? '';
}

/** Calendar date in America/Denver as YYYY-MM-DD. */
export function denverCalendarDate(now: Date = new Date()): string {
  return DATE_PARTS.format(now);
}

function zoneOffsetMs(instant: Date): number {
  const parts = ZONE_PARTS.formatToParts(instant);
  const asUtc = Date.UTC(
    Number(partValue(parts, 'year')),
    Number(partValue(parts, 'month')) - 1,
    Number(partValue(parts, 'day')),
    Number(partValue(parts, 'hour')),
    Number(partValue(parts, 'minute')),
    Number(partValue(parts, 'second')),
  );
  return asUtc - instant.getTime();
}

/** Instant when the given America/Denver calendar day begins. */
export function denverMidnight(isoDate: string): Date {
  const utcGuess = new Date(`${isoDate}T00:00:00.000Z`);
  const first = new Date(utcGuess.getTime() - zoneOffsetMs(utcGuess));
  return new Date(utcGuess.getTime() - zoneOffsetMs(first));
}

export function moonCycleStartInstant(): Date {
  return denverMidnight(MOON_CYCLE_START_DATE);
}

export function moonCyclePhase(now: Date = new Date()): MoonCyclePhase {
  const day = denverCalendarDate(now);
  if (day < MOON_CYCLE_START_DATE) return 'before';
  if (day <= MOON_CYCLE_END_DATE) return 'during';
  return 'after';
}

export function moonCycleBannerVisible(now: Date = new Date()): boolean {
  return moonCyclePhase(now) !== 'after';
}

export function moonCycleCountdown(now: Date = new Date()): MoonCycleCountdown {
  const totalMs = Math.max(0, moonCycleStartInstant().getTime() - now.getTime());
  const totalSeconds = Math.floor(totalMs / 1000);
  return {
    days: Math.floor(totalSeconds / 86400),
    hours: Math.floor((totalSeconds % 86400) / 3600),
    minutes: Math.floor((totalSeconds % 3600) / 60),
    seconds: totalSeconds % 60,
    totalMs,
  };
}

export function moonCycleAnnouncement(now: Date = new Date()): string | null {
  const phase = moonCyclePhase(now);
  if (phase === 'after') return null;
  if (phase === 'during') return MOON_CYCLE_DURING_HEADLINE;
  return MOON_CYCLE_HEADLINE;
}
