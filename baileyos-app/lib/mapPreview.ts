import type { Metadata } from 'next';
import { appHosts } from './hosts';
import { HOME_DESCRIPTION, HOME_TITLE } from './seo/copy';
import { publicPageMetadata } from './seo/metadata';
import { DEFAULT_SITE_URL, normalizeSiteUrl } from './seo/site';

export const MAP_TITLE = HOME_TITLE;
export const MAP_DESCRIPTION = HOME_DESCRIPTION;
export const MAP_IMAGE_PATH = '/brew/question-001.png?v=2';

export function mapOrigin(hostHeader: string | null | undefined): string {
  const configured = normalizeSiteUrl(process.env.NEXT_PUBLIC_SITE_URL);
  if (configured) return configured;
  const host = (hostHeader || '').split(',')[0].trim().toLowerCase().replace(/:\d+$/, '');
  return appHosts().has(host) ? `https://${host}` : DEFAULT_SITE_URL;
}

export function mapSocialMetadata(input: { host?: string | null; path: '/' | '/suite' }): Metadata {
  const origin = mapOrigin(input.host);
  return publicPageMetadata({
    title: MAP_TITLE,
    description: MAP_DESCRIPTION,
    path: input.path,
    origin,
    imagePath: MAP_IMAGE_PATH,
  });
}
