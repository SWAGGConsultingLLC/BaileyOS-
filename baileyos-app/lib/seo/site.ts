/** Public origin and Search Console helpers for the Next.js app. */

export const DEFAULT_SITE_URL = 'https://baileyos-app.vercel.app';
export const PUBLIC_PLACE = 'Grand Junction, CO';
export const ORGANIZATION_NAME = 'SWAGG Consulting LLC';
export const ORGANIZATION_URL = 'https://www.swaggconsulting.com';

export function normalizeSiteUrl(value: string | null | undefined): string | null {
  const raw = (value ?? '').trim().replace(/\/+$/, '');
  if (!raw) return null;
  try {
    const url = new URL(raw.includes('://') ? raw : `https://${raw}`);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    if (url.username || url.password) return null;
    if (url.pathname !== '/' || url.search || url.hash) return null;
    if (!url.hostname || url.hostname.includes('..')) return null;
    return url.origin;
  } catch {
    return null;
  }
}

/**
 * Canonical origin for public metadata, Open Graph URLs, and the sitemap.
 * Both app hosts serve the same pages. Search tags always name the Vercel host.
 * NEXT_PUBLIC_SITE_URL is ignored here so a custom host cannot declare itself canonical.
 */
export function siteUrl(_env: NodeJS.ProcessEnv = process.env): string {
  return DEFAULT_SITE_URL;
}

export function googleSiteVerification(env: NodeJS.ProcessEnv = process.env): string | undefined {
  const token = (env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION ?? '').trim();
  return token || undefined;
}

export function absoluteUrl(path: string, origin = siteUrl()): string {
  if (path === '/') return `${origin}/`;
  return `${origin}${path.startsWith('/') ? path : `/${path}`}`;
}
