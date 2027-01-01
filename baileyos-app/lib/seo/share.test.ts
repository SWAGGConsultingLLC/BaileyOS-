import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { QUESTION_IMAGE } from '../brew/question001.ts';
import { AGE_GATE_DESCRIPTION, BREW_MISSION_DESCRIPTION, BREWING_DESCRIPTION, DATA_NEST_DESCRIPTION, DRONE_DESCRIPTION, FISH_DESCRIPTION, HOME_DESCRIPTION, QUESTION_001_PAGE_DESCRIPTION, QUESTION_001_VERIFY_DESCRIPTION, QUESTION_001_VOTE_DESCRIPTION, SUITE_DESCRIPTION } from './copy.ts';
import { gatePageMetadata } from './metadata.ts';
import { DEFAULT_SITE_URL } from './site.ts';
import {
  AGE_GATE_IMAGE_PATH,
  AGE_GATE_OG_ALT,
  AGE_GATE_OG_HEADLINE,
  AGE_GATE_OG_LINE,
  BREWING_IMAGE_PATH,
  BREWING_OG_LINE,
  BREWING_OG_TITLE,
  BREW_MISSION_IMAGE_PATH,
  BREW_MISSION_OG_LINE,
  BREW_MISSION_OG_TITLE,
  DATA_NEST_IMAGE_PATH,
  FISH_IMAGE_PATH,
  DRONE_IMAGE_PATH,
  DRONE_OG_HEADLINE,
  DRONE_OG_LINE,
  HOME_IMAGE_PATH,
  HOME_OG_HEADLINE,
  HOME_OG_LINE,
  SUITE_IMAGE_PATH,
  ageGateShareMetadata,
  brewMissionShareMetadata,
  brewingShareMetadata,
  dataNestShareMetadata,
  fishShareMetadata,
  droneShareMetadata,
  homeShareMetadata,
  suiteShareMetadata,
  questionOgPath,
  questionShareDescription,
  questionShareMetadata,
  questionShareTitle,
} from './share.ts';

const FORBIDDEN = /\bSAFE\b|proof|tamper-proof/i;
const EM_DASH = /[\u2014\u2013]/;
const QUESTION_002_PROMPT = 'When an AI agent acts on a real business or hiring decision, what must be required before it runs?';

function imageUrl(meta: ReturnType<typeof ageGateShareMetadata>): string {
  const image = meta.openGraph && 'images' in meta.openGraph && Array.isArray(meta.openGraph.images)
    ? meta.openGraph.images[0]
    : null;
  return image && typeof image === 'object' && 'url' in image ? String(image.url) : '';
}

function imageHeight(meta: ReturnType<typeof ageGateShareMetadata>): number {
  const image = meta.openGraph && 'images' in meta.openGraph && Array.isArray(meta.openGraph.images)
    ? meta.openGraph.images[0]
    : null;
  return image && typeof image === 'object' && 'height' in image ? Number(image.height) : 0;
}

