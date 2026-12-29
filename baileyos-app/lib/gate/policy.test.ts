import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { test } from 'node:test';
import { CanonAside } from '../../components/gate/CanonAside.tsx';
import { GateSignIn } from '../../components/gate/GateSignIn.tsx';
import { SuiteLauncher } from '../../components/gate/SuiteLauncher.tsx';
import { LAUNCH_ROOMS, gateKind, gateOutcome, redirectUrl, safeNextPath } from './policy.ts';

const app = new URL('../../', import.meta.url);

function outcome(pathname: string, hasSession: boolean, oasisMatches = false) {
  return gateOutcome({ pathname, hasSession, oasisMatches });
}

test('signed-out visitors to gated rooms are sent to /gate, and open rooms stay open', () => {
  for (const path of ['/data-nest', '/data-nest/verify', '/landing-stone', '/landing-stone/', '/landing-stone/workspace', '/landing-stone/cockpit', '/landing-stone/prototype', '/landing-stone/type-check', '/landing-stone/index.html', '/landing-stone/prototype.html', '/ui-view', '/steward', '/signal-ark', '/launch', '/oasis']) {
    const result = outcome(path, false);
    assert.equal(result.action, 'redirect', path);
    if (result.action === 'redirect') assert.match(result.location, /^\/gate\?next=/);
  }
  for (const path of ['/api/data-nest/continuity', '/api/data-nest/consensus', '/api/landing-stone/slots', '/api/landing-stone/cockpit', '/api/landing-stone/corridor', '/api/landing-stone/workspace', '/api/steward/report', '/api/signal-ark/reveal', '/api/signal-ark/steward']) {
    assert.deepEqual(outcome(path, false), { action: 'unauthorized', noindex: true });
  }
  for (const path of ['/', '/canon', '/canon/', '/suite', '/suite/', '/brewing', '/brew/q/001', '/brew/q/001/vote', '/brew/mission', '/api/brew/q/001/vote', '/api/suite', '/api/gate/session', '/api/place', '/api/placements', '/api/oracle', '/ark', '/mission-control/ark-dashboard', '/age-gate', '/drone']) {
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
  assert.equal(outcome('/data-nest', true, false).action, 'allow');
  assert.equal(outcome('/signal-ark', true, false).action, 'allow');
  assert.equal(outcome('/api/data-nest/continuity', true, false).action, 'allow');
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

test('the canon sits beside the gate and is not one of the locked rooms', () => {
  const signIn = renderToStaticMarkup(createElement(GateSignIn, { nextPath: '/launch' }));
  const launcher = renderToStaticMarkup(createElement(SuiteLauncher));
  const canon = renderToStaticMarkup(createElement(CanonAside));
  for (const html of [signIn, launcher, canon]) {
    assert.match(html, /href="\/canon"/);
    assert.match(html, /No sign-in/);
  }
  assert.equal(LAUNCH_ROOMS.some(room => room.href === '/canon'), false);
  assert.match(signIn, /Continue with LinkedIn|Preparing LinkedIn sign-in/);
  assert.match(signIn, /md:grid-cols-\[minmax\(0,1fr\)_16rem\]/);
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
  assert.match(src, /prepareSuiteHref/);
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
  const suiteLine = 'One sign-in covers the suite. The 81 Canon stays open beside it.';
  const authority = page.indexOf('STEWARD AUTHORITY · SAMPLE · PENDING');
  assert.ok(page.indexOf(suiteLine) < authority);
  assert.ok(authority < page.indexOf('<GateSignIn'));
  assert.match(page, /rounded-2xl border border-\[#C9943A\]\/50 p-4/);
  assert.match(page, /Deuteronomy 6:9 \(KJV\): &quot;And thou shalt write them upon the posts of thy house, and on thy gates\.&quot;/);
  assert.match(page, /Watch at the door/);
  assert.match(page, /Romans 8:28: &quot;And we know that all things work together for good to them that love God, to them who are the called according to his purpose\.&quot;/);
  assert.match(page, /Ezekiel 33:6: &quot;But if the watchman see the sword come, and blow not the trumpet, and the people be not warned \.\.\. his blood will I require at the watchman’s hand\.&quot;/);
  assert.match(page, /Psalm 81:3: &quot;Blow up the trumpet in the new moon, in the time appointed, on our solemn feast day\.&quot;/);
  assert.match(page, /Jude 1:4: &quot;For there are certain men crept in unawares \.\.\.&quot;/);
  assert.match(page, /1\. The AI teaches nothing hidden\./);
  assert.match(page, /2\. Every source is shown\./);
  assert.match(page, /3\. Nothing moves up a tier or goes public without the Steward&apos;s say\./);
  assert.match(page, /4\. No automatic consensus\./);
  assert.match(page, /5\. Humans hold judgment; the Steward decides\./);
  assert.equal(/[—–]/.test(page), false);
});
