import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { canonGroundingInstructions, selectOraclePassages } from './passages.ts';
import {
  DUCKDUCKGO_SEARCH,
  GOOGLE_SEARCH,
  WEB_SEARCH_LABEL,
  WEB_SEARCH_NOTE,
  WEB_SEARCH_QUERY_LIMIT,
  clipWebSearchQuery,
  duckDuckGoSearchUrl,
  googleSearchUrl,
  webSearchVisible,
} from './webSearch.ts';

const EM_DASH = /\u2014|&mdash;|&#8212;/;

test('web search URLs encode the visitor question and default to DuckDuckGo', () => {
  const query = 'open thy mouth wide & fill it?';
  const duck = duckDuckGoSearchUrl(query);
  const google = googleSearchUrl(query);
  assert.equal(duck, DUCKDUCKGO_SEARCH + encodeURIComponent(query));
  assert.equal(google, GOOGLE_SEARCH + encodeURIComponent(query));
  assert.match(duck || '', /^https:\/\/duckduckgo\.com\/\?q=/);
  assert.match(google || '', /^https:\/\/www\.google\.com\/search\?q=/);
  assert.equal((duck || '').includes('open thy mouth wide'), false);
  assert.equal((duck || '').includes('%26'), true);
  assert.equal((duck || '').includes('%3F'), true);
  assert.equal((duck || '').includes('utm_'), false);
  assert.equal((google || '').includes('utm_'), false);
});

test('a long question is trimmed to a sane length before the URL is built', () => {
  const long = ('Psalm 81 open wide ' + 'word '.repeat(80)).trim();
  assert.equal(long.length > WEB_SEARCH_QUERY_LIMIT, true);
  const clipped = clipWebSearchQuery(long);
  assert.equal(clipped.length <= WEB_SEARCH_QUERY_LIMIT, true);
  assert.equal(clipped.length > 40, true);
  assert.equal(clipped.startsWith('Psalm 81 open wide'), true);
  const duck = duckDuckGoSearchUrl(long);
  assert.equal(duck, DUCKDUCKGO_SEARCH + encodeURIComponent(clipped));
  assert.equal(decodeURIComponent((duck || '').slice(DUCKDUCKGO_SEARCH.length)), clipped);
});

test('an empty question hides the web search option', () => {
  assert.equal(webSearchVisible(''), false);
  assert.equal(webSearchVisible('   '), false);
  assert.equal(webSearchVisible(null), false);
  assert.equal(clipWebSearchQuery('\n\t'), '');
  assert.equal(duckDuckGoSearchUrl(''), null);
  assert.equal(googleSearchUrl('  '), null);
  assert.equal(webSearchVisible('Psalm 81'), true);
});

test('Signal Ark page offers optional web search under Canon sources and keeps share', () => {
  const html = readFileSync(new URL('../../../signal-ark/index.html', import.meta.url), 'utf8');
  const copy = readFileSync(new URL('../../data/signal-ark/page.html', import.meta.url), 'utf8');
  assert.equal(copy, html);
  assert.match(html, /CANON PASSAGES USED/);
  assert.match(html, new RegExp(WEB_SEARCH_LABEL));
  assert.match(html, new RegExp(WEB_SEARCH_NOTE.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.match(html, /https:\/\/duckduckgo\.com\/\?q=/);
  assert.match(html, /https:\/\/www\.google\.com\/search\?q=/);
  assert.match(html, /target="_blank" rel="noopener noreferrer">DuckDuckGo/);
  assert.match(html, /target="_blank" rel="noopener noreferrer">Google/);
  assert.match(html, /toggleOracleWebSearch/);
  assert.match(html, /clipOracleWebQuery/);
  assert.match(html, /query: msg/);
  assert.match(html, /Share my search too|rememberOraclePassages/);
  assert.match(html, /ground:'signal-ark'/);
  assert.equal(html.includes('/api/signal-ark/web'), false);
  assert.equal(html.includes('web_search'), false);
  assert.equal(/\bproof\b/.test(html), false);
  assert.equal(EM_DASH.test(WEB_SEARCH_LABEL + WEB_SEARCH_NOTE), false);
});

test('Canon grounding still tells the model not to use web search', () => {
  const selection = selectOraclePassages('What does Psalm 81 say about opening the mouth wide?');
  const grounding = canonGroundingInstructions(selection);
  assert.match(grounding, /Do not use web search/);
  assert.match(grounding, /ONLY scripture you may quote/);
  assert.equal(grounding.includes('duckduckgo.com'), false);
  assert.equal(grounding.includes('google.com/search'), false);
});