test('each public share helper names its own image and keeps the Vercel canonical host', () => {
  const pages = [
    [homeShareMetadata(DEFAULT_SITE_URL), '/', HOME_IMAGE_PATH, HOME_DESCRIPTION],
    [ageGateShareMetadata(), '/age-gate', AGE_GATE_IMAGE_PATH, AGE_GATE_DESCRIPTION],
    [droneShareMetadata(), '/drone', DRONE_IMAGE_PATH, DRONE_DESCRIPTION],
    [brewingShareMetadata(), '/brewing', BREWING_IMAGE_PATH, BREWING_DESCRIPTION],
    [brewMissionShareMetadata(), '/brew/mission', BREW_MISSION_IMAGE_PATH, BREW_MISSION_DESCRIPTION],
    [dataNestShareMetadata(), '/data-nest', DATA_NEST_IMAGE_PATH, DATA_NEST_DESCRIPTION],
    [fishShareMetadata(), '/fish', FISH_IMAGE_PATH, FISH_DESCRIPTION],
    [suiteShareMetadata(DEFAULT_SITE_URL), '/suite', SUITE_IMAGE_PATH, SUITE_DESCRIPTION],
  ] as const;
  for (const [meta, path, imagePath, description] of pages) {
    const pageUrl = path === '/' ? `${DEFAULT_SITE_URL}/` : `${DEFAULT_SITE_URL}${path}`;
    assert.equal(meta.description, description);
    assert.equal(meta.alternates?.canonical, pageUrl);
    assert.equal(meta.openGraph && 'url' in meta.openGraph ? meta.openGraph.url : '', pageUrl);
    assert.equal(imageUrl(meta), `${DEFAULT_SITE_URL}${imagePath}`);
    assert.equal(imageHeight(meta), 630);
    assert.equal(meta.twitter?.card, 'summary_large_image');
    assert.equal(imageUrl(meta).includes('question-001'), false);
    assert.equal(imageUrl(meta).includes('/gate/opengraph-image'), false);
  }
});

test('later brewing questions get a matching description and image, including vote and verify', () => {
  const description = questionShareDescription('002', QUESTION_002_PROMPT);
  assert.match(description, /Question 002/);
  assert.match(description, /One verified vote per person/);
  assert.equal(description.includes('what must One verified'), false);
  assert.equal(/business or\./.test(description), false);
  assert.ok(description.length >= 120 && description.length <= 160);
  assert.equal(description.includes('Question #001'), false);
  assert.equal(FORBIDDEN.test(description), false);
  assert.equal(EM_DASH.test(description), false);

  for (const path of ['/brew/q/002', '/brew/q/002/vote', '/brew/q/002/verify', '/brew/q/017']) {
    const id = path.split('/')[3] ?? '';
    const meta = questionShareMetadata({ id, path, prompt: id === '002' ? QUESTION_002_PROMPT : null });
    assert.equal(meta.title, questionShareTitle(id, path));
    assert.equal(meta.alternates?.canonical, `${DEFAULT_SITE_URL}${path}`);
    assert.equal(imageUrl(meta), `${DEFAULT_SITE_URL}${questionOgPath(id)}`);
    assert.equal(imageHeight(meta), 630);
    assert.equal(String(meta.description).includes('free moon cycle'), false);
    assert.equal(imageUrl(meta).includes('/gate/opengraph-image'), false);
  }
});

test('question 001 vote and verify reuse the existing question preview', () => {
  const vote = questionShareMetadata({ id: '001', path: '/brew/q/001/vote' });
  const verify = questionShareMetadata({ id: '001', path: '/brew/q/001/verify' });
  const page = questionShareMetadata({ id: '001', path: '/brew/q/001' });
  assert.equal(page.description, QUESTION_001_PAGE_DESCRIPTION);
  assert.equal(vote.description, QUESTION_001_VOTE_DESCRIPTION);
  assert.equal(verify.description, QUESTION_001_VERIFY_DESCRIPTION);
  assert.notEqual(vote.title, page.title);
  assert.notEqual(verify.title, page.title);
  for (const [path, meta] of [['/brew/q/001', page], ['/brew/q/001/vote', vote], ['/brew/q/001/verify', verify]] as const) {
    assert.equal(meta.alternates?.canonical, `${DEFAULT_SITE_URL}${path}`);
    assert.equal(imageUrl(meta), QUESTION_IMAGE);
    assert.equal(imageHeight(meta), 627);
  }
});

