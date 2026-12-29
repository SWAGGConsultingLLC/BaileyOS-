import type { MetadataRoute } from 'next';
import { AI_CRAWLER_AGENTS } from './aiCrawlers';
import { ROBOTS_ALLOW, ROBOTS_DISALLOW } from './routes';
import { absoluteUrl, siteUrl } from './site';

export const LINKEDIN_BOT = 'LinkedInBot';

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
      {
        userAgent: LINKEDIN_BOT,
        allow: [...allow],
        disallow: [...disallow],
      },
      ...AI_CRAWLER_AGENTS.map(userAgent => ({
        userAgent,
        disallow: ['/'],
      })),
    ],
    sitemap: absoluteUrl('/sitemap.xml', origin),
    host: origin.replace(/^https:\/\//, ''),
  };
}
