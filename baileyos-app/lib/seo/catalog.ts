/** One main category per public page, plus a few tags, for metadata and listings. */

import {
  AGE_GATE_DESCRIPTION,
  AGE_GATE_TITLE,
  BREW_MISSION_DESCRIPTION,
  BREW_MISSION_TITLE,
  BREWING_DESCRIPTION,
  BREWING_TITLE,
  DATA_NEST_DESCRIPTION,
  DATA_NEST_TITLE,
  DRONE_DESCRIPTION,
  DRONE_TITLE,
  FISH_DESCRIPTION,
  FISH_TITLE,
  HOME_DESCRIPTION,
  HOME_TITLE,
  SIGNAL_ARK_DESCRIPTION,
  SIGNAL_ARK_TITLE,
} from './copy';
import { GATE_DESCRIPTION, GATE_TITLE } from './copy';
import { QUESTION_DESCRIPTION, QUESTION_IMAGE, QUESTION_TITLE } from '../brew/question001';
import { MOON_PAGE_DESCRIPTION, MOON_PAGE_TITLE } from '../moon/copy';

export const PAGE_CATEGORIES = [
  'Games',
  'Scripture',
  'Search',
  '360° Brewing',
  'Age Gate',
  'Local and Tools',
  'About',
] as const;

export type PageCategory = (typeof PAGE_CATEGORIES)[number];

export type CatalogEntry = {
  path: string;
  title: string;
  description: string;
  category: PageCategory;
  tags: readonly string[];
  imagePath: string;
};

export const PAGE_CATALOG: readonly CatalogEntry[] = [
  {
    path: '/',
    title: HOME_TITLE,
    description: HOME_DESCRIPTION,
    category: 'Local and Tools',
    tags: ['neighborhood map', 'Grand Junction', 'Signal Fish'],
    imagePath: '/og/home',
  },
  {
    path: '/gate',
    title: GATE_TITLE,
    description: GATE_DESCRIPTION,
    category: 'About',
    tags: ['moon cycle', 'BaileyOS'],
    imagePath: '/gate/opengraph-image',
  },
  {
    path: '/moon',
    title: MOON_PAGE_TITLE,
    description: MOON_PAGE_DESCRIPTION,
    category: 'About',
    tags: ['moon cycle', 'calendar'],
    imagePath: '/moon/og?day=1',
  },
  {
    path: '/age-gate',
    title: AGE_GATE_TITLE,
    description: AGE_GATE_DESCRIPTION,
    category: 'Age Gate',
    tags: ['Age Gate OS', 'assurance'],
    imagePath: '/age-gate/opengraph-image',
  },
  {
    path: '/drone',
    title: DRONE_TITLE,
    description: DRONE_DESCRIPTION,
    category: 'Local and Tools',
    tags: ['drone', 'continuity'],
    imagePath: '/drone/opengraph-image',
  },
  {
    path: '/brewing',
    title: BREWING_TITLE,
    description: BREWING_DESCRIPTION,
    category: '360° Brewing',
    tags: ['360° Brewing', 'verified vote'],
    imagePath: '/brewing/opengraph-image',
  },
  {
    path: '/brew/mission',
    title: BREW_MISSION_TITLE,
    description: BREW_MISSION_DESCRIPTION,
    category: '360° Brewing',
    tags: ['360° Brewing', 'mission'],
    imagePath: '/brew/mission/opengraph-image',
  },
  {
    path: '/brew/q/001',
    title: QUESTION_TITLE,
    description: QUESTION_DESCRIPTION,
    category: '360° Brewing',
    tags: ['360° Brewing', 'Question #001'],
    imagePath: QUESTION_IMAGE,
  },
  {
    path: '/signal-ark',
    title: SIGNAL_ARK_TITLE,
    description: SIGNAL_ARK_DESCRIPTION,
    category: 'Search',
    tags: ['Bible', '81 Canon', 'Signal Ark'],
    imagePath: '/signal-ark/og',
  },
  {
    path: '/data-nest',
    title: DATA_NEST_TITLE,
    description: DATA_NEST_DESCRIPTION,
    category: 'Local and Tools',
    tags: ['weather', 'road alerts', 'Grand Junction'],
    imagePath: '/data-nest/opengraph-image',
  },
  {
    path: '/fish',
    title: FISH_TITLE,
    description: FISH_DESCRIPTION,
    category: 'Games',
    tags: ['memory game', 'Signal Fish'],
    imagePath: '/fish/og.png',
  },
] as const;

export function catalogForPath(path: string): CatalogEntry | null {
  const clean = path.split('?')[0] || '/';
  const exact = PAGE_CATALOG.find(entry => entry.path === clean);
  if (exact) return exact;
  if (/^\/moon\/day\/([1-9]|1[0-9]|2[0-8])$/.test(clean)) {
    return {
      path: clean,
      title: MOON_PAGE_TITLE,
      description: MOON_PAGE_DESCRIPTION,
      category: 'About',
      tags: ['moon cycle', 'calendar'],
      imagePath: '/moon/og',
    };
  }
  if (/^\/brew\/q\/\d{3}(?:\/(?:vote|verify))?$/.test(clean)) {
    return {
      path: clean,
      title: BREWING_TITLE,
      description: BREWING_DESCRIPTION,
      category: '360° Brewing',
      tags: ['360° Brewing', 'verified vote'],
      imagePath: `/brew/q/${clean.split('/')[3]}/opengraph-image`,
    };
  }
  return null;
}

export function catalogByCategory(category: PageCategory): CatalogEntry[] {
  return PAGE_CATALOG.filter(entry => entry.category === category);
}
