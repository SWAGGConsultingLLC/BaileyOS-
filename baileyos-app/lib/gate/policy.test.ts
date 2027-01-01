import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { test } from 'node:test';
import { NextRequest } from 'next/server';
import { middleware } from '../../middleware.ts';
import { CanonAside } from '../../components/gate/CanonAside.tsx';
import { GateSignIn } from '../../components/gate/GateSignIn.tsx';
import { SuiteLauncher } from '../../components/gate/SuiteLauncher.tsx';
import { AI_CRAWLER_AGENTS, AI_CRAWLER_DENY } from '../seo/aiCrawlers.ts';
import { GATE_DESCRIPTION, GATE_OG_TITLE, GATE_TITLE, gatePageMetadata } from '../seo/metadata.ts';
import { LINKEDIN_BOT, robotsDocument } from '../seo/robots.ts';
import { DEFAULT_SITE_URL } from '../seo/site.ts';
import { LAUNCH_ROOMS, gateKind, gateOutcome, humanNextPath, isMoonPath, landingStonePageForApi, moonReturnPath, pageForGatedApi, prefersHtmlDocument, redirectUrl, roomLabel, safeNextPath } from './policy.ts';

const app = new URL('../../', import.meta.url);

function outcome(pathname: string, hasSession: boolean, oasisMatches = false) {
  return gateOutcome({ pathname, hasSession, oasisMatches });
}

test('signed-out visitors to gated rooms are sent to /gate, and open rooms stay open', () => {
  for (const path of ['/data-nest/verify', '/landing-stone', '/landing-stone/', '/landing-stone/workspace', '/landing-stone/cockpit', '/landing-stone/prototype', '/landing-stone/type-check', '/landing-stone/index.html', '/landing-stone/prototype.html', '/ui-view', '/steward', '/signal-ark/steward', '/launch', '/oasis', '/members', '/messages']) {
    const result = outcome(path, false);
    assert.equal(result.action, 'redirect', path);
    if (result.action === 'redirect') assert.match(result.location, /^\/gate\?next=/);
  }
  for (const path of ['/api/data-nest/continuity', '/api/data-nest/consensus', '/api/landing-stone/slots', '/api/landing-stone/cockpit', '/api/landing-stone/corridor', '/api/landing-stone/workspace', '/api/steward/report', '/api/signal-ark/steward', '/api/members', '/api/messages']) {
    assert.deepEqual(outcome(path, false), { action: 'unauthorized', noindex: true });
  }
  for (const path of ['/', '/canon', '/canon/', '/suite', '/suite/', '/brewing', '/brew/q/001', '/brew/q/001/vote', '/brew/mission', '/api/brew/q/001/vote', '/api/suite', '/api/gate/session', '/api/gate/event', '/api/age-gate/override', '/api/place', '/api/placements', '/api/oracle', '/api/canon/visit', '/api/canon/total', '/ark', '/mission-control/ark-dashboard', '/age-gate', '/drone', '/data-nest', '/data-nest/opengraph-image', '/api/nest/search', '/moon', '/moon/day/1', '/moon/og', '/signal-ark', '/signal-ark/og', '/signal-ark/s/abc', '/api/signal-ark/reveal', '/api/signal-ark/share', '/fish', '/fish/', '/fish/opengraph-image']) {
    const result = outcome(path, false);
    assert.equal(result.action, 'allow', path);
    if (result.action === 'allow') assert.equal(result.noindex, path === '/gate');
  }
  assert.equal(outcome('/gate', false).action, 'allow');
  assert.equal(outcome('/canon', false).action, 'allow');
  assert.equal(gateKind('/canon'), 'open');
  assert.equal(gateKind('/mission-control'), 'oasis');
  assert.equal(gateKind('/living-archive'), 'oasis');
  assert.equal(gateKind('/mission-control/ark-dashboard'), 'open');
});