test('share copy and image source stay free of forbidden words and em dashes', () => {
  const blob = [
    HOME_OG_HEADLINE,
    HOME_OG_LINE,
    AGE_GATE_OG_HEADLINE,
    AGE_GATE_OG_LINE,
    AGE_GATE_OG_ALT,
    DRONE_OG_HEADLINE,
    DRONE_OG_LINE,
    BREWING_OG_TITLE,
    BREWING_OG_LINE,
    BREW_MISSION_OG_TITLE,
    BREW_MISSION_OG_LINE,
    questionShareDescription('002', QUESTION_002_PROMPT),
    readFileSync(new URL('./ogCards.tsx', import.meta.url), 'utf8'),
    readFileSync(new URL('./share.ts', import.meta.url), 'utf8'),
    readFileSync(new URL('../../app/og/home/route.tsx', import.meta.url), 'utf8'),
    readFileSync(new URL('../../app/age-gate/opengraph-image.tsx', import.meta.url), 'utf8'),
    readFileSync(new URL('../../app/drone/opengraph-image.tsx', import.meta.url), 'utf8'),
    readFileSync(new URL('../../app/brewing/opengraph-image.tsx', import.meta.url), 'utf8'),
    readFileSync(new URL('../../app/brew/mission/opengraph-image.tsx', import.meta.url), 'utf8'),
    readFileSync(new URL('../../app/fish/opengraph-image.tsx', import.meta.url), 'utf8'),
    readFileSync(new URL('../../app/fish/page.tsx', import.meta.url), 'utf8'),
    readFileSync(new URL('../../app/brew/q/[id]/opengraph-image.tsx', import.meta.url), 'utf8'),
    readFileSync(new URL('../../app/brew/q/[id]/twitter-image.tsx', import.meta.url), 'utf8'),
    readFileSync(new URL('../../app/brew/q/[id]/page.tsx', import.meta.url), 'utf8'),
    readFileSync(new URL('../../app/brew/q/[id]/vote/page.tsx', import.meta.url), 'utf8'),
    readFileSync(new URL('../../app/brew/q/[id]/verify/page.tsx', import.meta.url), 'utf8'),
    readFileSync(new URL('../../app/brew/q/001/vote/layout.tsx', import.meta.url), 'utf8'),
    readFileSync(new URL('../../app/brew/q/001/verify/page.tsx', import.meta.url), 'utf8'),
  ].join('\n');
  assert.equal(FORBIDDEN.test(blob), false);
  assert.equal(EM_DASH.test(blob), false);
  assert.equal(blob.includes('Grand Junction, CO') || blob.includes('PUBLIC_PLACE'), true);
});

test('question share cards read only public questions and skip drafts', () => {
  const catalog = readFileSync(new URL('../brew/catalog.ts', import.meta.url), 'utf8');
  const og = readFileSync(new URL('../../app/brew/q/[id]/opengraph-image.tsx', import.meta.url), 'utf8');
  const twitter = readFileSync(new URL('../../app/brew/q/[id]/twitter-image.tsx', import.meta.url), 'utf8');
  const page = readFileSync(new URL('../../app/brew/q/[id]/page.tsx', import.meta.url), 'utf8');
  const logo = readFileSync(new URL('./brewLogoSrc.ts', import.meta.url), 'utf8');
  assert.match(catalog, /if \(!stored \|\| stored\.status === 'draft'\) return null;/);
  assert.match(og, /readPublicQuestion/);
  assert.match(twitter, /readPublicQuestion/);
  assert.match(page, /readPublicQuestion/);
  assert.doesNotMatch(og, /status === 'draft'|consensus_questions/);
  assert.doesNotMatch(twitter, /status === 'draft'|consensus_questions/);
  assert.doesNotMatch(logo, /readFileSync|process\.cwd/);
  assert.equal(questionShareDescription('003', null).includes('draft'), false);
});

function ogFields(meta: { openGraph?: unknown; twitter?: unknown; alternates?: { canonical?: unknown } | null }) {
  const og = meta.openGraph && typeof meta.openGraph === 'object' ? meta.openGraph as {
    title?: unknown;
    description?: unknown;
    images?: unknown;
  } : null;
  const images = og && Array.isArray(og.images) ? og.images : [];
  const image = images[0];
  const imageUrl = image && typeof image === 'object' && 'url' in image ? String(image.url) : '';
  const twitter = meta.twitter && typeof meta.twitter === 'object' ? meta.twitter as {
    card?: unknown;
    title?: unknown;
    description?: unknown;
  } : null;
  return {
    title: og?.title ? String(og.title) : '',
    description: og?.description ? String(og.description) : '',
    image: imageUrl,
    twitter: twitter?.card ? String(twitter.card) : '',
    twitterTitle: twitter?.title ? String(twitter.title) : '',
    twitterDescription: twitter?.description ? String(twitter.description) : '',
    canonical: meta.alternates?.canonical ? String(meta.alternates.canonical) : '',
  };
}

