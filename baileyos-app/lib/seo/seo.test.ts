import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import robots from '../../app/robots.ts';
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
  HOME_JSONLD_DESCRIPTION,
  HOME_TITLE,
  QUESTION_001_PAGE_DESCRIPTION,
  QUESTION_001_PAGE_TITLE,
  QUESTION_001_VERIFY_DESCRIPTION,
  QUESTION_001_VERIFY_TITLE,
  QUESTION_001_VOTE_DESCRIPTION,
  QUESTION_001_VOTE_TITLE,
  SIGNAL_ARK_PAGE_DESCRIPTION,
  SIGNAL_ARK_PAGE_TITLE,
  SUITE_DESCRIPTION,
  SUITE_TITLE,
} from './copy.ts';
import { baileyosJsonLd, gateJsonLd, jsonLdScript } from './jsonld.ts';
import { GATE_DESCRIPTION, GATE_OG_TITLE, GATE_TITLE, gatePageMetadata, publicPageMetadata, rootMetadata } from './metadata.ts';
import { MOON_PAGE_DESCRIPTION, MOON_PAGE_TITLE } from '../moon/copy.ts';
import { robotsDocument, SEARCH_PREVIEW_BOTS } from './robots.ts';
import { DEAD_ROBOTS_PATHS, PUBLIC_INDEXABLE_PATHS, ROBOTS_ALLOW, ROBOTS_DISALLOW } from './routes.ts';
import { sitemapEntries } from './sitemap.ts';
import { DEFAULT_SITE_URL, googleSiteVerification, normalizeSiteUrl, siteUrl } from './site.ts';

const FORBIDDEN = /\bSAFE\b|\bGO\b|proof|tamper-proof/i;
const PRIVATE_PLACE = /street|avenue|suite \d|phone|\d{3}[-.\s]\d{3}[-.\s]\d{4}/i;

function seoBlob(): string {
  return [
    HOME_DESCRIPTION,
    HOME_JSONLD_DESCRIPTION,
    FISH_TITLE,
    FISH_DESCRIPTION,
    SIGNAL_ARK_PAGE_TITLE,
    SIGNAL_ARK_PAGE_DESCRIPTION,
    AGE_GATE_DESCRIPTION,
    DRONE_DESCRIPTION,
    BREWING_DESCRIPTION,
    BREW_MISSION_DESCRIPTION,
    jsonLdScript(baileyosJsonLd(DEFAULT_SITE_URL)),
    jsonLdScript(gateJsonLd(DEFAULT_SITE_URL)),
    GATE_TITLE,
    GATE_DESCRIPTION,
    JSON.stringify(robotsDocument(DEFAULT_SITE_URL)),
    JSON.stringify(sitemapEntries([], DEFAULT_SITE_URL)),
    readFileSync(new URL('../../app/robots.ts', import.meta.url), 'utf8'),
    readFileSync(new URL('../../app/sitemap.ts', import.meta.url), 'utf8'),
    readFileSync(new URL('../../../robots.txt', import.meta.url), 'utf8'),
    readFileSync(new URL('../../../sitemap.xml', import.meta.url), 'utf8'),
    readFileSync(new URL('../../../index.html', import.meta.url), 'utf8'),
  ].join('\n');
}

test('site URL stays on the Vercel host even when a custom site URL is set', () => {
  assert.equal(siteUrl({}), DEFAULT_SITE_URL);
  assert.equal(siteUrl({ NEXT_PUBLIC_SITE_URL: 'https://app.swaggconsulting.com/' }), DEFAULT_SITE_URL);
  assert.equal(siteUrl({ NEXT_PUBLIC_SITE_URL: 'https://360degreebrewing.swaggconsulting.com' }), DEFAULT_SITE_URL);
  assert.equal(normalizeSiteUrl('https://baileyos-app.vercel.app/extra'), null);
  assert.equal(normalizeSiteUrl('javascript:alert(1)'), null);
  assert.equal(googleSiteVerification({}), undefined);
  assert.equal(googleSiteVerification({ NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION: ' token-123 ' }), 'token-123');
});

