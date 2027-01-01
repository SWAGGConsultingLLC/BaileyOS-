import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { NextRequest } from 'next/server';
import { middleware } from '../../middleware.ts';
import { gateKind, gateOutcome, roomLabel, safeNextPath } from '../gate/policy.ts';
import { sitemapEntries } from '../seo/sitemap.ts';
import { DEFAULT_SITE_URL } from '../seo/site.ts';
import { ROBOTS_DISALLOW } from '../seo/routes.ts';
import { ageGatePassed } from './agePass.ts';
import { signAgeGateToken } from '../age-gate/token.ts';
import { RESTORED_PAGE_FILES, RESTORED_PAGE_PATHS, isRestoredPage } from './catalog.ts';
import { renderRestoredBody, restoredContentDocument, restoredLockDocument } from './render.ts';

process.env.PLACEMENT_SECRET = '0123456789abcdef0123456789abcdef';

const app = new URL('../../', import.meta.url);
const BANNED = /\bproof\b|tamper-proof|\bSAFE\b/i;
const EM_DASH = /[\u2014\u2013]/;

function sourceFor(path: (typeof RESTORED_PAGE_PATHS)[number]): string {
  return readFileSync(new URL(`data/restored-pages/${RESTORED_PAGE_FILES[path]}`, app), 'utf8');
}

function requestFor(path: string, extra?: { accept?: string; cookie?: string }) {
  const headers: Record<string, string> = { 'user-agent': 'Mozilla/5.0' };
  if (extra?.accept) headers.accept = extra.accept;
  if (extra?.cookie) headers.cookie = extra.cookie;
  return new NextRequest(`https://baileyos-app.vercel.app${path}`, { method: 'GET', headers });
}

test('restored pages are the pre-lock docs, README, and schema copies', () => {
  assert.deepEqual([...RESTORED_PAGE_PATHS], [
    '/README.md',
    '/docs/AG-ISOLATION-001.md',
    '/docs/one-roof/ENTER-DOMAIN.md',
    '/docs/one-roof/PAGES-LOCK.md',
    '/supabase/schema.sql',
    '/mission-control/README.md',
  ]);
  for (const path of RESTORED_PAGE_PATHS) {
    const source = sourceFor(path);
    assert.equal(source.length > 40, true, path);
    assert.equal(EM_DASH.test(source), false, path);
    assert.equal(BANNED.test(source), false, path);
    assert.equal(isRestoredPage(path), true, path);
    assert.equal(gateKind(path), 'session', path);
    assert.equal(roomLabel(path), 'BaileyOS docs', path);
    assert.equal(safeNextPath(path), path, path);
  }
  assert.match(sourceFor('/README.md'), /BaileyOS/);
  assert.match(sourceFor('/docs/AG-ISOLATION-001.md'), /AG-ISOLATION-001/);
  assert.match(sourceFor('/supabase/schema.sql'), /canon_reads/);
  assert.match(sourceFor('/docs/one-roof/PAGES-LOCK.md'), /GitHub Pages still has no lock/);
});

test('gated restored pages stay out of the sitemap and are disallowed in robots', () => {
  const urls = sitemapEntries([], DEFAULT_SITE_URL).map(entry => entry.url);
  for (const path of RESTORED_PAGE_PATHS) {
    assert.equal(urls.includes(`${DEFAULT_SITE_URL}${path}`), false, path);
  }
  assert.equal(ROBOTS_DISALLOW.includes('/README.md'), true);
  assert.equal(ROBOTS_DISALLOW.includes('/docs'), true);
  assert.equal(ROBOTS_DISALLOW.includes('/supabase'), true);
});

