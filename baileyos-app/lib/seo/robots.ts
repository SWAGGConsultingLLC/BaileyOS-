import type { MetadataRoute } from 'next';
import { ROBOTS_ALLOW, ROBOTS_DISALLOW } from './routes';
import { absoluteUrl, siteUrl } from './site';

export const LINKEDIN_BOT = 'LinkedInBot';

const LINKEDIN_DISALLOW = ROBOTS_DISALLOW.filter(path => path !== '/gate');

export function robotsDocument(origin = siteUrl()): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: [...ROBOTS_ALLOW],
        disallow: [...ROBOTS_DISALLOW],
      },
      {
        userAgent: LINKEDIN_BOT,
        allow: [...ROBOTS_ALLOW, '/gate'],
        disallow: [...LINKEDIN_DISALLOW],
      },
    ],
    sitemap: absoluteUrl('/sitemap.xml', origin),
    host: origin.replace(/^https:\/\//, ''),
  };
}
