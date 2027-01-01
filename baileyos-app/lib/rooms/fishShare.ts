/** Public Signal Fish share helpers. No identity in the default text or URL. */

import { FISH_BADGES } from './fishGame';
import { BAILEYOS_HOME_SHARE_LINE, BAILEYOS_HOME_URL } from '../seo/copy';
import { absoluteUrl, siteUrl } from '../seo/site';
import { FISH_PUBLIC_PATH } from './fishGame';

export const FISH_SHARE_TITLE = 'Signal Fish · BaileyOS';
export const FISH_SHARE_PREVIEW_LABEL = 'Preview of what will be shared';
export const FISH_SHARE_COPY_NOTE = 'Text copied, paste it into your post';
export const FISH_SHARE_DESTINATIONS = ['linkedin', 'x', 'facebook', 'reddit', 'email', 'copy', 'native'] as const;
export type FishShareDestination = (typeof FISH_SHARE_DESTINATIONS)[number];

export type FishShareResult = {
  bestRound: number;
  score: number;
  badges?: readonly string[];
};

export function fishShareUrl(origin = siteUrl()): string {
  return absoluteUrl(FISH_PUBLIC_PATH, origin);
}

export function latestFishBadgeTitle(badges: readonly string[] | undefined, bestRound: number): string | null {
  const earned = FISH_BADGES.filter(badge => bestRound >= badge.round || (badges ?? []).includes(badge.id));
  return earned.length ? earned[earned.length - 1].title : null;
}

export function defaultFishShareText(result: FishShareResult | number, url = fishShareUrl()): string {
  const bestRound = typeof result === 'number' ? result : result.bestRound;
  const score = typeof result === 'number' ? 0 : result.score;
  const badges = typeof result === 'number' ? [] : result.badges;
  const safeRound = Number.isInteger(bestRound) && bestRound > 0 ? bestRound : 0;
  const safeScore = Number.isInteger(score) && score > 0 ? score : 0;
  const badge = latestFishBadgeTitle(badges, safeRound);
  const lines: string[] = [];
  if (safeRound < 1) {
    lines.push('Play the Signal Fish game on BaileyOS. Free, no login.');
  } else {
    lines.push(`I reached round ${safeRound} in the Signal Fish game on BaileyOS.`);
    lines.push(`Score ${safeScore}.`);
    if (badge) lines.push(`Badge: ${badge}.`);
    lines.push('Free, no login.');
  }
  lines.push('', url, '', BAILEYOS_HOME_SHARE_LINE, BAILEYOS_HOME_URL);
  return lines.join('\n');
}

export function buildFishShareMessage(input: {
  bestRound: number;
  score?: number;
  badges?: readonly string[];
  url?: string;
  edited?: string | null;
}): string {
  if (typeof input.edited === 'string') return input.edited;
  return defaultFishShareText({
    bestRound: input.bestRound,
    score: input.score ?? 0,
    badges: input.badges,
  }, input.url ?? fishShareUrl());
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