test('every public route metadata helper includes og title, description, and image', () => {
  const routes = [
    ['/', homeShareMetadata(DEFAULT_SITE_URL)],
    ['/gate', gatePageMetadata(DEFAULT_SITE_URL)],
    ['/age-gate', ageGateShareMetadata()],
    ['/drone', droneShareMetadata()],
    ['/brewing', brewingShareMetadata()],
    ['/brew/mission', brewMissionShareMetadata()],
    ['/brew/q/001', questionShareMetadata({ id: '001', path: '/brew/q/001' })],
    ['/brew/q/001/vote', questionShareMetadata({ id: '001', path: '/brew/q/001/vote' })],
    ['/brew/q/001/verify', questionShareMetadata({ id: '001', path: '/brew/q/001/verify' })],
    ['/brew/q/002', questionShareMetadata({ id: '002', path: '/brew/q/002', prompt: QUESTION_002_PROMPT })],
    ['/brew/q/002/vote', questionShareMetadata({ id: '002', path: '/brew/q/002/vote', prompt: QUESTION_002_PROMPT })],
    ['/brew/q/002/verify', questionShareMetadata({ id: '002', path: '/brew/q/002/verify', prompt: QUESTION_002_PROMPT })],
    ['/data-nest', dataNestShareMetadata()],
    ['/fish', fishShareMetadata()],
    ['/suite', suiteShareMetadata(DEFAULT_SITE_URL)],
  ] as const;

  for (const [path, meta] of routes) {
    const fields = ogFields(meta);
    assert.ok(fields.title, `${path} missing og:title`);
    assert.ok(fields.description, `${path} missing og:description`);
    assert.ok(fields.image, `${path} missing og:image`);
    assert.equal(fields.twitter, 'summary_large_image', path);
    assert.equal(fields.twitterTitle, fields.title, path);
    assert.equal(fields.twitterDescription, fields.description, path);
    assert.ok(fields.canonical.startsWith(DEFAULT_SITE_URL), path);
  }

  const gate = readFileSync(new URL('./metadata.ts', import.meta.url), 'utf8');
  assert.match(gate, /openGraph:/);
  assert.match(gate, /GATE_IMAGE_PATH/);

  const moon = readFileSync(new URL('../../app/moon/page.tsx', import.meta.url), 'utf8');
  const moonDay = readFileSync(new URL('../../app/moon/day/[n]/page.tsx', import.meta.url), 'utf8');
  assert.match(moon, /publicPageMetadata/);
  assert.match(moon, /\/moon\/og/);
  assert.match(moonDay, /publicPageMetadata/);
  assert.match(moonDay, /moonOgImagePath/);

  const ark = readFileSync(new URL('../signal-ark/share.ts', import.meta.url), 'utf8');
  assert.match(ark, /property="og:title"/);
  assert.match(ark, /property="og:description"/);
  assert.match(ark, /property="og:image"/);
  assert.match(ark, /twitter:card" content="summary_large_image"/);

  const steward = readFileSync(new URL('../../app/signal-ark/steward/layout.tsx', import.meta.url), 'utf8');
  assert.match(steward, /index: false/);
  assert.doesNotMatch(steward, /openGraph|og:image/);

  const archive = readFileSync(new URL('../../app/living-archive/page.tsx', import.meta.url), 'utf8');
  assert.match(archive, /index: false/);
  assert.doesNotMatch(archive, /openGraph|og:image/);
});
