import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { test } from 'node:test';
import { StewardPanel, type PanelReport } from '../../components/signal-ark/StewardPanel.tsx';
import { stewardDepthAccess } from './access.ts';
import { cleanLayerInput, mergeLayers, NOT_CONNECTED_NOTE } from './layers.ts';
import { withDepth } from './pageHtml.ts';
import { DEFAULT_LAYERS, revealAtDepth } from './reveal.ts';
import { homeBook, readVerse, scanCanon, type CanonScan } from './scan.ts';

const app = new URL('../../', import.meta.url);
const canonRoot = new URL('../../../canon/', import.meta.url);

test('the inquiry index matches a fresh read of the 81 Canon', () => {
  const scanned = scanCanon(canonRoot.pathname);
  const saved = JSON.parse(readFileSync(new URL('../../data/signal-ark/inquiry-index.json', import.meta.url), 'utf8')) as CanonScan;
  assert.deepEqual(saved, scanned);
  const count = (name: string) => scanned.hits.filter(hit => hit.names.includes(name as 'Enoch')).length;
  assert.equal(scanned.hits.length, 442);
  assert.equal(count('Enoch'), 50);
  assert.equal(count('Jacob'), 372);
  assert.equal(count('Ezekiel'), 3);
  assert.equal(count('Jonah'), 17);
  assert.equal(scanned.hits.filter(hit => hit.names.length > 1).length, 0);
  assert.equal(scanned.books.length, 81);
  const henok = homeBook('Enoch', scanned.books);
  assert.equal(henok?.n, 14);
  assert.equal(henok?.hasText, true);
  assert.deepEqual(readVerse({ n: '14a', t: 'A lettered Charles verse.' }, 0), { verse: '14a', text: 'A lettered Charles verse.' });
  const enoch = JSON.parse(readFileSync(new URL('../../../canon/texts/14.json', import.meta.url), 'utf8')) as { parts: { chapters: unknown[][] }[] };
  const labels = enoch.parts[0].chapters.flat().map((verse, index) => readVerse(verse, index)?.verse);
  assert.equal(labels.includes('14a'), true);
  assert.equal(homeBook('Jacob', scanned.books), null);
  assert.equal(homeBook('Jonah', scanned.books)?.hasText, true);
  assert.equal(homeBook('Ezekiel', scanned.books)?.n, 32);
});

test('depth shows more canon evidence as the visitor goes further, and nothing invented', () => {
  const scan = scanCanon(canonRoot.pathname);
  const surface = revealAtDepth(scan, 'surface');
  assert.deepEqual(surface.reached, ['surface']);
  assert.equal(surface.ties, null);
  for (const inquiry of surface.inquiries) {
    assert.equal(inquiry.group, 'Inhabitation');
    assert.equal(inquiry.lines, undefined);
    assert.equal(inquiry.excerpts, undefined);
  }
  assert.equal(surface.inquiries.find(item => item.name === 'Enoch')?.home?.hasText, true);
  assert.equal(surface.inquiries.find(item => item.name === 'Jacob')?.home, null);

  const opened = revealAtDepth(scan, 'opened');
  assert.equal(opened.inquiries.find(item => item.name === 'Jonah')?.lines, 17);
  assert.equal(opened.inquiries.find(item => item.name === 'Jonah')?.excerpts, undefined);
  assert.equal(opened.ties, null);

  const canon = revealAtDepth(scan, 'canon');
  const jonah = canon.inquiries.find(item => item.name === 'Jonah');
  assert.equal(jonah?.excerptTotal, 17);
  assert.equal(jonah?.excerpts?.length, 2);
  assert.match(jonah?.excerpts?.[0].text || '', /Jonah/);

  const tied = revealAtDepth(scan, 'tied');
  assert.equal(tied.ties?.sameLine, 0);
  assert.match(tied.ties?.sameLineNote || '', /No line in the texts on hand/);
  const sirach = tied.ties?.books.find(book => book.name === 'Sirach');
  assert.deepEqual(sirach?.names, ['Enoch', 'Jacob', 'Ezekiel']);
  assert.equal(tied.archive.connected, false);
  assert.match(tied.archive.note, /not connected/);
});

