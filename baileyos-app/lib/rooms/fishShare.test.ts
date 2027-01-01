import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { DEFAULT_SITE_URL } from '../seo/site.ts';
import {
  FISH_SHARE_COPY_NOTE,
  FISH_SHARE_TITLE,
  buildFishShareMessage,
  defaultFishShareText,
  fishShareTargets,
  fishShareUrl,
  shouldUseNativeFishShare,
} from './fishShare.ts';

const EM_DASH = /[\u2014\u2013]/;

test('member share text names the verified result and puts links at the bottom', () => {
  const url = fishShareUrl(DEFAULT_SITE_URL);
  assert.equal(url, `${DEFAULT_SITE_URL}/fish`);
  const text = defaultFishShareText({
    bestRound: 5,
    score: 150,
    badges: ['first_sync', 'orbit_keeper'],
    member: true,
  }, url);
  assert.equal(text, [
    'I reached round 5 in the Signal Fish game on BaileyOS.',
    'Score 150.',
    'Badge: Orbit Keeper.',
    'Free, no login.',
    '',
    url,
    '',
    'BaileyOS home, the free 81 Canon:',
    'https://os.swaggconsulting.com',
  ].join('\n'));
  assert.equal(text.includes('LinkedIn'), false);
  assert.equal(/@|subject_id|linkedin\.com\/in\//i.test(text), false);
  assert.equal(EM_DASH.test(text), false);
  assert.equal(buildFishShareMessage({ bestRound: 5, score: 150, member: true, url, edited: 'Custom line\n' + url }), 'Custom line\n' + url);
  assert.match(defaultFishShareText(0, url), /Free, no login/);
  assert.equal(defaultFishShareText({ bestRound: 2, score: 30, badges: [], member: true }, url).includes('Badge:'), false);
});

test('signed-out share names only the round from this game', () => {
  const url = fishShareUrl(DEFAULT_SITE_URL);
  const text = defaultFishShareText({
    bestRound: 5,
    score: 150,
    badges: ['first_sync', 'orbit_keeper'],
    member: false,
  }, url);
  assert.equal(text, [
    'I reached round 5 in the Signal Fish game on BaileyOS.',
    'Free, no login.',
    '',
    url,
    '',
    'BaileyOS home, the free 81 Canon:',
    'https://os.swaggconsulting.com',
  ].join('\n'));
  assert.equal(text.includes('Score'), false);
  assert.equal(text.includes('Badge:'), false);
});

test('share targets keep working destination URLs and LinkedIn copies the result text', () => {
  const url = fishShareUrl(DEFAULT_SITE_URL);
  const message = defaultFishShareText({ bestRound: 2, score: 30, badges: [], member: true }, url);
  const targets = fishShareTargets(url, FISH_SHARE_TITLE, message);
  assert.match(targets.linkedin, /^https:\/\/www\.linkedin\.com\/sharing\/share-offsite\/\?url=/);
  assert.match(targets.x, /^https:\/\/twitter\.com\/intent\/tweet\?/);
  assert.match(targets.facebook, /^https:\/\/www\.facebook\.com\/sharer\/sharer\.php\?u=/);
  assert.match(targets.reddit, /^https:\/\/www\.reddit\.com\/submit\?/);
  assert.match(targets.email, /^mailto:\?subject=/);
  assert.equal(shouldUseNativeFishShare({ phone: true, canShare: true }), true);
  assert.equal(shouldUseNativeFishShare({ phone: false, canShare: true }), false);
  assert.equal(FISH_SHARE_COPY_NOTE, 'Text copied, paste it into your post');
  const panel = readFileSync(new URL('../../components/rooms/FishSharePanel.tsx', import.meta.url), 'utf8');
  const game = readFileSync(new URL('../../components/rooms/LivingArchiveFishGame.tsx', import.meta.url), 'utf8');
  assert.equal(panel.includes('platform.twitter.com'), false);
  assert.equal(panel.includes('connect.facebook.net'), false);
  assert.equal(panel.includes('google-analytics'), false);
  assert.match(panel, /Copy link/);
  assert.match(panel, /copyResultForLinkedIn/);
  assert.match(panel, /Opening LinkedIn/);
  assert.match(panel, /FISH_SHARE_COPY_NOTE/);
  assert.match(panel, /target="_blank"/);
  assert.equal(panel.includes('window.open'), false);
  assert.match(panel, /Preview of what will be shared|FISH_SHARE_PREVIEW_LABEL/);
  assert.match(game, /fish-share-result/);
  assert.match(game, /member=\{signedIn\}/);
});
