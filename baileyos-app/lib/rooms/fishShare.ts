/** Public Signal Fish share helpers. No identity in the default text or URL. */

import { absoluteUrl, siteUrl } from '../seo/site';
import { FISH_PUBLIC_PATH } from './fishGame';

export const FISH_SHARE_TITLE = 'Signal Fish · BaileyOS';
export const FISH_SHARE_PREVIEW_LABEL = 'Preview of what will be shared';
export const FISH_SHARE_DESTINATIONS = ['linkedin', 'x', 'facebook', 'reddit', 'email', 'copy', 'native'] as const;
export type FishShareDestination = (typeof FISH_SHARE_DESTINATIONS)[number];

export function fishShareUrl(origin = siteUrl()): string {
  return absoluteUrl(FISH_PUBLIC_PATH, origin);
}

export function defaultFishShareText(round: number, url = fishShareUrl()): string {
  const safeRound = Number.isInteger(round) && round > 0 ? round : 0;
  if (safeRound < 1) {
    return `Play the Signal Fish game on BaileyOS. Free, no login.\n${url}`;
  }
  return `I reached round ${safeRound} in the Signal Fish game on BaileyOS. Free, no login.\n${url}`;
}

export function buildFishShareMessage(input: {
  round: number;
  url?: string;
  edited?: string | null;
}): string {
  if (typeof input.edited === 'string') return input.edited;
  return defaultFishShareText(input.round, input.url ?? fishShareUrl());
}

export function fishShareTargets(url: string, title: string, message: string): Record<Exclude<FishShareDestination, 'copy' | 'native'>, string> {
  const encodedUrl = encodeURIComponent(url);
  const encodedTitle = encodeURIComponent(title);
  const encodedMessage = encodeURIComponent(message);
  return {
    linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`,
    x: `https://twitter.com/intent/tweet?url=${encodedUrl}&text=${encodedMessage}`,
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`,
    reddit: `https://www.reddit.com/submit?url=${encodedUrl}&title=${encodedTitle}`,
    email: `mailto:?subject=${encodedTitle}&body=${encodedMessage}`,
  };
}

export function shouldUseNativeFishShare(input: { phone: boolean; canShare: boolean }): boolean {
  return input.phone && input.canShare;
}
