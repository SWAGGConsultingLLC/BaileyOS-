import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { handleOracle, prepareOracle } from '../oracle.ts';
import { handleOraclePassages } from './passageRoute.ts';
import {
  NO_MATCH_MESSAGE,
  applyCanonGrounding,
  canonGroundingInstructions,
  clientPassagesRejected,
  selectOraclePassages,
} from './passages.ts';

const SECRET = 'oracle-test-secret-value';
const env = { XAI_API_KEY: SECRET, GEMINI_API_KEY: SECRET, GITHUB_MODELS_TOKEN: SECRET };
const allowAll = () => true;
const EM_DASH = /\u2014|&mdash;|&#8212;/;

function postOracle(body: unknown, headers: Record<string, string> = {}) {
  return new Request('https://baileyos-app.vercel.app/api/oracle', {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: 'https://os.swaggconsulting.com', ...headers },
    body: JSON.stringify(body),
  });
}

test('relevant Canon questions return word-for-word passages with book, chapter, and verse', () => {
  const openWide = selectOraclePassages('What does Psalm 81 say about opening the mouth wide?');
  assert.equal(openWide.noMatch, false);
  assert.ok(openWide.passages.length >= 5 && openWide.passages.length <= 8);
  assert.equal(openWide.passages.some(row => row.ref === 'Psalms 81:10' && /open thy mouth wide/.test(row.text)), true);
  for (const row of openWide.passages) {
    assert.equal(row.bookName.length > 0, true);
    assert.equal(Number.isFinite(row.chapter), true);
    assert.equal(String(row.verse).length > 0, true);
    assert.match(row.ref, /:\S+$/);
    assert.equal(row.text.length > 0, true);
  }

  const jude = selectOraclePassages('Jude 1:3 contend for the faith');
  assert.equal(jude.passages.some(row => row.bookName === 'Jude' && String(row.verse) === '3'), true);
  assert.match(jude.passages.find(row => String(row.verse) === '3')?.text || '', /contend for the faith/i);

  const samuel = selectOraclePassages('1 Samuel 3:10 Speak, Lord');
  assert.equal(samuel.passages.some(row => row.bookName === '1 Samuel' && row.chapter === 3 && String(row.verse) === '10'), true);
});

test('a question with no matching Canon passage returns the no-match message', () => {
  const miss = selectOraclePassages('xyzzy plugh qwerty zxcvbnm');
  assert.equal(miss.noMatch, true);
  assert.deepEqual(miss.passages, []);
  assert.equal(miss.note, NO_MATCH_MESSAGE);
  const grounding = canonGroundingInstructions(miss);
  assert.match(grounding, /The Canon texts on hand did not return a matching passage/);
  assert.match(grounding, /Do not fall back to quoting scripture from memory/);
  assert.equal(EM_DASH.test(grounding), false);
});

test('a book with no text on hand does not invent verses from that book', () => {
  const missing = selectOraclePassages('What does Kufale say about jubilee weeks?');
  assert.equal(missing.noMatch, true);
  assert.deepEqual(missing.passages, []);
  assert.equal(missing.missingBooks.includes('Kufale (Jubilees)'), true);
  assert.match(missing.note, /no text on hand/);
  assert.match(missing.note, /did not return a matching passage/);
  assert.equal(missing.passages.some(row => /kufale|jubilee/i.test(row.bookName)), false);
});

