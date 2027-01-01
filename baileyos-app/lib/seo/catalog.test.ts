import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { FISH_DESCRIPTION, FISH_TITLE, SIGNAL_ARK_DESCRIPTION } from './copy.ts';
import { PAGE_CATALOG, PAGE_CATEGORIES, catalogByCategory, catalogForPath } from './catalog.ts';
import { fishGameJsonLd, jsonLdScript } from './jsonld.ts';
import { fishShareMetadata } from './share.ts';
import { sitemapEntries, sitemapXml } from './sitemap.ts';
import { DEFAULT_SITE_URL } from './site.ts';
import { PUBLIC_INDEXABLE_PATHS } from './routes.ts';

const EM_DASH = /[\u2014\u2013]/;

function pngSize(file: URL): { width: number; height: number } {
  const buf = readFileSync(file);
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

test('catalog gives every public sitemap page one category, tags, title, and description', () => {
  const titles = new Set<string>();
  for (const path of PUBLIC_INDEXABLE_PATHS) {
    const entry = catalogForPath(path);
    assert.ok(entry, path);
    assert.equal(PAGE_CATEGORIES.includes(entry!.category), true, path);
    assert.ok(entry!.tags.length >= 2, path);
    assert.ok(entry!.title.length >= 28 && entry!.title.length <= 65, `${path} title ${entry!.title.length}`);
    assert.ok(entry!.description.length >= 110 && entry!.description.length <= 180, `${path} description ${entry!.description.length}`);
    assert.equal(titles.has(entry!.title), false, entry!.title);
    titles.add(entry!.title);
    assert.equal(EM_DASH.test(entry!.title + entry!.description), false, path);
  }
  assert.equal(catalogForPath('/canon'), null);
  assert.equal(catalogForPath('/living-archive'), null);
  assert.equal(catalogByCategory('Games').some(entry => entry.path === '/fish'), true);
  assert.equal(catalogByCategory('Search').some(entry => entry.path === '/signal-ark'), true);
  assert.equal(PAGE_CATALOG.some(entry => entry.path === '/canon'), false);
});

test('fish metadata uses the required title, plan description, category, and screenshot image', () => {
  assert.equal(FISH_TITLE, 'Signal Fish: Free Memory Game | BaileyOS');
  assert.equal(
    FISH_DESCRIPTION,
    'Play Signal Fish, a free memory game from BaileyOS. Watch the orbiting fish and tap the colors back in order. No login needed to play.',
  );
  const meta = fishShareMetadata();
  assert.equal(meta.title, FISH_TITLE);
  assert.equal(meta.description, FISH_DESCRIPTION);
  assert.equal(meta.category, 'Games');
  assert.deepEqual(meta.keywords, ['memory game', 'Signal Fish']);
  const image = meta.openGraph && 'images' in meta.openGraph && Array.isArray(meta.openGraph.images)
    ? meta.openGraph.images[0]
    : null;
  assert.equal(image && typeof image === 'object' && 'url' in image ? image.url : '', `${DEFAULT_SITE_URL}/fish/og.png?v=20270101`);
  const size = pngSize(new URL('../../public/fish/og.png', import.meta.url));
  assert.deepEqual(size, { width: 1200, height: 630 });
  assert.match(SIGNAL_ARK_DESCRIPTION, /Bible/);
});

test('fish JSON-LD is a free VideoGame with breadcrumbs and no ratings', () => {
  const blob = jsonLdScript(fishGameJsonLd(DEFAULT_SITE_URL));
  assert.match(blob, /"@type":"VideoGame"/);
  assert.match(blob, /Signal Fish/);
  assert.match(blob, /Memory game/);
  assert.match(blob, /"@type":"BreadcrumbList"/);
  assert.match(blob, /"price":"0"/);
  assert.equal(blob.includes('aggregateRating'), false);
  assert.equal(blob.includes('ratingValue'), false);
  assert.equal(EM_DASH.test(blob), false);
});

test('sitemap stays free of shared searches, living archive, and the canon redirect', () => {
  const urls = sitemapEntries(['/brew/q/002'], DEFAULT_SITE_URL).map(entry => entry.url);
  assert.equal(urls.includes(`${DEFAULT_SITE_URL}/canon`), false);
  assert.equal(urls.includes(`${DEFAULT_SITE_URL}/living-archive`), false);
  assert.equal(urls.some(url => url.includes('/signal-ark/s/')), false);
  assert.equal(urls.includes(`${DEFAULT_SITE_URL}/fish`), true);
  const xml = sitemapXml([], DEFAULT_SITE_URL);
  assert.match(xml, /xmlns:image="http:\/\/www.google.com\/schemas\/sitemap-image\/1.1"/);
  assert.match(xml, /<image:loc>https:\/\/baileyos-app\.vercel\.app\/fish\/og\.png\?v=20270101<\/image:loc>/);
  assert.equal(xml.includes('/canon</loc>'), false);
  assert.equal(xml.includes('/living-archive'), false);
  assert.equal(xml.includes('/signal-ark/s/'), false);
});
