/**
 * Moon cycle attendance lives in a signed cookie on this browser.
 * No new table is required. Date math happens at request time.
 */

export const MOON_PROGRESS_COOKIE = 'baileyos_moon_cycle';
export const MOON_PROGRESS_MAX_AGE = 60 * 60 * 24 * 90;

const SUBJECT = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const COOKIE = /^v1\.([0-9a-f-]{36})\.([0-9a-f]{7})\.([0-9a-f]{64})$/i;

export type MoonProgress = {
  days: number[];
  count: number;
  badge: boolean;
};

function secret(): string | null {
  const value = process.env.PLACEMENT_SECRET ?? '';
  return value.length >= 32 ? value : null;
}

function bytesToHex(bytes: ArrayBuffer): string {
  return [...new Uint8Array(bytes)].map(byte => byte.toString(16).padStart(2, '0')).join('');
}

async function hmacHex(message: string, key: string): Promise<string> {
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(key),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const signed = await crypto.subtle.sign('HMAC', cryptoKey, new TextEncoder().encode(message));
  return bytesToHex(signed);
}

function sameHex(left: string, right: string): boolean {
  if (left.length !== right.length) return false;
  let diff = 0;
  for (let i = 0; i < left.length; i += 1) diff |= left.charCodeAt(i) ^ right.charCodeAt(i);
  return diff === 0;
}

export function emptyMoonProgress(): MoonProgress {
  return { days: [], count: 0, badge: false };
}

export function progressFromMask(mask: number): MoonProgress {
  const days: number[] = [];
  for (let day = 1; day <= 28; day += 1) {
    if (mask & (1 << (day - 1))) days.push(day);
  }
  return { days, count: days.length, badge: days.length === 28 };
}

export function maskFromDays(days: Iterable<number>): number {
  let mask = 0;
  for (const day of days) {
    if (Number.isInteger(day) && day >= 1 && day <= 28) mask |= 1 << (day - 1);
  }
  return mask >>> 0;
}

function maskHex(mask: number): string {
  return (mask >>> 0).toString(16).padStart(7, '0');
}

export async function signMoonProgress(subject: string, mask: number): Promise<string | null> {
  const key = secret();
  if (!key || !SUBJECT.test(subject)) return null;
  const body = `v1.${subject}.${maskHex(mask)}`;
  return `${body}.${await hmacHex(body, key)}`;
}

export async function readMoonProgressCookie(subject: string, cookie: string | null | undefined): Promise<MoonProgress> {
  const key = secret();
  if (!key || !SUBJECT.test(subject) || !cookie) return emptyMoonProgress();
  const parsed = COOKIE.exec(cookie);
  if (!parsed) return emptyMoonProgress();
  if (parsed[1].toLowerCase() !== subject.toLowerCase()) return emptyMoonProgress();
  const body = `v1.${parsed[1]}.${parsed[2].toLowerCase()}`;
  const expected = await hmacHex(body, key);
  if (!sameHex(expected, parsed[3].toLowerCase())) return emptyMoonProgress();
  return progressFromMask(Number.parseInt(parsed[2], 16));
}

export function moonProgressCookieHeader(value: string): {
  name: string;
  value: string;
  httpOnly: true;
  sameSite: 'lax';
  secure: boolean;
  path: string;
  maxAge: number;
} {
  return {
    name: MOON_PROGRESS_COOKIE,
    value,
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: MOON_PROGRESS_MAX_AGE,
  };
}
