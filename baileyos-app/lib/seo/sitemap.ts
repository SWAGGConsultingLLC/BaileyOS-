import { catalogForPath } from './catalog';
import { versionedImageUrl } from './metadata';
import { PUBLIC_INDEXABLE_PATHS } from './routes';
import { absoluteUrl, siteUrl } from './site';

export type SitemapEntry = {
  url: string;
  changeFrequency: 'daily' | 'weekly';
  priority: number;
  images: string[];
};

function sitemapImage(path: string, origin: string): string[] {
  const entry = catalogForPath(path);
  if (!entry) {
    if (path.startsWith('/brew/q/')) {
      const id = path.split('/')[3];
      return [versionedImageUrl(`${origin}/brew/q/${id}/opengraph-image`)];
    }
    return [];
  }
  const image = entry.imagePath.startsWith('http')
    ? entry.imagePath
    : `${origin}${entry.imagePath}`;
  return [versionedImageUrl(image)];
}

export function sitemapEntries(extraPaths: string[] = [], origin = siteUrl()): SitemapEntry[] {
  const paths = [...PUBLIC_INDEXABLE_PATHS, ...extraPaths];
  const seen = new Set<string>();
  const entries: SitemapEntry[] = [];
  for (const path of paths) {
    if (seen.has(path)) continue;
    seen.add(path);
    entries.push({
      url: absoluteUrl(path, origin),
      changeFrequency: path === '/' ? 'daily' : 'weekly',
      priority: path === '/' ? 1 : 0.7,
      images: sitemapImage(path, origin),
    });
  }
  return entries;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function sitemapXml(extraPaths: string[] = [], origin = siteUrl()): string {
  const urls = sitemapEntries(extraPaths, origin).map(entry => {
    const images = entry.images.map(image => (
      `    <image:image>\n      <image:loc>${escapeXml(image)}</image:loc>\n    </image:image>`
    )).join('\n');
    return [
      '  <url>',
      `    <loc>${escapeXml(entry.url)}</loc>`,
      `    <changefreq>${entry.changeFrequency}</changefreq>`,
      `    <priority>${entry.priority.toFixed(1)}</priority>`,
      images,
      '  </url>',
    ].filter(Boolean).join('\n');
  }).join('\n');
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
    urls,
    '</urlset>',
    '',
  ].join('\n');
}
