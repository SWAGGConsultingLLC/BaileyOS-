import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { appHosts } from './hosts.ts';
import { MAP_DESCRIPTION, MAP_TITLE, mapOrigin, mapSocialMetadata } from './mapPreview.ts';

test('the map preview describes the business in plain words', () => {
  assert.ok(MAP_DESCRIPTION.length >= 120 && MAP_DESCRIPTION.length <= 200);
  assert.equal(MAP_DESCRIPTION, mapSocialMetadata({ path: '/' }).description);
  assert.match(MAP_DESCRIPTION, /SWAGG Consulting/);
  assert.match(MAP_DESCRIPTION, /BaileyOS/);
  assert.match(MAP_DESCRIPTION, /Signal Finder/);
  assert.match(MAP_DESCRIPTION, /360° Brewing/);
  assert.match(MAP_DESCRIPTION, /Age Gate OS/);
  assert.match(MAP_DESCRIPTION, /Grand Junction, CO/);
  assert.equal(MAP_DESCRIPTION.includes('Question #001'), false);
  assert.equal(MAP_DESCRIPTION.includes('81ABSCS81'), false);
  assert.equal(/steward/i.test(MAP_DESCRIPTION), false);
  assert.equal(MAP_TITLE.includes('81ABSCS81'), false);
});

test('the preview image and page address follow the host that served the page', () => {
  const custom = mapSocialMetadata({ host: '360degreebrewing.swaggconsulting.com', path: '/' });
  const og = custom.openGraph;
  assert.equal(og && 'url' in og ? og.url : '', 'https://360degreebrewing.swaggconsulting.com/');
  const image = og && 'images' in og && Array.isArray(og.images) ? og.images[0] : null;
  assert.equal(image && typeof image === 'object' && 'url' in image ? image.url : '', 'https://360degreebrewing.swaggconsulting.com/gate/opengraph-image');
  assert.equal(image && typeof image === 'object' && 'width' in image ? image.width : 0, 1200);
  assert.equal(image && typeof image === 'object' && 'height' in image ? image.height : 0, 630);
  assert.equal(String(image && typeof image === 'object' && 'url' in image ? image.url : '').includes('question-001'), false);
  const vercel = mapSocialMetadata({ host: 'BaileyOS-App.vercel.app:443', path: '/suite' });
  assert.equal(vercel.openGraph && 'url' in vercel.openGraph ? vercel.openGraph.url : '', 'https://baileyos-app.vercel.app/suite');
  assert.equal(mapOrigin('evil.example'), 'https://baileyos-app.vercel.app');
  assert.equal(mapOrigin('enter.swaggconsulting.com'), 'https://enter.swaggconsulting.com');
  assert.equal(appHosts('').has('360degreebrewing.swaggconsulting.com'), true);
  assert.equal(appHosts('preview.example.com').has('preview.example.com'), true);
  assert.equal(appHosts('not a host').has('not a host'), false);
  assert.equal(custom.twitter?.card, 'summary_large_image');
  const question = readFileSync(new URL('../app/brew/q/001/page.tsx', import.meta.url), 'utf8');
  assert.match(question, /path: '\/brew\/q\/001'/);
  assert.match(question, /publicPageMetadata/);
  const later = readFileSync(new URL('../app/brew/q/[id]/page.tsx', import.meta.url), 'utf8');
  assert.match(later, /GATE_IMAGE_PATH/);
  assert.equal(later.includes('question-001.png'), false);
});