test('living archive and mission control wait for the 18+ step after sign-in', () => {
  const archive = outcome('/living-archive', true, false);
  const mission = outcome('/mission-control', true, false);
  assert.equal(archive.action, 'redirect');
  assert.equal(mission.action, 'redirect');
  if (archive.action === 'redirect') assert.equal(archive.location, '/oasis?next=%2Fliving-archive');
  if (mission.action === 'redirect') assert.equal(mission.location, '/oasis?next=%2Fmission-control');
  assert.equal(outcome('/living-archive', true, true).action, 'allow');
  assert.equal(outcome('/api/living-archive/progress', false).action, 'unauthorized');
  assert.equal(outcome('/api/living-archive/progress', true, false).action, 'allow');
  assert.equal(outcome('/api/living-archive/progress', true, true).action, 'allow');
  assert.equal(outcome('/fish', false).action, 'allow');
  assert.equal(gateKind('/fish'), 'open');
  assert.equal(gateKind('/living-archive'), 'oasis');
  assert.equal(outcome('/data-nest', true, false).action, 'allow');
  assert.equal(outcome('/signal-ark', true, false).action, 'allow');
  assert.equal(outcome('/api/data-nest/continuity', true, false).action, 'allow');
});

test('a browser Accept prefers HTML, and API clients stay on JSON', () => {
  assert.equal(prefersHtmlDocument('text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'), true);
  assert.equal(prefersHtmlDocument('text/html'), true);
  assert.equal(prefersHtmlDocument('application/json'), false);
  assert.equal(prefersHtmlDocument('*/*'), false);
  assert.equal(prefersHtmlDocument(''), false);
  assert.equal(prefersHtmlDocument(null), false);
  assert.equal(prefersHtmlDocument('application/json, text/html'), false);
  assert.equal(prefersHtmlDocument('text/html;q=0.8, application/json'), false);
});

test('a locked Landing Stone API maps to the matching page after sign-in', () => {
  assert.equal(landingStonePageForApi('/api/landing-stone/workspace'), '/landing-stone/workspace');
  assert.equal(landingStonePageForApi('/api/landing-stone/cockpit'), '/landing-stone/cockpit');
  assert.equal(landingStonePageForApi('/api/landing-stone/cockpit/ring'), '/landing-stone/cockpit');
  assert.equal(landingStonePageForApi('/api/landing-stone/corridor'), '/landing-stone');
  assert.equal(landingStonePageForApi('/api/landing-stone/slots'), '/landing-stone');
  assert.equal(landingStonePageForApi('/api/data-nest/continuity'), null);
  assert.equal(pageForGatedApi('/api/data-nest/continuity'), '/data-nest');
  assert.equal(pageForGatedApi('/api/signal-ark/reveal'), null);
  assert.equal(pageForGatedApi('/api/signal-ark/steward'), '/signal-ark/steward');
  assert.equal(pageForGatedApi('/api/steward/report'), '/steward');
  assert.equal(pageForGatedApi('/api/members'), '/members');
  assert.equal(pageForGatedApi('/api/messages'), '/messages');
  assert.equal(pageForGatedApi('/api/oracle'), null);
  assert.equal(roomLabel('/landing-stone/workspace'), 'Landing Stone');
  assert.equal(roomLabel('/signal-ark'), 'Signal Ark');
  assert.equal(roomLabel('/mission-control'), 'Mission Control');
  assert.equal(roomLabel('/living-archive'), 'Living Archive');
  assert.equal(humanNextPath('/api/landing-stone/workspace'), '/landing-stone/workspace');
  assert.equal(humanNextPath('https://evil.example/data-nest'), null);
  assert.equal(safeNextPath('/landing-stone/workspace'), '/landing-stone/workspace');
  assert.equal(safeNextPath('/landing-stone/cockpit'), '/landing-stone/cockpit');
  assert.equal(safeNextPath('/landing-stone'), '/landing-stone');
});

test('a redirect stays on the host that received the request', () => {
  assert.equal(
    redirectUrl({ host: '127.0.0.1:3456', proto: 'http', location: '/gate?next=%2Fdata-nest' }),
    'http://127.0.0.1:3456/gate?next=%2Fdata-nest',
  );
  assert.equal(
    redirectUrl({ host: 'enter.swaggconsulting.com', proto: 'https', location: '/gate?next=%2Flaunch' }),
    'https://enter.swaggconsulting.com/gate?next=%2Flaunch',
  );
  assert.equal(
    redirectUrl({ host: '360degreebrewing.swaggconsulting.com', proto: 'https', location: '/oasis?next=%2Fliving-archive' }),
    'https://360degreebrewing.swaggconsulting.com/oasis?next=%2Fliving-archive',
  );
  assert.equal(redirectUrl({ host: 'evil.example/gate', proto: 'https', location: '/gate' }), null);
  assert.equal(redirectUrl({ host: '', proto: 'https', location: '/gate' }), null);
});