test('root metadata carries metadataBase and optional Google verification', () => {
  const plain = rootMetadata({});
  assert.equal(String(plain.metadataBase), `${DEFAULT_SITE_URL}/`);
  assert.equal(plain.verification, undefined);
  const verified = rootMetadata({
    NEXT_PUBLIC_SITE_URL: 'https://app.swaggconsulting.com',
    NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION: 'abc123',
  });
  assert.equal(String(verified.metadataBase), `${DEFAULT_SITE_URL}/`);
  assert.deepEqual(verified.verification, { google: 'abc123' });
});

test('homepage copy covers the public products and place', () => {
  assert.match(HOME_DESCRIPTION, /BaileyOS/);
  assert.match(HOME_DESCRIPTION, /Signal Finder/);
  assert.match(HOME_DESCRIPTION, /360° Brewing/);
  assert.match(HOME_DESCRIPTION, /Age Gate OS/);
  assert.match(HOME_DESCRIPTION, /SWAGG Consulting LLC/);
  assert.match(HOME_DESCRIPTION, /Grand Junction, CO/);
  assert.equal(HOME_DESCRIPTION.includes('Question #001'), false);
  assert.equal(HOME_JSONLD_DESCRIPTION.includes('Signal Fish'), false);
});

test('each public page has its own search title, description, and matching share tags', () => {
  const pages = [
    ['/', HOME_TITLE, HOME_DESCRIPTION],
    ['/gate', GATE_TITLE, GATE_DESCRIPTION],
    ['/fish', FISH_TITLE, FISH_DESCRIPTION],
    ['/signal-ark', SIGNAL_ARK_PAGE_TITLE, SIGNAL_ARK_PAGE_DESCRIPTION],
    ['/data-nest', DATA_NEST_TITLE, DATA_NEST_DESCRIPTION],
    ['/moon', MOON_PAGE_TITLE, MOON_PAGE_DESCRIPTION],
    ['/age-gate', AGE_GATE_TITLE, AGE_GATE_DESCRIPTION],
    ['/drone', DRONE_TITLE, DRONE_DESCRIPTION],
    ['/brewing', BREWING_TITLE, BREWING_DESCRIPTION],
    ['/brew/mission', BREW_MISSION_TITLE, BREW_MISSION_DESCRIPTION],
    ['/brew/q/001', QUESTION_001_PAGE_TITLE, QUESTION_001_PAGE_DESCRIPTION],
    ['/brew/q/001/vote', QUESTION_001_VOTE_TITLE, QUESTION_001_VOTE_DESCRIPTION],
    ['/brew/q/001/verify', QUESTION_001_VERIFY_TITLE, QUESTION_001_VERIFY_DESCRIPTION],
    ['/suite', SUITE_TITLE, SUITE_DESCRIPTION],
  ] as const;
  const titles = new Set<string>();
  const descriptions = new Set<string>();
  for (const [path, title, description] of pages) {
    assert.equal(titles.has(title), false, `${path} title is reused`);
    assert.equal(descriptions.has(description), false, `${path} description is reused`);
    titles.add(title);
    descriptions.add(description);
    assert.ok(title.length >= 40 && title.length <= 65, `${path} title length ${title.length}`);
    assert.ok(description.length >= 120 && description.length <= 165, `${path} description length ${description.length}`);
    assert.equal(/[\u2014\u2013]/.test(title + description), false, path);
    const meta = path === '/gate'
      ? gatePageMetadata(DEFAULT_SITE_URL)
      : publicPageMetadata({ title, description, path, origin: DEFAULT_SITE_URL });
    const pageUrl = path === '/' ? `${DEFAULT_SITE_URL}/` : `${DEFAULT_SITE_URL}${path}`;
    assert.equal(meta.title, title, path);
    assert.equal(meta.description, description, path);
    assert.equal(meta.alternates?.canonical, pageUrl, path);
    assert.equal(meta.openGraph && 'title' in meta.openGraph ? meta.openGraph.title : '', title, path);
    assert.equal(meta.openGraph && 'description' in meta.openGraph ? meta.openGraph.description : '', description, path);
    assert.equal(meta.twitter && 'title' in meta.twitter ? meta.twitter.title : '', title, path);
    assert.equal(meta.twitter && 'description' in meta.twitter ? meta.twitter.description : '', description, path);
  }
  assert.equal(FISH_TITLE, 'Signal Fish: Free Memory Game | BaileyOS');
  assert.equal(FISH_DESCRIPTION, 'Play Signal Fish, a free memory game from BaileyOS. Watch the orbiting fish and tap the colors back in order. No login needed to play.');
  assert.equal(GATE_OG_TITLE, GATE_TITLE);
  assert.match(SIGNAL_ARK_PAGE_DESCRIPTION, /81 Canon/);
  assert.match(SIGNAL_ARK_PAGE_DESCRIPTION, /Ethiopian Bible/);
  assert.match(SIGNAL_ARK_PAGE_DESCRIPTION, /Book of Enoch/);
  assert.equal(/church/i.test(SIGNAL_ARK_PAGE_TITLE + SIGNAL_ARK_PAGE_DESCRIPTION), false);
  assert.equal(/prize/i.test(FISH_TITLE + FISH_DESCRIPTION), false);
  assert.equal(/age check|verify age|verifies age/i.test(FISH_DESCRIPTION), false);
  const archive = readFileSync(new URL('../../app/living-archive/page.tsx', import.meta.url), 'utf8');
  assert.match(archive, /index: false/);
});