test('client-supplied fake passages are rejected before a model is called', async () => {
  assert.equal(clientPassagesRejected({ passages: [{ ref: 'Fake 1:1', text: 'Invented line.' }] }), true);
  const prepared = prepareOracle({
    provider: 'gemini',
    ground: 'signal-ark',
    passages: [{ ref: 'Fake 1:1', text: 'Invented line that is not in the Canon.' }],
    messages: [{ role: 'user', content: 'What is Psalm 81?' }],
  });
  assert.equal(prepared.ok, false);
  if (!prepared.ok) {
    assert.equal(prepared.code, 'bad_request');
    assert.match(prepared.error, /chosen on the server/);
  }

  let called = false;
  const fetchImpl: typeof fetch = async () => { called = true; return new Response('no'); };
  const res = await handleOracle(postOracle({
    provider: 'gemini',
    ground: 'signal-ark',
    passages: [{ ref: 'Fake 1:1', text: 'Invented line that is not in the Canon.' }],
    messages: [{ role: 'user', content: 'What is Psalm 81?' }],
  }), { fetchImpl, allowImpl: allowAll, env });
  const json = await res.json();
  assert.equal(res.status, 400);
  assert.equal(json.code, 'bad_request');
  assert.equal(called, false);
  assert.equal(JSON.stringify(json).includes('Invented line'), false);

  const passagesRes = await handleOraclePassages(new Request('https://baileyos-app.vercel.app/api/signal-ark/passages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: 'https://baileyos-app.vercel.app' },
    body: JSON.stringify({
      query: 'Psalm 81',
      passages: [{ ref: 'Fake 1:1', text: 'Invented line that is not in the Canon.' }],
    }),
  }), { allowImpl: allowAll });
  assert.equal(passagesRes.status, 400);
  assert.equal(called, false);
});

test('Signal Ark oracle calls put server-chosen passages in the model instructions', async () => {
  let seen = '';
  const fetchImpl: typeof fetch = async (_url, init) => {
    seen = String(init?.body || '');
    return new Response(JSON.stringify({
      candidates: [{ content: { parts: [{ text: 'Psalms 81:10 says open thy mouth wide.' }] } }],
    }), { status: 200 });
  };
  const res = await handleOracle(postOracle({
    provider: 'gemini',
    ground: 'signal-ark',
    system: 'You are the Gemini Oracle embedded within SIGNAL ARK.',
    messages: [{ role: 'user', content: 'What does Psalm 81 say about opening the mouth wide?' }],
  }), { fetchImpl, allowImpl: allowAll, env });
  const json = await res.json();
  assert.equal(res.status, 200);
  assert.equal(Array.isArray(json.passages), true);
  assert.equal(json.passages.some((row: { ref: string }) => row.ref === 'Psalms 81:10'), true);
  assert.match(seen, /ONLY scripture you may quote/);
  assert.match(seen, /open thy mouth wide/);
  assert.match(seen, /Psalms 81:10/);
  assert.equal(seen.includes('Invented line'), false);
});

test('Landing Stone and Data Nest oracle calls stay ungrounded', async () => {
  let seen = '';
  const fetchImpl: typeof fetch = async (_url, init) => {
    seen = String(init?.body || '');
    return new Response(JSON.stringify({ choices: [{ message: { content: 'Turn recorded.' } }] }), { status: 200 });
  };
  const res = await handleOracle(postOracle({
    provider: 'grok',
    system: 'You are Slot A in the Landing Stone drill.',
    messages: [{ role: 'user', content: 'State the corridor status.' }],
  }), { fetchImpl, allowImpl: allowAll, env });
  const json = await res.json();
  assert.equal(res.status, 200);
  assert.equal(json.passages, undefined);
  assert.equal(seen.includes('ONLY scripture you may quote'), false);
});

test('no-match grounding tells the model to say the Canon texts did not match', () => {
  const miss = selectOraclePassages('xyzzy plugh qwerty zxcvbnm');
  const grounded = applyCanonGrounding('SIGNAL ARK role only.', miss);
  assert.match(grounded, /The Canon texts on hand did not return a matching passage/);
  assert.match(grounded, /Never invent a verse/);
  assert.match(grounded, /Quote word for word/);
});

test('Signal Ark page shows the sources list and still keeps share search', () => {
  const html = readFileSync(new URL('../../../signal-ark/index.html', import.meta.url), 'utf8');
  const copy = readFileSync(new URL('../../data/signal-ark/page.html', import.meta.url), 'utf8');
  assert.equal(copy, html);
  assert.match(html, /CANON PASSAGES USED/);
  assert.match(html, /ground:'signal-ark'/);
  assert.match(html, /\/api\/signal-ark\/passages/);
  assert.match(html, /ARK_LAST_CANON_SEARCH/);
  assert.match(html, /Share my search too|rememberOraclePassages/);
  assert.match(html, /Search the web/);
  assert.equal(html.includes('web_search'), false);
  assert.equal(/\bproof\b/.test(html), false);
});