test('a layer that is off does not add its evidence', () => {
  const scan = scanCanon(canonRoot.pathname);
  const layers = DEFAULT_LAYERS.map(layer => layer.id === 'canon' ? { ...layer, enabled: false } : layer);
  const reveal = revealAtDepth(scan, 'tied', layers);
  assert.equal(reveal.reached.includes('canon'), false);
  assert.equal(reveal.inquiries[0].excerpts, undefined);
  assert.ok(reveal.ties);
  assert.equal(reveal.off.some(layer => layer.id === 'canon'), true);
  const none = revealAtDepth(scan, 'surface', DEFAULT_LAYERS.map(layer => ({ ...layer, enabled: false })));
  assert.deepEqual(none.inquiries, []);
});

test('layer input is rejected unless it is the four known layers', () => {
  assert.equal(cleanLayerInput(null), null);
  assert.equal(cleanLayerInput({ layers: [{ id: 'Brittany', enabled: true, reveals: 'no' }] }), null);
  const accepted = cleanLayerInput({ layers: DEFAULT_LAYERS });
  assert.equal(accepted?.length, 4);
  assert.deepEqual(mergeLayers([]).layers.map(layer => layer.id), ['surface', 'opened', 'canon', 'tied']);
  assert.equal(mergeLayers('missing').connected, false);
  assert.match(NOT_CONNECTED_NOTE, /Nothing was saved/);
});

test('Brittany and Artem are not stewards by name', () => {
  assert.equal(stewardDepthAccess(null, null).status, 401);
  assert.equal(stewardDepthAccess('Brittany', null).status, 403);
  assert.equal(stewardDepthAccess('Artem', { subjectId: 'Artem', revokedAt: null }).status, 403);
  assert.deepEqual(
    stewardDepthAccess('11111111-1111-4111-8111-111111111111', { subjectId: '11111111-1111-4111-8111-111111111111', revokedAt: null }),
    { ok: true },
  );
});

test('the public Signal Ark sign-in opens the suite gate and does not keep a page password login', () => {
  const html = readFileSync(new URL('../../../signal-ark/index.html', import.meta.url), 'utf8');
  assert.match(html, /https:\/\/baileyos-app\.vercel\.app\/gate\?next=\/signal-ark(?!\/)/);
  assert.match(html, /https:\/\/baileyos-app\.vercel\.app\/gate\?next=\/signal-ark\/steward/);
  assert.match(html, /id="auth-linkedin" href="https:\/\/baileyos-app\.vercel\.app\/gate\?next=\/signal-ark">Continue with LinkedIn/);
  assert.equal(html.includes('SIGN IN TO ARK'), false);
  assert.equal(html.includes('function signIn'), false);
  assert.match(html, /SIGN IN AS OWNER \/ STEWARD/);
  assert.match(html, /id="ark-locked"/);
  assert.match(html, /<h4>opened<\/h4>/);
  assert.match(html, /<h4>canon<\/h4>/);
  assert.match(html, /<h4>tied<\/h4>/);
  assert.match(html, /Sign in to view/);
  assert.equal(html.includes('Sign in to light'), false);
  assert.match(html, /Next in the corridor: Landing Stone/);
  assert.equal(html.includes('/api/signal-ark/steward'), false);
  assert.equal(html.includes('/api/signal-ark/reveal'), false);
  assert.match(html, /\/api\/signal-ark\/dashboard/);
  assert.match(html, /Signed in as /);
  assert.match(html, /this account is not a steward/);
  assert.match(html, /refreshDashboard/);
  assert.match(html, /\/api\/signal-ark\/passages/);
  assert.equal(html.includes('id="auth-email"'), false);
  assert.equal(html.includes('id="auth-pass"'), false);
  assert.equal(html.includes('auth-email'), false);
  assert.equal(html.includes('auth-pass'), false);
  assert.equal(html.includes('signInWithPassword'), false);
  assert.equal(html.includes('get_user_role'), false);
  assert.equal(html.includes('supabase-js'), false);
  assert.equal(html.includes('aklxxrmytplbrjqunkpg'), false);
  assert.equal(html.includes('sb_publishable'), false);
  assert.equal(html.includes('email ==='), false);
  assert.equal(/\bproof\b/.test(html), false);
});