test('public page metadata includes canonical, Open Graph, and Twitter tags', () => {
  const meta = publicPageMetadata({
    title: 'Age Gate OS · BaileyOS',
    description: AGE_GATE_DESCRIPTION,
    path: '/age-gate',
    origin: DEFAULT_SITE_URL,
    imagePath: '/age-gate/opengraph-image',
    imageAlt: 'Age Gate OS share card for BaileyOS in Grand Junction, CO',
  });
  assert.equal(meta.alternates?.canonical, `${DEFAULT_SITE_URL}/age-gate`);
  assert.equal(meta.openGraph && 'url' in meta.openGraph ? meta.openGraph.url : '', `${DEFAULT_SITE_URL}/age-gate`);
  assert.equal(meta.twitter?.card, 'summary_large_image');
  const image = meta.openGraph && 'images' in meta.openGraph && Array.isArray(meta.openGraph.images)
    ? meta.openGraph.images[0]
    : null;
  assert.equal(image && typeof image === 'object' && 'url' in image ? image.url : '', `${DEFAULT_SITE_URL}/age-gate/opengraph-image`);
  assert.equal(image && typeof image === 'object' && 'height' in image ? image.height : 0, 630);
  assert.equal(String(image && typeof image === 'object' && 'url' in image ? image.url : '').includes('question-001'), false);
});

test('JSON-LD names the organization and software with Grand Junction, CO only', () => {
  const data = baileyosJsonLd(DEFAULT_SITE_URL);
  const blob = jsonLdScript(data);
  assert.match(blob, /"@type":"Organization"/);
  assert.match(blob, /SWAGG Consulting LLC/);
  assert.match(blob, /"@type":"WebSite"/);
  assert.match(blob, /"@type":"SoftwareApplication"/);
  assert.match(blob, /Grand Junction/);
  assert.match(blob, /"addressRegion":"CO"/);
  assert.equal(blob.includes('streetAddress'), false);
  assert.equal(PRIVATE_PLACE.test(blob), false);
});

test('gate JSON-LD names the free moon cycle offer at price 0', () => {
  const blob = jsonLdScript(gateJsonLd(DEFAULT_SITE_URL));
  assert.match(blob, /"@type":"Organization"/);
  assert.match(blob, /SWAGG Consulting LLC/);
  assert.match(blob, /"@type":"Event"/);
  assert.match(blob, /BaileyOS free moon cycle/);
  assert.match(blob, /"startDate":"2027-01-01"/);
  assert.match(blob, /"endDate":"2027-01-28"/);
  assert.match(blob, /"@type":"Offer"/);
  assert.match(blob, /"price":"0"/);
  assert.equal(blob.includes('streetAddress'), false);
  assert.equal(PRIVATE_PLACE.test(blob), false);
  assert.match(GATE_TITLE, /free moon cycle/i);
  assert.match(GATE_DESCRIPTION, /free moon cycle/i);
});