test('the lock shell never includes the restored document body', () => {
  const lock = restoredLockDocument('/README.md', 'BaileyOS README');
  const content = restoredContentDocument('/README.md', 'BaileyOS README', sourceFor('/README.md'), 'markdown');
  assert.match(lock, /Age Gate and LinkedIn sign-in/);
  assert.equal(lock.includes('operation Red Robin'), false);
  assert.match(content, /operation Red Robin/);
  assert.match(content, /noindex/);
  assert.match(content, /overflow-wrap: anywhere/);
  assert.equal(EM_DASH.test(lock + content), false);
  assert.equal(BANNED.test(lock), false);
  assert.match(renderRestoredBody('# Title\n\nHello', 'markdown'), /<h1>Title<\/h1>/);
});

test('the existing Witness Log is the age-pass check', () => {
  assert.equal(ageGatePassed([]), false);
  assert.equal(ageGatePassed([{
    id: 'w1',
    recordedAt: 1,
    expiresAt: 2,
    action: 'hold',
    verificationValidity: 'Pass',
    credentialTrust: 'Untrusted',
    operationalAssurance: 'Requires steward review',
    failClosed: true,
    authority: 'steward-logged',
    mode: 'online',
  }]), false);
});

test('a signed-out browser without the age cookie gets the lock shell, never the raw page', async () => {
  const browserAccept = 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8';
  for (const path of RESTORED_PAGE_PATHS) {
    const response = await middleware(requestFor(path, { accept: browserAccept }));
    assert.equal(response.status, 200, path);
    assert.equal(response.headers.get('x-robots-tag')?.includes('noindex'), true, path);
    const body = await response.text();
    assert.equal(body.includes('operation Red Robin'), false, path);
    assert.equal(body.includes('canon_reads'), false, path);
  }
});

test('a hand-set open cookie is refused, and a signed visitor token still needs sign-in', async () => {
  const browserAccept = 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8';
  const visitor = await signAgeGateToken({ kind: 'visitor' });
  assert.ok(visitor);
  for (const path of RESTORED_PAGE_PATHS) {
    const plain = await middleware(requestFor(path, { accept: browserAccept, cookie: 'baileyos_age_gate=open' }));
    assert.equal(plain.status, 200, path);
    assert.equal((await plain.text()).includes('operation Red Robin'), false, path);
    const browser = await middleware(requestFor(path, { accept: browserAccept, cookie: `baileyos_age_gate=${visitor}` }));
    assert.equal(browser.status, 307, path);
    const location = browser.headers.get('location') || '';
    assert.match(location, new RegExp(`/gate\\?next=${encodeURIComponent(path)}$`), path);
    const json = await middleware(requestFor(path, { accept: 'application/json', cookie: `baileyos_age_gate=${visitor}` }));
    assert.equal(json.status, 401, path);
    assert.deepEqual(await json.json(), { error: 'Sign-in required.' });
    const unsignedJson = await middleware(requestFor(path, { accept: 'application/json' }));
    assert.equal(unsignedJson.status, 401, path);
    assert.deepEqual(await unsignedJson.json(), { error: 'Sign-in required.' });
  }
  assert.equal(gateOutcome({ pathname: '/README.md', hasSession: false, oasisMatches: false }).action, 'redirect');
});

test('the restored-page lock does not write an age row', () => {
  const files = [
    'middleware.ts',
    'lib/gate/policy.ts',
    'lib/restored-pages/agePass.ts',
    'lib/restored-pages/serve.ts',
    'lib/restored-pages/render.ts',
    'components/age-gate/AgeGateApp.tsx',
    'app/age-gate/page.tsx',
  ];
  const src = files.map(file => readFileSync(new URL(file, app), 'utf8')).join('\n');
  assert.equal(src.includes('age_verifications'), false);
  assert.equal(src.includes('age_assertions'), false);
  assert.match(readFileSync(new URL('components/age-gate/AgeGateApp.tsx', app), 'utf8'), /appendWitnessEntry/);
  assert.equal(readFileSync(new URL('lib/restored-pages/render.ts', app), 'utf8').includes("document.cookie = 'baileyos_age_gate=open"), false);
  assert.match(readFileSync(new URL('components/age-gate/AgeGateApp.tsx', app), 'utf8'), /\/api\/age-gate\/override/);
});
