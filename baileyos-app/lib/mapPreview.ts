import type { Metadata } from 'next';
import { HOME_DESCRIPTION, HOME_TITLE } from './seo/copy';
import { GATE_IMAGE_PATH, publicPageMetadata } from './seo/metadata';
import { HOME_IMAGE_PATH, HOME_OG_ALT } from './seo/share';
import { DEFAULT_SITE_URL } from './seo/site';

export const MAP_TITLE = HOME_TITLE;
export const MAP_DESCRIPTION = HOME_DESCRIPTION;
export const MAP_IMAGE_PATH = HOME_IMAGE_PATH;

/** Canonical origin for map share tags. The serving host does not change it. */
export function mapOrigin(_hostHeader?: string | null): string {
  return DEFAULT_SITE_URL;
}

export function mapSocialMetadata(input: { host?: string | null; path: '/' | '/suite' }): Metadata {
  const origin = mapOrigin(input.host);
  const home = input.path === '/';
  return publicPageMetadata({
    title: MAP_TITLE,
    description: MAP_DESCRIPTION,
    path: input.path,
    origin,
    imagePath: home ? HOME_IMAGE_PATH : GATE_IMAGE_PATH,
    imageAlt: home ? HOME_OG_ALT : undefined,
  });
}
