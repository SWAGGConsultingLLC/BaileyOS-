import { linkedInPresentation } from '../identity';
import { absoluteUrl, siteUrl } from '../seo/site';
import { MOON_SHARE_CYCLE } from './copy';

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/i;

export function moonDayPath(day: number): string {
  return `/moon/day/${day}`;
}

export function cleanShareName(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const name = value.trim().replace(/\s+/g, ' ');
  if (!name || name.length > 80) return null;
  if (name.includes('@') || UUID.test(name)) return null;
  if (/[<>&]/.test(name)) return null;
  return name;
}

export function shareNameFromIdentity(identityData: unknown, chosen: boolean): string | null {
  if (!chosen) return null;
  return cleanShareName(linkedInPresentation(identityData).name);
}

export function moonSharePath(day: number, name: string | null): string {
  const path = moonDayPath(day);
  return name ? `${path}?as=${encodeURIComponent(name)}` : path;
}

export function moonShareUrl(day: number, name: string | null, origin = siteUrl()): string {
  return absoluteUrl(moonSharePath(day, name), origin);
}

export function linkedInShareHref(pageUrl: string): string {
  return `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(pageUrl)}`;
}

export function moonOgImagePath(day: number, name: string | null): string {
  const params = new URLSearchParams({ day: String(day) });
  if (name) params.set('as', name);
  return `/moon/og?${params.toString()}`;
}

export function moonOgAlt(day: number, phaseName: string, name: string | null): string {
  const who = name ? `${name}, ` : '';
  return `${who}Day ${day} of 28, ${phaseName}, ${MOON_SHARE_CYCLE}`;
}
