/** Free moon cycle dates use America/Denver calendar days. */

import { moonPhaseAt, type MoonPhase } from './phase';
import { MOON_PROMPTS } from './copy';

export const MOON_TIME_ZONE = 'America/Denver';
export const MOON_START_DATE = '2027-01-01';
export const MOON_END_DATE = '2027-01-28';
export const MOON_DAY_COUNT = 28;

export type MoonCyclePhase = 'before' | 'during' | 'after';

export type MoonCountdown = {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  totalMs: number;
};

export type MoonDay = {
  day: number;
  isoDate: string;
  unlocked: boolean;
  today: boolean;
  prompt: string;
  phase: MoonPhase;
};

const DATE_PARTS = new Intl.DateTimeFormat('en-CA', {
  timeZone: MOON_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const ZONE_PARTS = new Intl.DateTimeFormat('en-US', {
  timeZone: MOON_TIME_ZONE,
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

export function denverMidnight(isoDate: string): Date {
  const utcGuess = new Date(`${isoDate}T00:00:00.000Z`);
  const first = new Date(utcGuess.getTime() - zoneOffsetMs(utcGuess));
  return new Date(utcGuess.getTime() - zoneOffsetMs(first));
}

/** Local noon in America/Denver, used as the phase instant for that calendar day. */
export function denverNoon(isoDate: string): Date {
  return new Date(denverMidnight(isoDate).getTime() + 12 * 60 * 60 * 1000);
}

export function moonCycleStartInstant(): Date {
  return denverMidnight(MOON_START_DATE);
}

export function moonCyclePhase(now: Date = new Date()): MoonCyclePhase {
  const day = denverCalendarDate(now);
  if (day < MOON_START_DATE) return 'before';
  if (day <= MOON_END_DATE) return 'during';
  return 'after';
}

export function moonCountdown(now: Date = new Date()): MoonCountdown {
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

/** Reload once when the countdown reaches zero so locked tiles can open. */
export function moonCountdownShouldReload(totalMs: number, alreadyReloaded: boolean): boolean {
  return !alreadyReloaded && totalMs <= 0;
}

export function moonIsoDate(day: number): string | null {
  if (!Number.isInteger(day) || day < 1 || day > MOON_DAY_COUNT) return null;
  return `2027-01-${String(day).padStart(2, '0')}`;
}

export function moonDayNumber(now: Date = new Date()): number | null {
  const phase = moonCyclePhase(now);
  if (phase === 'before') return null;
  if (phase === 'after') return MOON_DAY_COUNT;
  const iso = denverCalendarDate(now);
  const day = Number(iso.slice(-2));
  return day >= 1 && day <= MOON_DAY_COUNT ? day : null;
}

export function moonDayUnlocked(day: number, now: Date = new Date()): boolean {
  const iso = moonIsoDate(day);
  if (!iso) return false;
  return denverCalendarDate(now) >= iso;
}

export function moonPrompt(day: number): string | null {
  if (!Number.isInteger(day) || day < 1 || day > MOON_PROMPTS.length) return null;
  return MOON_PROMPTS[day - 1] ?? null;
}

export function moonDayView(day: number, now: Date = new Date()): MoonDay | null {
  const isoDate = moonIsoDate(day);
  const prompt = moonPrompt(day);
  if (!isoDate || !prompt) return null;
  const todayIso = denverCalendarDate(now);
  return {
    day,
    isoDate,
    unlocked: todayIso >= isoDate,
    today: todayIso === isoDate,
    prompt,
    phase: moonPhaseAt(denverNoon(isoDate)),
  };
}

export function moonCalendar(now: Date = new Date()): MoonDay[] {
  const days: MoonDay[] = [];
  for (let day = 1; day <= MOON_DAY_COUNT; day += 1) {
    const view = moonDayView(day, now);
    if (view) days.push(view);
  }
  return days;
}

export function formatMoonDate(isoDate: string): string {
  const date = denverNoon(isoDate);
  return new Intl.DateTimeFormat('en-US', {
    timeZone: MOON_TIME_ZONE,
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}
