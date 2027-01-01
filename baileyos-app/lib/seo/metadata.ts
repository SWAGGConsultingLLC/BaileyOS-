import type { Metadata } from 'next';
import { HOME_DESCRIPTION, HOME_TITLE } from './copy';
import { MOON_CYCLE_OG_ALT } from './moonCycle';
import { absoluteUrl, googleSiteVerification, siteUrl } from './site';

export const GATE_IMAGE_PATH = '/gate/opengraph-image';
export const DEFAULT_SHARE_IMAGE_PATH = GATE_IMAGE_PATH;

export const GATE_TITLE = 'BaileyOS Gate: Free Moon Cycle, January 1 to 28, 2027';
export const GATE_OG_TITLE = GATE_TITLE;
export const GATE_DESCRIPTION =
  'BaileyOS free moon cycle: free for everyone January 1 to 28, 2027. Sign in with LinkedIn to save your seat. The 81 Canon Bible stays free to read with no login.';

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

/** Share tags and search indexing for the public signed-out gate. */
export function gatePageMetadata(origin = siteUrl()): Metadata {
  const pageUrl = absoluteUrl('/gate', origin);
  const image = `${origin}${GATE_IMAGE_PATH}`;
  return {
    metadataBase: new URL(origin),
    title: GATE_TITLE,
    description: GATE_DESCRIPTION,
    robots: { index: true, follow: true },
    alternates: { canonical: pageUrl },
    openGraph: {
      title: GATE_OG_TITLE,
      description: GATE_DESCRIPTION,
      type: 'website',
      url: pageUrl,
      siteName: 'BaileyOS',
      locale: 'en_US',
      images: [{ url: image, width: 1200, height: 630, alt: MOON_CYCLE_OG_ALT }],
    },
    twitter: {
      card: 'summary_large_image',
      title: GATE_OG_TITLE,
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
}): Metadata {
  const origin = input.origin ?? siteUrl();
  const pageUrl = absoluteUrl(input.path, origin);
  const image = input.imageUrl ?? `${origin}${input.imagePath ?? DEFAULT_SHARE_IMAGE_PATH}`;
  const moonShare = image.includes('/gate/opengraph-image');
  const question001Share = image.includes('/brew/question-001.png');
  const height = input.imageHeight ?? (question001Share ? 627 : 630);
  const alt = input.imageAlt ?? (moonShare ? MOON_CYCLE_OG_ALT : 'BaileyOS');
  return {
    title: input.title,
    description: input.description,
    alternates: { canonical: pageUrl },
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