test('Signal Ark keeps its page and only appends the depth script', () => {
  const original = readFileSync(new URL('../../../signal-ark/index.html', import.meta.url), 'utf8');
  const copy = readFileSync(new URL('../../data/signal-ark/page.html', import.meta.url), 'utf8');
  const client = readFileSync(new URL('./client.js', import.meta.url), 'utf8');
  assert.equal(copy, original);
  const served = withDepth(copy, client);
  assert.match(served, /OPEN THE ARK/);
  assert.match(served, /#puzzle-box-screen\{position:fixed/);
  assert.match(served, /host\.id = 'ark-depth'/);
  assert.match(original, /ARK_LAST_CANON_SEARCH/);
  assert.equal(served.includes('age_verifications'), false);
  assert.equal(served.includes('age_assertions'), false);
  assert.match(client, /\/api\/signal-ark\/reveal\?depth=/);
  assert.match(client, /getElementById\('ark-locked'\)/);
  assert.doesNotMatch(client, /\bproof\b|tamper-proof|\bSAFE\b/);
  const extra = withDepth('<style>#puzzle-box-screen{position:fixed}</style><body></body>', 'var x = 1;');
  assert.match(extra, /#puzzle-box-screen\{position:fixed\}/);
  assert.match(extra, /<script>var x = 1;<\/script><\/body>/);
});

test('the steward panel reads the server grant and does not grant by name or email', () => {
  const route = readFileSync(new URL('../../app/api/signal-ark/steward/route.ts', import.meta.url), 'utf8');
  const page = readFileSync(new URL('../../app/signal-ark/steward/page.tsx', import.meta.url), 'utf8');
  const htmlRoute = readFileSync(new URL('../../app/signal-ark/route.ts', import.meta.url), 'utf8');
  const migration = readFileSync(new URL('../../supabase/migrations/20261215163125_signal_ark_depth_layers.sql', import.meta.url), 'utf8');
  assert.match(route, /stewardDepthAccess/);
  assert.match(route, /readStewardGrant/);
  assert.match(page, /Steward only/);
  assert.doesNotMatch(route, /email ===|user_metadata|Brittany|Artem/);
  assert.doesNotMatch(page, /email ===|user_metadata|Brittany|Artem/);
  assert.equal(route.includes('age_verifications'), false);
  assert.equal(route.includes('age_assertions'), false);
  assert.doesNotMatch(htmlRoute, /readStewardGrant|email ===/);
  assert.match(migration, /NOT APPLIED/);
  assert.match(migration, /28 days/);
  assert.doesNotMatch(migration, /subject_id|email|age_verifications|age_assertions/);
  assert.equal(/\bproof\b|tamper-proof|\bSAFE\b/.test(route + page + migration), false);
  const canon = readFileSync(new URL('../../app/canon/route.ts', import.meta.url), 'utf8');
  assert.match(canon, /https:\/\/os\.swaggconsulting\.com\/canon\//);
});

test('the panel shows real inquiry evidence and the not-connected archive', () => {
  const scan = scanCanon(canonRoot.pathname);
  const reveal = revealAtDepth(scan, 'tied');
  const report: PanelReport = {
    connected: false,
    migration: '20261215163125_signal_ark_depth_layers.sql',
    notice: NOT_CONNECTED_NOTE,
    places: { surface: 'Four Signals, after the ark is open', opened: 'Dashboard', canon: '81 Canon tab', tied: 'AI Agents tab' },
    layers: DEFAULT_LAYERS.map(layer => ({ ...layer })),
    inquiries: reveal.inquiries,
    ties: reveal.ties,
    archive: reveal.archive,
    retention: 'Rows older than 28 days are removed.',
  };
  const html = renderToStaticMarkup(createElement(StewardPanel, {
    message: '',
    report,
    draft: report.layers,
    onDraft: () => undefined,
    onSave: () => undefined,
    saving: false,
  }));
  assert.match(html, /Steward depth/);
  assert.match(html, /A name does not grant it/);
  assert.match(html, /Nothing was saved/);
  assert.match(html, /Enoch/);
  assert.match(html, /372 lines/);
  assert.match(html, /Sirach/);
  assert.match(html, /not connected/);
  assert.match(html, /20261215163125_signal_ark_depth_layers\.sql/);
  assert.doesNotMatch(html, /\bproof\b|tamper-proof|\bSAFE\b/);
  const denied = renderToStaticMarkup(createElement(StewardPanel, {
    message: 'Steward only',
    report: null,
    draft: [],
    onDraft: () => undefined,
    onSave: () => undefined,
    saving: false,
  }));
  assert.match(denied, /Steward only/);
  assert.doesNotMatch(denied, /372 lines/);
});
