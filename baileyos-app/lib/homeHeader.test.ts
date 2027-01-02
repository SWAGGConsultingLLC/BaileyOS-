import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  LINKEDIN_TEST_COPY_NOTICE,
  LINKEDIN_UNAVAILABLE_NOTICE,
  linkedInUnavailableNotice,
} from './suite/linkedInNotice.ts';

test('the public map header does not show the steward mark and links to Question #001', () => {
  const src = readFileSync(new URL('../components/MapHome.tsx', import.meta.url), 'utf8');
  assert.equal(src.includes('81ABSCS81'), false);
  assert.equal(src.includes('⊞'), false);
  assert.equal(src.includes('The bearing stays'), false);
  assert.match(src, /SWAGG Consulting/);
  assert.match(src, /Answer Question #001/);
  assert.match(src, /href="\/brew\/q\/001"/);
  assert.match(src, /Nothing is saved until you tap Share my place/);
  assert.match(src, /Continue without signing in/);
  assert.match(src, /CHECKIN_RETURN/);
  assert.match(src, /useState\(false\)/);
  assert.match(src, /Your place is already counted/);
  assert.match(src, /3 different phones/);
  assert.match(src, /Phones on this map/);
  const signIn = src.indexOf('Check in with LinkedIn');
  const headline = src.indexOf('Show up. Get placed.');
  assert.ok(signIn > 0 && headline > signIn);
  assert.match(src, /#0A66C2/);
  assert.match(src, /Sign in to drop your pin/);
  assert.match(src, /Use email instead/);
  assert.match(src, /aria-label="Check in with LinkedIn"/);
  assert.match(src, /BrewLockup/);
  const lockup = readFileSync(new URL('../components/BrewLockup.tsx', import.meta.url), 'utf8');
  assert.match(lockup, /Our principle/);
  assert.match(lockup, /BREWING_PLACE_LINE/);
  assert.match(lockup, /href=\{MISSION_PATH\}/);
  const nest = readFileSync(new URL('../components/data-nest/DataNestApp.tsx', import.meta.url), 'utf8');
  assert.match(nest, /Live weather, road and safety alerts for where you are/);
  assert.match(nest, /Check in with LinkedIn/);
  assert.match(nest, /Show up and keep the record honest/);
  assert.match(nest, /Privacy details/);
  assert.match(nest, /stripProfile\(body\)/);
  assert.match(src, /linkedInUnavailableNotice/);
  assert.equal(src.includes('LinkedIn sign-in is not available right now. Use email instead.'), false);
  assert.match(src, /Preparing LinkedIn sign-in…/);
  assert.match(src, /sticky top-0/);
  assert.match(src, /suiteSignedIn \? <SuiteIdentity/);
  assert.match(src, /MAP_RETURN/);
  const map = src.indexOf('<MapView');
  const footer = src.indexOf('BaileyOS is a');
  assert.ok(map > 0 && footer > map);
  assert.match(src, /href="\/age-gate"/);
  assert.match(src, /href="\/drone"/);
  assert.match(src, /href="\/fish"/);
  assert.match(src, /Play Signal Fish/);
  assert.match(src, /href="\/moon"/);
  assert.match(src, /Moon Calendar/);
  assert.match(src, /No login needed/);
  assert.equal(src.includes('\u2014'), false);
  assert.match(src, /href="https:\/\/www\.swaggconsulting\.com"/);
  assert.match(src, /target="_blank"/);
  assert.match(src, /rel="noopener noreferrer"/);
  assert.equal(src.includes('fixed bottom'), false);
  assert.match(src, /cache: 'no-store'/);
  const placements = readFileSync(new URL('../app/api/placements/route.ts', import.meta.url), 'utf8');
  assert.match(placements, /no-store/);
  assert.equal(placements.includes('s-maxage'), false);
});

test('the home LinkedIn notice stays the production wording only on production', () => {
  assert.equal(LINKEDIN_UNAVAILABLE_NOTICE, 'LinkedIn sign-in is not available right now. Use email instead.');
  assert.equal(LINKEDIN_TEST_COPY_NOTICE, 'Sign-in is off in this test copy.');
  assert.equal(linkedInUnavailableNotice({ VERCEL_ENV: 'production' }), LINKEDIN_UNAVAILABLE_NOTICE);
  assert.equal(linkedInUnavailableNotice({ NEXT_PUBLIC_VERCEL_ENV: 'production' }), LINKEDIN_UNAVAILABLE_NOTICE);
  assert.equal(linkedInUnavailableNotice({ VERCEL_ENV: 'preview' }), LINKEDIN_TEST_COPY_NOTICE);
  assert.equal(linkedInUnavailableNotice({ VERCEL_ENV: 'development' }), LINKEDIN_TEST_COPY_NOTICE);
  assert.equal(linkedInUnavailableNotice({ NEXT_PUBLIC_VERCEL_ENV: 'preview' }), LINKEDIN_TEST_COPY_NOTICE);
  assert.equal(linkedInUnavailableNotice({}), LINKEDIN_TEST_COPY_NOTICE);
  assert.equal(LINKEDIN_TEST_COPY_NOTICE.includes('\u2014'), false);
  assert.equal(LINKEDIN_UNAVAILABLE_NOTICE.includes('\u2014'), false);
  const page = readFileSync(new URL('../app/page.tsx', import.meta.url), 'utf8');
  assert.match(page, /linkedInUnavailableNotice=\{\s*linkedInUnavailableNotice\(\)\s*\}/);
  const helper = readFileSync(new URL('./suite/linkedInNotice.ts', import.meta.url), 'utf8');
  assert.match(helper, /VERCEL_ENV/);
  assert.match(helper, /NEXT_PUBLIC_VERCEL_ENV/);
  assert.equal(helper.includes('\u2014'), false);
});
