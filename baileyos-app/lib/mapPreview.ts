import type { Metadata } from 'next';
import { HOME_DESCRIPTION, HOME_TITLE } from './seo/copy';
import { publicPageMetadata } from './seo/metadata';
import { DEFAULT_SITE_URL } from './seo/site';

export const MAP_TITLE = HOME_TITLE;
export const MAP_DESCRIPTION = HOME_DESCRIPTION;
export const MAP_IMAGE_PATH = '/brew/question-001.png?v=2';

/** Canonical origin for map share tags. The serving host does not change it. */
export function mapOrigin(_hostHeader?: string | null): string {
  return DEFAULT_SITE_URL;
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
