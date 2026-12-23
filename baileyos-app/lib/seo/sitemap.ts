import type { MetadataRoute } from 'next';
import { PUBLIC_INDEXABLE_PATHS } from './routes';
import { absoluteUrl, siteUrl } from './site';

export function sitemapEntries(extraPaths: string[] = [], origin = siteUrl()): MetadataRoute.Sitemap {
  const paths = [...PUBLIC_INDEXABLE_PATHS, ...extraPaths];
  const seen = new Set<string>();
  const entries: MetadataRoute.Sitemap = [];
  for (const path of paths) {
    if (seen.has(path)) continue;
    seen.add(path);
    entries.push({
      url: absoluteUrl(path, origin),
      changeFrequency: path === '/' ? 'daily' : 'weekly',
      priority: path === '/' ? 1 : 0.7,
    });
  }
  return entries;
}
