import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { WorkspaceView } from '../../components/landing-stone/WorkspaceView.tsx';
import { FALLBACK_MEMBER_FRAME, memberFrame, memberFrameNote } from './memberFrame.ts';
import { nestFeedCoverage } from './privateNest.ts';

test('a member outside Grand Junction frames the corridor on their own place', () => {
  const frame = memberFrame({ label: 'Denver, CO', lat: 39.7392, lon: -104.9903 });
  assert.equal(frame.fallback, false);
  assert.equal(frame.label, 'Denver, CO');
  assert.equal(frame.lat, 39.74);
  assert.equal(frame.lon, -104.99);
  assert.notEqual(frame.lat, FALLBACK_MEMBER_FRAME.lat);
  assert.notEqual(frame.lon, FALLBACK_MEMBER_FRAME.lon);
  assert.match(memberFrameNote(frame), /Denver, CO/);
  assert.equal(memberFrameNote(frame).includes('Grand Junction'), false);
  const coverage = nestFeedCoverage({ label: frame.label, lat: frame.lat, lon: frame.lon });
  assert.equal(coverage.allow({ id: 'w', layer: 'nws', title: 'Weather', sourceName: 'NWS', sourceUrl: 'https://api.weather.gov/' }), true);
  const seattle = memberFrame({ label: 'Seattle, WA', lat: 47.6062, lon: -122.3321 });
  assert.equal(seattle.lat, 47.61);
  assert.equal(seattle.lon, -122.33);
  const seattleCoverage = nestFeedCoverage({ label: seattle.label, lat: seattle.lat, lon: seattle.lon });
  assert.equal(seattleCoverage.allow({ id: 'w', layer: 'nws', title: 'Weather', sourceName: 'NWS', sourceUrl: 'https://api.weather.gov/' }), true);
  assert.equal(seattleCoverage.allow({ id: 'r', layer: 'roads', title: 'Road', sourceName: 'CDOT', sourceUrl: 'https://maps.codot.gov/' }), false);
});

test('a member with no location falls back to Grand Junction, CO', () => {
  const frame = memberFrame(null);
  assert.equal(frame.fallback, true);
  assert.equal(frame.label, 'Grand Junction, CO');
  assert.equal(frame.lat, 39.06);
  assert.equal(frame.lon, -108.55);
  assert.match(memberFrameNote(frame), /Grand Junction, CO/);
  assert.match(memberFrameNote(frame), /fallback/);
});

test('member workspace views frame the corridor on the member place', () => {
  const denver = renderToStaticMarkup(createElement(WorkspaceView, {
    deck: {
      space: 'private',
      steward: false,
      location: 'Denver, CO',
      items: [],
      empty: true,
      nest: {
        ready: true,
        empty: false,
        place: { label: 'Denver, CO', lat: 39.74, lon: -104.99 },
        pins: [],
        note: 'This is your private Data Nest. Only you can see the place and pins you keep here.',
      },
      frame: memberFrame({ label: 'Denver, CO', lat: 39.74, lon: -104.99 }),
    },
    note: 'This is your private Landing Stone space.',
    handoverNote: '',
    savingHandover: false,
    onStewardAct: () => undefined,
    onSaveHandover: () => undefined,
  }));
  assert.match(denver, /Your corridor is centered on Denver, CO/);
  assert.match(denver, /Map around Denver, CO/);
  assert.match(denver, /39\.64/);
  assert.match(denver, /-104\.99|-105\.09/);
  assert.equal(denver.includes('Your corridor is centered on Grand Junction'), false);
  assert.match(denver, /SWAGG Consulting LLC, Grand Junction, CO/);

  const unset = renderToStaticMarkup(createElement(WorkspaceView, {
    deck: {
      space: 'private',
      steward: false,
      items: [],
      empty: true,
      nest: {
        ready: true,
        empty: true,
        place: null,
        pins: [],
        note: 'Your Data Nest is empty. Save your own place to see live weather, roads, and quakes for that area. Other members cannot see your nest.',
      },
    },
    note: 'This is your private Landing Stone space.',
    handoverNote: '',
    savingHandover: false,
    onStewardAct: () => undefined,
    onSaveHandover: () => undefined,
  }));
  assert.match(unset, /No place is saved/);
  assert.match(unset, /Grand Junction, CO as the fallback/);
  assert.match(unset, /Map around Grand Junction, CO/);
});

test('member views read only the signed-in nest and keep public Grand Junction copy', () => {
  const files = [
    'lib/landing-stone/memberFrame.ts',
    'app/api/landing-stone/workspace/route.ts',
    'app/landing-stone/workspace/page.tsx',
    'components/landing-stone/WorkspaceView.tsx',
    'components/data-nest/DataNestApp.tsx',
    'components/ui-view/CompassCockpit.tsx',
    'app/landing-stone/cockpit/page.tsx',
    'lib/data-nest/liveFeeds.ts',
  ].map(file => readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8')).join('\n');
  const route = readFileSync(new URL('../../app/api/landing-stone/workspace/route.ts', import.meta.url), 'utf8');
  const feeds = readFileSync(new URL('../data-nest/liveFeeds.ts', import.meta.url), 'utf8');
  const nest = readFileSync(new URL('../../components/data-nest/DataNestApp.tsx', import.meta.url), 'utf8');
  const cockpit = readFileSync(new URL('../../components/ui-view/CompassCockpit.tsx', import.meta.url), 'utf8');
  const page = readFileSync(new URL('../../app/landing-stone/cockpit/page.tsx', import.meta.url), 'utf8');
  const home = readFileSync(new URL('../../lib/seo/site.ts', import.meta.url), 'utf8');
  assert.match(route, /memberFrame\(nest\.place\)/);
  assert.match(route, /readPrivateNest\(who\.subject\)/);
  assert.match(feeds, /alerts\/active\?point=/);
  assert.equal(feeds.includes('area=CO'), false);
  assert.equal(feeds.includes('area=UT'), false);
  assert.match(nest, /memberFrame\(body\.nest\?\.place/);
  assert.match(cockpit, /memberFrame\(body\.nest\?\.place/);
  assert.match(page, /memberFrame\(body\.nest\?\.place/);
  assert.match(home, /Grand Junction, CO/);
  assert.equal(/\bproof\b/i.test(files), false);
  assert.equal(/tamper-proof/i.test(files), false);
  assert.equal(/\bSAFE\b/.test(files), false);
  assert.equal(/[\u2014\u2013]/.test(files), false);
});
