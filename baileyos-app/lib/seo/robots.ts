import type { MetadataRoute } from 'next';
import { AI_CRAWLER_AGENTS } from './aiCrawlers';
import { ROBOTS_ALLOW, ROBOTS_DISALLOW } from './routes';
import { absoluteUrl, siteUrl } from './site';

export const LINKEDIN_BOT = 'LinkedInBot';
export const SEARCH_PREVIEW_BOTS = [
  'Googlebot',
  'Bingbot',
  LINKEDIN_BOT,
  'facebookexternalhit',
  'Twitterbot',
] as const;

export function robotsDocument(origin = siteUrl()): MetadataRoute.Robots {
  const allow = [...ROBOTS_ALLOW];
  const disallow = [...ROBOTS_DISALLOW];
  return {
    rules: [
      {
        userAgent: '*',
        allow,
        disallow,
      },
      ...SEARCH_PREVIEW_BOTS.map(userAgent => ({
        userAgent,
        allow: [...allow],
        disallow: [...disallow],
      })),
      ...AI_CRAWLER_AGENTS.map(userAgent => ({
        userAgent,
        disallow: ['/'],
      })),
    ],
    sitemap: absoluteUrl('/sitemap.xml', origin),
    host: origin.replace(/^https:\/\//, ''),
  };
}