test('sitemap lists only the stable public indexable routes', () => {
  const entries = sitemapEntries(['/brew/q/002'], DEFAULT_SITE_URL);
  const urls = entries.map(entry => entry.url);
  for (const path of PUBLIC_INDEXABLE_PATHS) {
    const expected = path === '/' ? `${DEFAULT_SITE_URL}/` : `${DEFAULT_SITE_URL}${path}`;
    assert.equal(urls.includes(expected), true, path);
  }
  assert.equal(urls.includes(`${DEFAULT_SITE_URL}/brew/q/002`), true);
  assert.equal(urls.includes(`${DEFAULT_SITE_URL}/canon`), true);
  assert.equal(urls.includes(`${DEFAULT_SITE_URL}/gate`), true);
  assert.equal(urls.includes(`${DEFAULT_SITE_URL}/moon`), true);
  assert.equal(urls.includes(`${DEFAULT_SITE_URL}/brew`), false);
  assert.equal(urls.includes(`${DEFAULT_SITE_URL}/launch`), false);
  assert.equal(urls.includes(`${DEFAULT_SITE_URL}/signal-ark`), true);
  assert.equal(urls.includes(`${DEFAULT_SITE_URL}/landing-stone/workspace`), false);
  const custom = sitemapEntries([], 'https://app.swaggconsulting.com');
  assert.equal(custom[0]?.url, 'https://app.swaggconsulting.com/');
});

test('robots allow real public routes and drop dead 404 paths', () => {
  const doc = robots();
  const rules = Array.isArray(doc.rules) ? doc.rules[0] : doc.rules;
  const allow = Array.isArray(rules?.allow) ? rules.allow : [rules?.allow];
  const disallow = Array.isArray(rules?.disallow) ? rules.disallow : [rules?.disallow];
  for (const path of ROBOTS_ALLOW) assert.equal(allow.includes(path), true, path);
  for (const path of ROBOTS_DISALLOW) assert.equal(disallow.includes(path), true, path);
  for (const path of DEAD_ROBOTS_PATHS) {
    assert.equal(allow.includes(path), false, path);
  }
  assert.equal(doc.sitemap, `${siteUrl()}/sitemap.xml`);
  const full = robotsDocument(DEFAULT_SITE_URL);
  const allRules = Array.isArray(full.rules) ? full.rules : [full.rules];
  for (const agent of SEARCH_PREVIEW_BOTS) {
    const rule = allRules.find(entry => entry?.userAgent === agent);
    const botAllow = Array.isArray(rule?.allow) ? rule.allow : [rule?.allow];
    assert.equal(Boolean(rule), true, agent);
    assert.equal(botAllow.includes('/gate'), true, agent);
    assert.equal(botAllow.includes('/canon'), true, agent);
  }
});

test('GitHub Pages robots and sitemap stay on the static host', () => {
  const robotsTxt = readFileSync(new URL('../../../robots.txt', import.meta.url), 'utf8');
  const sitemapXml = readFileSync(new URL('../../../sitemap.xml', import.meta.url), 'utf8');
  assert.match(robotsTxt, /Sitemap: https:\/\/os\.swaggconsulting\.com\/sitemap\.xml/);
  assert.match(sitemapXml, /https:\/\/swaggconsultingllc\.github\.io\/BaileyOS-\//);
  assert.match(sitemapXml, /https:\/\/swaggconsultingllc\.github\.io\/BaileyOS-\/canon\//);
  assert.match(sitemapXml, /https:\/\/swaggconsultingllc\.github\.io\/BaileyOS-\/mission-control\/ark-dashboard\.html/);
  assert.equal(sitemapXml.includes('/landing-stone/'), false);
  const home = readFileSync(new URL('../../../index.html', import.meta.url), 'utf8');
  assert.match(home, /rel="canonical"/);
  assert.match(home, /application\/ld\+json/);
  assert.match(home, /SWAGG Consulting LLC/);
  assert.match(home, /Grand Junction, CO/);
});

test('SEO copy and helpers avoid forbidden words and private location details', () => {
  const blob = seoBlob();
  assert.equal(FORBIDDEN.test(blob), false);
  assert.equal(blob.includes('streetAddress'), false);
  assert.equal(/\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/.test(blob), false);
});
