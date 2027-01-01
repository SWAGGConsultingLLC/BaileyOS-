import type { Metadata } from 'next';
import { catalogForPath } from './catalog';
import { GATE_DESCRIPTION, GATE_TITLE, HOME_DESCRIPTION, HOME_TITLE } from './copy';
import { MOON_CYCLE_OG_ALT } from './moonCycle';
import { absoluteUrl, googleSiteVerification, siteUrl } from './site';

export const GATE_IMAGE_PATH = '/gate/opengraph-image';
export const DEFAULT_SHARE_IMAGE_PATH = GATE_IMAGE_PATH;
export const OG_IMAGE_VERSION = '20270101';

export { GATE_DESCRIPTION, GATE_TITLE };
export const GATE_OG_TITLE = GATE_TITLE;

export function versionedImageUrl(url: string): string {
  if (!url || /[?&]v=/.test(url)) return url;
  return url.includes('?') ? `${url}&v=${OG_IMAGE_VERSION}` : `${url}?v=${OG_IMAGE_VERSION}`;
}

export function rootMetadata(env: NodeJS.ProcessEnv = process.env): Metadata {
  const origin = siteUrl(env);
  const google = googleSiteVerification(env);
  return {
    metadataBase: new URL(origin),
    title: HOME_TITLE,
    description: HOME_DESCRIPTION,
    applicationName: 'BaileyOS',
    verification: google ? { google } : undefined,
  };
}

function catalogFields(path: string): Pick<Metadata, 'category' | 'keywords'> {
  const entry = catalogForPath(path);
  if (!entry) return {};
  return {
    category: entry.category,
    keywords: [...entry.tags],
  };
}

/** Share tags and search indexing for the public signed-out gate. */
export function gatePageMetadata(origin = siteUrl()): Metadata {
  const pageUrl = absoluteUrl('/gate', origin);
  const image = versionedImageUrl(`${origin}${GATE_IMAGE_PATH}`);
  return {
    metadataBase: new URL(origin),
    title: GATE_TITLE,
    description: GATE_DESCRIPTION,
    robots: { index: true, follow: true },
    alternates: { canonical: pageUrl },
    ...catalogFields('/gate'),
    openGraph: {
      title: GATE_TITLE,
      description: GATE_DESCRIPTION,
      type: 'website',
      url: pageUrl,
      siteName: 'BaileyOS',
      locale: 'en_US',
      images: [{ url: image, width: 1200, height: 630, alt: MOON_CYCLE_OG_ALT }],
    },
    twitter: {
      card: 'summary_large_image',
      title: GATE_TITLE,
      description: GATE_DESCRIPTION,
      images: [image],
    },
  };
}

export function publicPageMetadata(input: {
  title: string;
  description: string;
  path: string;
  origin?: string;
  imagePath?: string;
  imageUrl?: string;
  imageAlt?: string;
  imageHeight?: number;
  robots?: Metadata['robots'];
}): Metadata {
  const origin = input.origin ?? siteUrl();
  const pageUrl = absoluteUrl(input.path, origin);
  const rawImage = input.imageUrl ?? `${origin}${input.imagePath ?? DEFAULT_SHARE_IMAGE_PATH}`;
  const image = versionedImageUrl(rawImage);
  const moonShare = image.includes('/gate/opengraph-image');
  const question001Share = image.includes('/brew/question-001.png');
  const height = input.imageHeight ?? (question001Share ? 627 : 630);
  const alt = input.imageAlt ?? (moonShare ? MOON_CYCLE_OG_ALT : 'BaileyOS');
  return {
    title: input.title,
    description: input.description,
    alternates: { canonical: pageUrl },
    robots: input.robots,
    ...catalogFields(input.path),
    openGraph: {
      title: input.title,
      description: input.description,
      type: 'website',
      url: pageUrl,
      siteName: 'BaileyOS',
      locale: 'en_US',
      images: [{
        url: image,
        width: 1200,
        height,
        alt,
      }],
    },
    twitter: {
      card: 'summary_large_image',
      title: input.title,
      description: input.description,
      images: [image],
    },
  };
}
