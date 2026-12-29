import type { Metadata } from 'next';
import { HOME_DESCRIPTION, HOME_TITLE } from './copy';
import { absoluteUrl, googleSiteVerification, siteUrl } from './site';

export const MAP_IMAGE_PATH = '/brew/question-001.png?v=2';

export const GATE_TITLE = 'BaileyOS, welcome';
export const GATE_OG_TITLE = 'BaileyOS: AI prepares, the Steward decides';
export const GATE_DESCRIPTION =
  'Sign in with LinkedIn to enter the BaileyOS suite. The 81 Canon stays free to read.';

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
  const image = `${origin}${MAP_IMAGE_PATH}`;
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
      images: [{ url: image, width: 1200, height: 627, alt: 'BaileyOS' }],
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
}): Metadata {
  const origin = input.origin ?? siteUrl();
  const pageUrl = absoluteUrl(input.path, origin);
  const image = input.imageUrl ?? `${origin}${input.imagePath ?? MAP_IMAGE_PATH}`;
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
      images: [{ url: image, width: 1200, height: 627, alt: 'BaileyOS' }],
    },
    twitter: {
      card: 'summary_large_image',
      title: input.title,
      description: input.description,
      images: [image],
    },
  };
}
