import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { DEFAULT_SITE_URL } from '../seo/site.ts';
import {
  FISH_SHARE_TITLE,
  buildFishShareMessage,
  defaultFishShareText,
  fishShareTargets,
  fishShareUrl,
  shouldUseNativeFishShare,
} from './fishShare.ts';

const EM_DASH = /[\u2014\u2013]/;

test('share text and URL stay on the public fish page and omit identity', () => {
  const url = fishShareUrl(DEFAULT_SITE_URL);
  assert.equal(url, `${DEFAULT_SITE_URL}/fish`);
  const text = defaultFishShareText(4, url);
  assert.equal(text, `I reached round 4 in the Signal Fish game on BaileyOS. Free, no login.\n${url}`);
  assert.equal(text.includes('LinkedIn'), false);
  assert.equal(/@|subject_id|linkedin\.com\/in\//i.test(text), false);
  assert.equal(EM_DASH.test(text), false);
  assert.equal(buildFishShareMessage({ round: 4, url, edited: 'Custom line\n' + url }), 'Custom line\n' + url);
  assert.match(defaultFishShareText(0, url), /Free, no login/);
});

test('share targets use public destinations and no tracker scripts', () => {
  const url = fishShareUrl(DEFAULT_SITE_URL);
  const message = defaultFishShareText(2, url);
  const targets = fishShareTargets(url, FISH_SHARE_TITLE, message);
  assert.match(targets.linkedin, /^https:\/\/www\.linkedin\.com\/sharing\/share-offsite\/\?url=/);
  assert.match(targets.x, /^https:\/\/twitter\.com\/intent\/tweet\?/);
  assert.match(targets.facebook, /^https:\/\/www\.facebook\.com\/sharer\/sharer\.php\?u=/);
  assert.match(targets.reddit, /^https:\/\/www\.reddit\.com\/submit\?/);
  assert.match(targets.email, /^mailto:\?subject=/);
  assert.equal(shouldUseNativeFishShare({ phone: true, canShare: true }), true);
  assert.equal(shouldUseNativeFishShare({ phone: false, canShare: true }), false);
  const panel = readFileSync(new URL('../../components/rooms/FishSharePanel.tsx', import.meta.url), 'utf8');
  assert.equal(panel.includes('platform.twitter.com'), false);
  assert.equal(panel.includes('connect.facebook.net'), false);
  assert.equal(panel.includes('google-analytics'), false);
  assert.match(panel, /Copy link/);
  assert.match(panel, /Preview of what will be shared|FISH_SHARE_PREVIEW_LABEL/);
});
