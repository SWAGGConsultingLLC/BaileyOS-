import { QUESTION_ID, QUESTION_IMAGE } from '../brew/question001';
import { questionKey } from '../brew/questions';
import {
  AGE_GATE_DESCRIPTION,
  AGE_GATE_TITLE,
  BREW_MISSION_DESCRIPTION,
  BREW_MISSION_TITLE,
  BREWING_DESCRIPTION,
  BREWING_TITLE,
  DATA_NEST_DESCRIPTION,
  DATA_NEST_TITLE,
  FISH_DESCRIPTION,
  FISH_TITLE,
  DRONE_DESCRIPTION,
  DRONE_TITLE,
  HOME_DESCRIPTION,
  HOME_TITLE,
  QUESTION_001_PAGE_DESCRIPTION,
  QUESTION_001_PAGE_TITLE,
  QUESTION_001_VERIFY_DESCRIPTION,
  QUESTION_001_VERIFY_TITLE,
  QUESTION_001_VOTE_DESCRIPTION,
  QUESTION_001_VOTE_TITLE,
  SUITE_DESCRIPTION,
  SUITE_TITLE,
} from './copy';
import { publicPageMetadata } from './metadata';
import type { Metadata } from 'next';

export const HOME_IMAGE_PATH = '/og/home';
export const AGE_GATE_IMAGE_PATH = '/age-gate/opengraph-image';
export const DRONE_IMAGE_PATH = '/drone/opengraph-image';
export const BREWING_IMAGE_PATH = '/brewing/opengraph-image';
export const BREW_MISSION_IMAGE_PATH = '/brew/mission/opengraph-image';
export const DATA_NEST_IMAGE_PATH = '/data-nest/opengraph-image';
export const FISH_IMAGE_PATH = '/fish/opengraph-image';
export const SUITE_IMAGE_PATH = '/og/suite';

export const HOME_OG_HEADLINE = 'Neighborhood map';
export const HOME_OG_LINE = 'Signal Finder, 360° Brewing, and Age Gate OS';
export const HOME_OG_ALT = 'BaileyOS neighborhood map in Grand Junction, CO';

export const AGE_GATE_OG_HEADLINE = 'Age Gate OS';
export const AGE_GATE_OG_LINE = 'Three-axis assurance with a self-attestation fallback';
export const AGE_GATE_OG_ALT = 'Age Gate OS share card for BaileyOS in Grand Junction, CO';

export const DRONE_OG_HEADLINE = 'Drone continuity';
export const DRONE_OG_LINE = 'Online, Degraded, and Dark states';
export const DRONE_OG_ALT = 'Drone continuity share card for BaileyOS in Grand Junction, CO';

export const BREWING_OG_TITLE = '360° Brewing';
export const BREWING_OG_LINE = 'Public questions, one verified vote per person';
export const BREWING_OG_ALT = '360° Brewing share card';

export const BREW_MISSION_OG_TITLE = 'Our Mission';
export const BREW_MISSION_OG_LINE = 'Show up and keep the record honest';
export const BREW_MISSION_OG_ALT = '360° Brewing mission share card';

export const DATA_NEST_OG_HEADLINE = 'Data Nest';
export const DATA_NEST_OG_LINE = 'Live weather, road and safety alerts';
export const DATA_NEST_OG_ALT = 'Data Nest share card for BaileyOS in Grand Junction, CO';

export const FISH_OG_HEADLINE = 'Signal Fish';
export const FISH_OG_LINE = 'Watch the orbiting fish, then tap the colors back';
export const FISH_OG_ALT = 'Signal Fish share card for BaileyOS in Grand Junction, CO';

export const SUITE_OG_HEADLINE = 'Sign-in return';
export const SUITE_OG_LINE = 'Finish LinkedIn sign-in and return to BaileyOS';
export const SUITE_OG_ALT = 'BaileyOS sign-in return share card in Grand Junction, CO';

export function questionOgPath(id: string): string {
  return `/brew/q/${id}/opengraph-image`;
}

function questionShareKind(path?: string): 'question' | 'vote' | 'verify' {
  if (path?.endsWith('/vote')) return 'vote';
  if (path?.endsWith('/verify')) return 'verify';
  return 'question';
}

export function questionShareTitle(id: string, path?: string): string {
  const kind = questionShareKind(path);
  if (id === QUESTION_ID) {
    if (kind === 'vote') return QUESTION_001_VOTE_TITLE;
    if (kind === 'verify') return QUESTION_001_VERIFY_TITLE;
    return QUESTION_001_PAGE_TITLE;
  }
  if (kind === 'vote') return `Vote on 360° Brewing Question ${id} with LinkedIn | BaileyOS`;
  if (kind === 'verify') return `Verify 360° Brewing Question ${id} Vote Log | BaileyOS`;
  return `360° Brewing Question ${id} Results and Prompt | BaileyOS`;
}