test('the next path cannot leave this host', () => {
  assert.equal(safeNextPath('/data-nest'), '/data-nest');
  assert.equal(safeNextPath('/living-archive'), '/living-archive');
  assert.equal(safeNextPath('https://evil.example/data-nest'), null);
  assert.equal(safeNextPath('//evil.example'), null);
  assert.equal(safeNextPath('/\\evil'), null);
  assert.equal(safeNextPath('/data-nest/../../etc/passwd'), null);
  assert.equal(safeNextPath('/data-nest/%2e%2e/etc'), null);
  assert.equal(safeNextPath('/gate'), null);
  assert.equal(safeNextPath(''), null);
});

test('a signed-in moon visitor can return only to a same-site moon path', () => {
  assert.equal(isMoonPath('/moon'), true);
  assert.equal(isMoonPath('/moon/'), true);
  assert.equal(isMoonPath('/moon/day/1'), true);
  assert.equal(isMoonPath('/moon/day/28'), true);
  assert.equal(isMoonPath('/moon-calendar'), false);
  assert.equal(isMoonPath('/launch'), false);
  assert.equal(roomLabel('/moon'), 'Moon calendar');
  assert.equal(roomLabel('/moon/day/4'), 'Moon calendar');
  assert.equal(moonReturnPath('/moon'), '/moon');
  assert.equal(moonReturnPath('/moon/day/1'), '/moon/day/1');
  assert.equal(moonReturnPath('/moon/day/28'), '/moon/day/28');
  assert.equal(moonReturnPath('/launch'), null);
  assert.equal(moonReturnPath('/landing-stone'), null);
  assert.equal(moonReturnPath('https://evil.example/moon'), null);
  assert.equal(moonReturnPath('//evil.example/moon'), null);
  assert.equal(moonReturnPath('/\\evil'), null);
  assert.equal(moonReturnPath('/moon/../../launch'), null);
  assert.equal(moonReturnPath('/moon/%2e%2e/launch'), null);
  assert.equal(moonReturnPath('/moon/day/1?as=Ada'), '/moon/day/1');
  assert.equal(moonReturnPath('/moon/day/1?next=https://evil.example'), null);
});

test('the canon sits beside the gate and is not one of the locked rooms', () => {
  const signIn = renderToStaticMarkup(createElement(GateSignIn, { nextPath: '/launch' }));
  const launcher = renderToStaticMarkup(createElement(SuiteLauncher));
  const canon = renderToStaticMarkup(createElement(CanonAside));
  const page = readFileSync(new URL('app/gate/page.tsx', app), 'utf8');
  for (const html of [signIn, launcher, canon, page]) {
    assert.match(html, /href="\/canon"/);
  }
  for (const html of [launcher, canon, page]) {
    assert.match(html, /No sign-in/);
  }
  assert.match(signIn, /no sign-in/);
  assert.equal(LAUNCH_ROOMS.some(room => room.href === '/canon'), false);
  assert.match(signIn, /Checking this browser|Preparing sign-in|Sign in with LinkedIn/);
  assert.match(readFileSync(new URL('components/gate/GateSignIn.tsx', app), 'utf8'), /SuiteSignInButtons/);
  assert.match(readFileSync(new URL('components/ProviderButton.tsx', app), 'utf8'), /Sign in with LinkedIn|providerButtonLabel|linkedin_oidc/);
});

