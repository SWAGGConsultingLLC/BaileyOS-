import type { Metadata } from 'next';
import { originForHost } from './hosts';

export const MAP_TITLE = 'BaileyOS by SWAGG Consulting';
export const MAP_DESCRIPTION = 'BaileyOS is the neighborhood map from SWAGG Consulting. Share a rough area, see a place after three phones check in, and add your voice to Question #001 in 360° Brewing.';
export const MAP_IMAGE_PATH = '/brew/question-001.png?v=2';

export function mapOrigin(hostHeader: string | null | undefined): string {
  return originForHost(hostHeader);
}

export function mapSocialMetadata(input: { host?: string | null; path: '/' | '/suite' }): Metadata {
  const origin = mapOrigin(input.host);
  const pageUrl = input.path === '/' ? `${origin}/` : `${origin}/suite`;
  const image = `${origin}${MAP_IMAGE_PATH}`;
  return {
    title: MAP_TITLE,
    description: MAP_DESCRIPTION,
    openGraph: {
      title: MAP_TITLE,
      description: MAP_DESCRIPTION,
      type: 'website',
      url: pageUrl,
      siteName: 'BaileyOS',
      images: [{ url: image, width: 1200, height: 627, alt: '360° Brewing' }],
    },
    twitter: {
      card: 'summary_large_image',
      title: MAP_TITLE,
      description: MAP_DESCRIPTION,
      images: [image],
    },
  };
}