export function questionShareDescription(id: string, prompt?: string | null, path?: string): string {
  const kind = questionShareKind(path);
  if (id === QUESTION_ID) {
    if (kind === 'vote') return QUESTION_001_VOTE_DESCRIPTION;
    if (kind === 'verify') return QUESTION_001_VERIFY_DESCRIPTION;
    return QUESTION_001_PAGE_DESCRIPTION;
  }
  const clean = (prompt ?? '').replace(/\s+/g, ' ').trim();
  const fallback = kind === 'vote'
    ? `Cast one verified vote on 360° Brewing Question ${id}. One verified vote per person. Results are counted in the open on BaileyOS.`
    : kind === 'verify'
      ? `Check the 360° Brewing Question ${id} vote log. One verified vote per person. Results are counted in the open on BaileyOS.`
      : `Read 360° Brewing Question ${id} on BaileyOS in Grand Junction, CO. One verified vote per person. Results counted in the open.`;
  if (!clean) return fallback;
  const withPrompt = kind === 'vote'
    ? `Cast one verified vote on 360° Brewing Question ${id}. ${clean} Results counted in the open on BaileyOS.`
    : kind === 'verify'
      ? `Check the 360° Brewing Question ${id} vote log. ${clean} One verified vote per person. Results counted in the open.`
      : `Read 360° Brewing Question ${id} on BaileyOS. ${clean} One verified vote per person. Results counted in the open.`;
  return withPrompt.length <= 160 ? withPrompt : fallback;
}

export function questionOgAlt(id: string): string {
  return `360° Brewing Question #${id} share card`;
}

export function questionOgLine(prompt?: string | null): string {
  const clean = (prompt ?? '').replace(/\s+/g, ' ').trim();
  return clean || 'One verified vote per person. Results counted in the open.';
}

export function homeShareMetadata(origin?: string): Metadata {
  return publicPageMetadata({
    title: HOME_TITLE,
    description: HOME_DESCRIPTION,
    path: '/',
    origin,
    imagePath: HOME_IMAGE_PATH,
    imageAlt: HOME_OG_ALT,
  });
}

export function ageGateShareMetadata(): Metadata {
  return publicPageMetadata({
    title: AGE_GATE_TITLE,
    description: AGE_GATE_DESCRIPTION,
    path: '/age-gate',
    imagePath: AGE_GATE_IMAGE_PATH,
    imageAlt: AGE_GATE_OG_ALT,
  });
}

export function droneShareMetadata(): Metadata {
  return publicPageMetadata({
    title: DRONE_TITLE,
    description: DRONE_DESCRIPTION,
    path: '/drone',
    imagePath: DRONE_IMAGE_PATH,
    imageAlt: DRONE_OG_ALT,
  });
}

export function brewingShareMetadata(): Metadata {
  return publicPageMetadata({
    title: BREWING_TITLE,
    description: BREWING_DESCRIPTION,
    path: '/brewing',
    imagePath: BREWING_IMAGE_PATH,
    imageAlt: BREWING_OG_ALT,
  });
}

export function dataNestShareMetadata(): Metadata {
  return publicPageMetadata({
    title: DATA_NEST_TITLE,
    description: DATA_NEST_DESCRIPTION,
    path: '/data-nest',
    imagePath: DATA_NEST_IMAGE_PATH,
    imageAlt: DATA_NEST_OG_ALT,
  });
}

export function fishShareMetadata(): Metadata {
  return publicPageMetadata({
    title: FISH_TITLE,
    description: FISH_DESCRIPTION,
    path: '/fish',
    imagePath: FISH_IMAGE_PATH,
    imageAlt: FISH_OG_ALT,
  });
}

export function suiteShareMetadata(origin?: string): Metadata {
  return publicPageMetadata({
    title: SUITE_TITLE,
    description: SUITE_DESCRIPTION,
    path: '/suite',
    origin,
    imagePath: SUITE_IMAGE_PATH,
    imageAlt: SUITE_OG_ALT,
  });
}

export function brewMissionShareMetadata(): Metadata {
  return publicPageMetadata({
    title: BREW_MISSION_TITLE,
    description: BREW_MISSION_DESCRIPTION,
    path: '/brew/mission',
    imagePath: BREW_MISSION_IMAGE_PATH,
    imageAlt: BREW_MISSION_OG_ALT,
  });
}

export function questionShareMetadata(input: {
  id: string;
  path: string;
  prompt?: string | null;
}): Metadata {
  if (input.id === QUESTION_ID) {
    return publicPageMetadata({
      title: questionShareTitle(input.id, input.path),
      description: questionShareDescription(input.id, input.prompt, input.path),
      path: input.path,
      imageUrl: QUESTION_IMAGE,
      imageAlt: '360° Brewing Question #001',
      imageHeight: 627,
    });
  }
  if (!questionKey(input.id)) {
    return { title: '360° Brewing', robots: { index: false, follow: false } };
  }
  return publicPageMetadata({
    title: questionShareTitle(input.id, input.path),
    description: questionShareDescription(input.id, input.prompt, input.path),
    path: input.path,
    imagePath: questionOgPath(input.id),
    imageAlt: questionOgAlt(input.id),
  });
}