test('the gate reuses the suite check and does not write an age row or grant steward', () => {
  const files = [
    'middleware.ts',
    'lib/gate/policy.ts',
    'lib/gate/session.ts',
    'lib/hosts.ts',
    'app/api/gate/session/route.ts',
    'app/api/gate/oasis/route.ts',
    'app/gate/page.tsx',
    'app/oasis/page.tsx',
    'app/suite/page.tsx',
    'components/gate/GateSignIn.tsx',
  ];
  const src = files.map(file => readFileSync(new URL(file, app), 'utf8')).join('\n');
  assert.match(src, /acceptSuiteSession/);
  assert.match(readFileSync(new URL('lib/suite/accept.ts', app), 'utf8'), /fetchSuiteUser/);
  assert.match(src, /SuiteSignInButtons|prepareSuiteHref/);
  assert.equal(src.includes('age_verifications'), false);
  assert.equal(src.includes('age_assertions'), false);
  assert.doesNotMatch(src, /completeSuiteLogin|rememberSuiteSubject|readStewardGrant|email ===/);
  assert.equal(/\bproof\b/i.test(src), false);
  assert.equal(/tamper-proof/i.test(src), false);
  assert.equal(/\bSAFE\b/.test(src), false);
  assert.match(readFileSync(new URL('app/suite/page.tsx', app), 'utf8'), /\/api\/gate\/session/);
  assert.match(readFileSync(new URL('app/api/gate/oasis/route.ts', app), 'utf8'), /confirm'\) !== '18'/);
});

test('the signed-out gate shows the Steward authority card under the suite line', () => {
  const page = readFileSync(new URL('app/gate/page.tsx', app), 'utf8');
  const signIn = readFileSync(new URL('components/gate/GateSignIn.tsx', app), 'utf8');
  const layout = readFileSync(new URL('app/gate/layout.tsx', app), 'utf8');
  const css = readFileSync(new URL('app/gate/gate.css', app), 'utf8');
  const button = readFileSync(new URL('components/LinkedInButton.tsx', app), 'utf8');
  const banner = readFileSync(new URL('components/gate/MoonCycleBanner.tsx', app), 'utf8');
  const files = [page, signIn, layout, css, button, banner].join('\n');
  assert.match(page, /STEWARD AUTHORITY · SAMPLE · PENDING/);
  assert.match(page, /<GateSignIn nextPath=\{next\} providers=\{enabledAuthProviders\(\)\} \/>/);
  assert.match(page, /Skip to main content/);
  assert.match(page, /href="#main"/);
  assert.match(page, /href="\/signal-ark"/);
  assert.match(page, /href="\/moon"/);
  assert.match(page, /SIGN-IN REQUIRED/);
  assert.match(page, /800-272-3900/);
  assert.match(page, /1-844-265-2372/);
  assert.match(page, /SWAGG Consulting LLC · Grand Junction, CO/);
  assert.match(page, /BaileyOS Ω gates are proprietary to SWAGG Consulting LLC\. © 2026 SWAGG Consulting LLC\. All rights reserved\./);
  assert.equal(page.includes('SAMPLE DESIGN'), false);
  assert.equal(page.includes('NOT LIVE'), false);
  assert.match(page, /&quot;And thou shalt write them upon the posts of thy house, and on thy gates\.&quot;/);
  assert.match(page, /Deuteronomy 6:9 \(KJV\)/);
  assert.match(page, /Watch at the door/);
  assert.match(page, /&quot;And we know that all things work together for good to them that love God, to them who are the called according to his purpose\.&quot;/);
  assert.match(page, /&quot;But if the watchman see the sword come, and blow not the trumpet, and the people be not warned \.\.\. his blood will I require at the watchman’s hand\.&quot;/);
  assert.match(page, /&quot;Blow up the trumpet in the new moon, in the time appointed, on our solemn feast day\.&quot;/);
  assert.match(page, /&quot;For there are certain men crept in unawares \.\.\.&quot;/);
  assert.match(page, /The AI teaches nothing hidden\./);
  assert.match(page, /Every source is shown\./);
  assert.match(page, /Nothing moves up a tier or goes public without the Steward&apos;s say\./);
  assert.match(page, /No automatic consensus\./);
  assert.match(page, /Humans hold judgment; the Steward decides\./);
  assert.match(signIn, /SuiteSignInButtons/);
  assert.match(signIn, /signinNote/);
  assert.match(layout, /next\/font\/google/);
  assert.match(layout, /Orbitron/);
  assert.match(layout, /Inter/);
  assert.match(layout, /Crimson_Pro/);
  assert.match(css, /:focus-visible/);
  assert.match(css, /overflow-x: clip/);
  assert.match(page, /aria-hidden="true"/);
  assert.equal(/[\u2014\u2013]/.test(files), false);
  assert.equal(/\bproof\b/i.test(files), false);
  assert.equal(/tamper-proof/i.test(files), false);
  assert.equal(/\bSAFE\b/.test(files), false);
});

test('the signed-out gate is indexable and carries LinkedIn share tags', () => {
  const meta = gatePageMetadata(DEFAULT_SITE_URL);
  const page = readFileSync(new URL('app/gate/page.tsx', app), 'utf8');
  const middleware = readFileSync(new URL('middleware.ts', app), 'utf8');
  assert.equal(meta.title, GATE_TITLE);
  assert.equal(meta.description, GATE_DESCRIPTION);
  assert.deepEqual(meta.robots, { index: true, follow: true });
  assert.equal(meta.alternates?.canonical, `${DEFAULT_SITE_URL}/gate`);
  assert.equal(meta.openGraph && 'title' in meta.openGraph ? meta.openGraph.title : '', GATE_OG_TITLE);
  assert.equal(meta.openGraph && 'description' in meta.openGraph ? meta.openGraph.description : '', GATE_DESCRIPTION);
  assert.equal(meta.openGraph && 'url' in meta.openGraph ? meta.openGraph.url : '', `${DEFAULT_SITE_URL}/gate`);
  assert.equal(meta.openGraph && 'type' in meta.openGraph ? meta.openGraph.type : '', 'website');
  assert.equal(meta.openGraph && 'siteName' in meta.openGraph ? meta.openGraph.siteName : '', 'BaileyOS');
  const image = meta.openGraph && 'images' in meta.openGraph && Array.isArray(meta.openGraph.images)
    ? meta.openGraph.images[0]
    : null;
  assert.equal(image && typeof image === 'object' && 'url' in image ? image.url : '', `${DEFAULT_SITE_URL}/gate/opengraph-image`);
  assert.equal(image && typeof image === 'object' && 'width' in image ? image.width : 0, 1200);
  assert.equal(image && typeof image === 'object' && 'height' in image ? image.height : 0, 630);
  assert.match(String(image && typeof image === 'object' && 'alt' in image ? image.alt : ''), /Free for one moon cycle|free for one moon cycle/i);
  assert.match(GATE_TITLE, /free moon cycle/i);
  assert.match(GATE_DESCRIPTION, /January 1 to 28, 2027/);
  assert.equal(meta.twitter?.card, 'summary_large_image');
  assert.equal(String(meta.metadataBase), `${DEFAULT_SITE_URL}/`);
  assert.match(page, /gatePageMetadata/);
  assert.match(middleware, /path !== '\/gate'/);
  assert.match(middleware, /X-Robots-Tag/);

  const doc = robotsDocument(DEFAULT_SITE_URL);
  const rules = Array.isArray(doc.rules) ? doc.rules : [doc.rules];
  const everyone = rules.find(rule => rule?.userAgent === '*');
  const linkedin = rules.find(rule => rule?.userAgent === LINKEDIN_BOT);
  const everyoneDisallow = Array.isArray(everyone?.disallow) ? everyone.disallow : [everyone?.disallow];
  const everyoneAllow = Array.isArray(everyone?.allow) ? everyone.allow : [everyone?.allow];
  const linkedinAllow = Array.isArray(linkedin?.allow) ? linkedin.allow : [linkedin?.allow];
  const linkedinDisallow = Array.isArray(linkedin?.disallow) ? linkedin.disallow : [linkedin?.disallow];
  assert.equal(everyoneDisallow.includes('/gate'), false);
  assert.equal(everyoneAllow.includes('/gate'), true);
  assert.deepEqual(linkedinAllow, everyoneAllow);
  assert.deepEqual(linkedinDisallow, everyoneDisallow);
  for (const path of ['/suite', '/oasis', '/launch', '/data-nest/verify', '/landing-stone', '/ui-view', '/steward', '/signal-ark/steward', '/mission-control', '/living-archive', '/members', '/messages']) {
    assert.equal(everyoneDisallow.includes(path), true, path);
    assert.equal(everyoneAllow.includes(path), false, path);
  }
  assert.equal(everyoneDisallow.includes('/signal-ark'), false);
  assert.equal(everyoneAllow.includes('/signal-ark'), true);
});

test('the public gate footer shows the proprietary SWAGG Consulting line', () => {
  const page = readFileSync(new URL('app/gate/page.tsx', app), 'utf8');
  assert.match(page, /<footer>/);
  assert.match(page, /BaileyOS Ω gates are proprietary to SWAGG Consulting LLC\. © 2026 SWAGG Consulting LLC\. All rights reserved\./);
});

test('the public gate hero shows the Steward decision line under the existing tagline', () => {
  const page = readFileSync(new URL('app/gate/page.tsx', app), 'utf8');
  const title = page.indexOf('id="hero-title"');
  const tagline = page.indexOf('An operating system where AI prepares and a human steward decides. Every source is shown.');
  const line = page.indexOf('AI prepares the evidence. A named human decides. Nothing counts until the Steward says so.');
  assert.equal(title >= 0, true);
  assert.equal(tagline > title, true);
  assert.equal(line > tagline, true);
});

function requestFor(path: string, userAgent: string, extra?: { accept?: string; method?: string }) {
  const headers: Record<string, string> = { 'user-agent': userAgent };
  if (extra?.accept) headers.accept = extra.accept;
  return new NextRequest(`https://baileyos-app.vercel.app${path}`, {
    method: extra?.method ?? 'GET',
    headers,
  });
}

test('named AI crawlers are refused on public and gated paths', async () => {
  for (const userAgent of ['ClaudeBot', 'GPTBot', 'claudebot/1.0']) {
    for (const path of ['/gate', '/launch']) {
      const response = await middleware(requestFor(path, userAgent));
      assert.equal(response.status, 403, `${userAgent} ${path}`);
      assert.equal(await response.text(), AI_CRAWLER_DENY);
    }
  }
  const robotsTxt = await middleware(requestFor('/robots.txt', 'ClaudeBot'));
  assert.notEqual(robotsTxt.status, 403);
});

test('Googlebot and LinkedInBot are not blocked as AI crawlers', async () => {
  for (const userAgent of ['Googlebot', 'Bingbot', 'LinkedInBot', 'facebookexternalhit', 'Twitterbot', 'Mozilla/5.0']) {
    const gate = await middleware(requestFor('/gate', userAgent));
    assert.notEqual(gate.status, 403, userAgent);
    const launch = await middleware(requestFor('/launch', userAgent));
    assert.notEqual(launch.status, 403, userAgent);
  }
});

test('a signed-out browser opening a gated API is sent to the shared access page', async () => {
  const browserAccept = 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8';
  const cases: Array<[string, string]> = [
    ['/api/landing-stone/workspace', '/landing-stone/workspace'],
    ['/api/landing-stone/cockpit', '/landing-stone/cockpit'],
    ['/api/landing-stone/cockpit/ring', '/landing-stone/cockpit'],
    ['/api/landing-stone/corridor', '/landing-stone'],
    ['/api/landing-stone/slots', '/landing-stone'],
    ['/api/data-nest/continuity', '/data-nest'],
    ['/api/signal-ark/steward', '/signal-ark/steward'],
    ['/api/steward/report', '/steward'],
    ['/api/members', '/members'],
    ['/api/messages', '/messages'],
  ];
  for (const [path, next] of cases) {
    const response = await middleware(requestFor(path, 'Mozilla/5.0', { accept: browserAccept }));
    assert.equal(response.status, 307, path);
    const location = response.headers.get('location') || '';
    assert.match(location, new RegExp(`/gate\\?next=${encodeURIComponent(next)}$`), path);
    const body = await response.text();
    assert.equal(body.includes('corridor'), false, path);
    assert.equal(body.includes('handover'), false, path);
    assert.equal(body.includes('Sign-in required'), false, path);
  }
});

test('programmatic signed-out gated API calls still get the JSON lock', async () => {
  const paths = [
    '/api/landing-stone/workspace',
    '/api/landing-stone/corridor',
    '/api/landing-stone/slots',
    '/api/landing-stone/cockpit',
    '/api/landing-stone/cockpit/ring',
    '/api/data-nest/continuity',
    '/api/signal-ark/steward',
    '/api/steward/report',
    '/api/members',
    '/api/messages',
  ];
  for (const path of paths) {
    for (const extra of [{}, { accept: 'application/json' }, { accept: '*/*' }, { accept: 'text/html', method: 'POST' }]) {
      const response = await middleware(requestFor(path, 'Mozilla/5.0', extra));
      assert.equal(response.status, 401, `${path} ${JSON.stringify(extra)}`);
      assert.equal(response.headers.get('content-type')?.includes('application/json'), true, path);
      assert.deepEqual(await response.json(), { error: 'Sign-in required.' });
    }
  }
});

test('the shared access page names the locked room and keeps the welcome lines', () => {
  const page = readFileSync(new URL('app/gate/page.tsx', app), 'utf8');
  const signIn = readFileSync(new URL('components/gate/GateSignIn.tsx', app), 'utf8');
  const ask = readFileSync(new URL('components/gate/SeatAsk.tsx', app), 'utf8');
  assert.match(page, /is locked for now/);
  assert.match(page, /roomLabel/);
  assert.match(page, /AI prepares the evidence. A named human decides. Nothing counts until the Steward says so./);
  assert.match(page, /Your private space for notes and your own Data Nest\./);
  assert.equal(page.includes('Shared handover briefs between AI reviewers'), false);
  assert.match(page, /BaileyOS Ω gates are proprietary to SWAGG Consulting LLC/);
  assert.match(signIn, /360 Brewing/);
  assert.match(signIn, /signinNote/);
  assert.equal(signIn.includes('Google and X sign-in are not offered yet'), false);
  assert.match(ask, /Ask the Steward for a seat/);
  assert.match(ask, /Your request is with the Steward./);
  const banner = readFileSync(new URL('components/gate/MoonCycleBanner.tsx', app), 'utf8');
  const files = [page, signIn, ask, banner].join('\n');
  assert.equal(/[\u2014\u2013]/.test(files), false);
  assert.equal(/\bproof\b/i.test(files), false);
  assert.equal(/tamper-proof/i.test(files), false);
  assert.equal(/\bSAFE\b/.test(files), false);
});

test('moon visitors see public calendar copy, and signed-in moon returns skip the seat ask', () => {
  const page = readFileSync(new URL('app/gate/page.tsx', app), 'utf8');
  assert.match(page, /moonReturnPath/);
  assert.match(page, /isMoonPath\(next\)/);
  assert.match(page, /The moon calendar is open to everyone\./);
  assert.match(page, /Sign in to mark the days you showed up\./);
  assert.match(page, /is locked for now/);
  assert.match(page, /Nothing opens until the Steward says so\./);
  assert.match(page, /redirect\(moonNext \?\? next\)/);
  assert.equal(page.includes('The moon calendar is locked for now'), false);
  assert.equal(/[\u2014\u2013]/.test(page), false);
});

test('robots lists a full disallow group for each named AI crawler', () => {
  const doc = robotsDocument(DEFAULT_SITE_URL);
  const rules = Array.isArray(doc.rules) ? doc.rules : [doc.rules];
  for (const agent of AI_CRAWLER_AGENTS) {
    const rule = rules.find(entry => entry?.userAgent === agent);
    const disallow = Array.isArray(rule?.disallow) ? rule.disallow : [rule?.disallow];
    assert.equal(Boolean(rule), true, agent);
    assert.equal(disallow.includes('/'), true, agent);
  }
  const everyone = rules.find(rule => rule?.userAgent === '*');
  const linkedin = rules.find(rule => rule?.userAgent === LINKEDIN_BOT);
  const everyoneAllow = Array.isArray(everyone?.allow) ? everyone.allow : [everyone?.allow];
  const linkedinAllow = Array.isArray(linkedin?.allow) ? linkedin.allow : [linkedin?.allow];
  assert.equal(everyoneAllow.includes('/gate'), true);
  assert.equal(linkedinAllow.includes('/gate'), true);
});
