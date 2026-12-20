import type { MetadataRoute } from 'next';
import { ROBOTS_ALLOW, ROBOTS_DISALLOW } from './routes';
import { absoluteUrl, siteUrl } from './site';

export function robotsDocument(origin = siteUrl()): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: [...ROBOTS_ALLOW],
      disallow: [...ROBOTS_DISALLOW],
    },
    sitemap: absoluteUrl('/sitemap.xml', origin),
    host: origin.replace(/^https:\/\//, ''),
  };
}
