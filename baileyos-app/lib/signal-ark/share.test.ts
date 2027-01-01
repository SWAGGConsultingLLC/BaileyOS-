import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { SIGNAL_ARK_DESCRIPTION, SIGNAL_ARK_PAGE_DESCRIPTION, SIGNAL_ARK_PAGE_TITLE, SIGNAL_ARK_TITLE } from '../seo/copy.ts';
import { DEFAULT_SITE_URL } from '../seo/site.ts';
import { signalArkDocument } from './pageHtml.ts';
import {
  applySignalArkShareTags,
  booksCited,
  buildShareMessage,
  decodeSharedSearchToken,
  defaultShareMessage,
  encodeEmailBody,
  encodeSharedSearchToken,
  xShareLength,
  searchShareMessage,
  selectSharePassages,
  xShareText,
  publicShareUrl,
  quotedSearch,
  sanitizeCanonSearch,
  sharedSearchDescription,
  sharedSearchDocument,
  sharedSearchMetaDescription,
  sharedSearchMetaTitle,
  sharedSearchTitle,
  shareTargets,
  shouldUseNativeShare,
  signalArkShareTags,
} from './share.ts';
import {
  handleShareVisit,
  parseShareVisitBody,
  type ShareVisitStore,
} from './shareVisit.ts';

const ROOT = new URL('../../', import.meta.url);
const CANON = new URL('../../../canon/', import.meta.url);
const EM_DASH = /\u2014|&mdash;|&#8212;/;

function read(rel: string): string {
  return readFileSync(new URL(rel, ROOT), 'utf8');
}

const SAMPLE = {
  query: 'open wide',
  results: [
    { ref: 'Psalms 81:10', text: 'I am the LORD thy God, which brought thee out of the land of Egypt: open thy mouth wide, and I will fill it.' },
    { ref: 'Jude 1', text: 'Jude, the servant of Jesus Christ.' },
  ],
};

test('share stays on the public Ark URL and never names the steward page', () => {
  assert.equal(publicShareUrl('/signal-ark'), `${DEFAULT_SITE_URL}/signal-ark`);
  assert.equal(publicShareUrl('/signal-ark/steward'), `${DEFAULT_SITE_URL}/signal-ark`);
  assert.equal(publicShareUrl('/signal-ark?q=secret'), `${DEFAULT_SITE_URL}/signal-ark`);
  assert.equal(publicShareUrl('/steward'), `${DEFAULT_SITE_URL}/signal-ark`);
});

test('default share message is the Ark link plus BaileyOS home, with no search text', () => {
  const message = defaultShareMessage();
  assert.match(message, /https:\/\/baileyos-app\.vercel\.app\/signal-ark\?from=share/);
  assert.match(message, /https:\/\/os\.swaggconsulting\.com/);
  assert.match(message, /BaileyOS home, the free 81 Canon: https:\/\/os\.swaggconsulting\.com/);
  assert.match(message, /Signal Ark: https:\/\/baileyos-app\.vercel\.app\/signal-ark\?from=share/);
  assert.equal(message.includes('open wide'), false);
  assert.equal(EM_DASH.test(message), false);
});

test('opt-in search share uses a read-only public link and quoted Canon passages', () => {
  const token = encodeSharedSearchToken(SAMPLE);
  assert.ok(token);
  const decoded = decodeSharedSearchToken(token!);
  assert.equal(decoded?.query, 'open wide');
  const quoted = quotedSearch(decoded!, CANON.pathname);
  assert.match(quoted.results[0].text, /open thy mouth wide/);
  const message = buildShareMessage({ includeSearch: true, search: SAMPLE, token });
  assert.match(message, /^Signal Ark search: open wide\n\n/);
  assert.match(message, /Psalms 81:10 "I am the LORD thy God, which brought thee out of the land of Egypt: open thy mouth wide, and I will fill it\."/);
  assert.match(message, /\n\nSee the full search: https:\/\/baileyos-app\.vercel\.app\/signal-ark\/s\//);
  assert.match(message, /\nSignal Ark: https:\/\/baileyos-app\.vercel\.app\/signal-ark\?from=share\n/);
  assert.match(message, /BaileyOS home, the free 81 Canon: https:\/\/os\.swaggconsulting\.com$/);
  assert.equal(message.includes('Search: open wide'), false);
  assert.equal(message.includes('steward'), false);
  const edited = buildShareMessage({ includeSearch: true, search: SAMPLE, edited: 'Edited preview only' });
  assert.equal(edited, 'Edited preview only');
  const off = buildShareMessage({ includeSearch: false, search: SAMPLE });
  assert.equal(off.includes('open wide'), false);
});

test('search share rejects steward, account, and empty payloads', () => {
  assert.equal(sanitizeCanonSearch({ query: 'steward notes', results: SAMPLE.results }), null);
  assert.equal(sanitizeCanonSearch({ query: 'open wide', results: [] }), null);
  assert.equal(decodeSharedSearchToken('not+valid'), null);
  assert.deepEqual(booksCited(SAMPLE), ['Psalms', 'Jude']);
  assert.match(sharedSearchTitle(SAMPLE), /open wide/);
  assert.match(sharedSearchDescription(SAMPLE), /Psalms, Jude/);
  assert.match(sharedSearchMetaTitle(SAMPLE), /open wide/);
  assert.match(sharedSearchMetaDescription(SAMPLE), /Psalms, Jude/);
  assert.notEqual(sharedSearchMetaTitle(SAMPLE), sharedSearchMetaTitle({ ...SAMPLE, query: 'keep watch' }));
  assert.equal(EM_DASH.test(sharedSearchDescription(SAMPLE) + sharedSearchMetaTitle(SAMPLE) + sharedSearchMetaDescription(SAMPLE) + SIGNAL_ARK_DESCRIPTION + SIGNAL_ARK_PAGE_TITLE + SIGNAL_ARK_PAGE_DESCRIPTION), false);
});

test('share destinations use public share URLs and phones can use the native sheet', () => {
  const url = `${DEFAULT_SITE_URL}/signal-ark?from=share`;
  const targets = shareTargets(url, SIGNAL_ARK_TITLE, defaultShareMessage());
  assert.match(targets.linkedin, /^https:\/\/www\.linkedin\.com\/sharing\/share-offsite\/\?url=/);
  assert.match(targets.x, /^https:\/\/twitter\.com\/intent\/tweet\?text=/);
  assert.match(targets.email, /body=.*%0D%0A/);
  assert.match(targets.facebook, /^https:\/\/www\.facebook\.com\/sharer\/sharer\.php\?u=/);
  assert.match(targets.reddit, /^https:\/\/www\.reddit\.com\/submit\?/);
  assert.match(targets.email, /^mailto:\?subject=/);
  assert.equal(shouldUseNativeShare({ phone: true, canShare: true }), true);
  assert.equal(shouldUseNativeShare({ phone: false, canShare: true }), false);
});

test('Signal Ark HTML carries strong Open Graph and Twitter tags', () => {
  const html = signalArkDocument();
  const tags = signalArkShareTags();
  assert.match(html, new RegExp(`<title>${SIGNAL_ARK_PAGE_TITLE}</title>`));
  assert.match(html, /Search the 81 Canon Bible on Signal Ark/);
  assert.match(html, /No login/);
  assert.match(html, new RegExp(`property="og:title" content="${SIGNAL_ARK_PAGE_TITLE}"`));
  assert.match(html, new RegExp(`name="twitter:title" content="${SIGNAL_ARK_PAGE_TITLE}"`));
  assert.match(html, new RegExp(`name="description" content="${SIGNAL_ARK_PAGE_DESCRIPTION}"`));
  assert.match(html, /property="og:image" content="https:\/\/baileyos-app\.vercel\.app\/signal-ark\/og"/);
  assert.match(html, /name="twitter:card" content="summary_large_image"/);
  assert.match(html, /rel="canonical" href="https:\/\/baileyos-app\.vercel\.app\/signal-ark"/);
  assert.match(html, /Share my search too/);
  assert.match(html, /Explore BaileyOS/);
  assert.match(html, /id="ark-share-btn"|Share the Ark/);
  assert.equal(html.includes('/signal-ark/steward?'), false);
  assert.equal(EM_DASH.test(tags + SIGNAL_ARK_TITLE + SIGNAL_ARK_DESCRIPTION + SIGNAL_ARK_PAGE_TITLE + SIGNAL_ARK_PAGE_DESCRIPTION), false);
  const rewritten = applySignalArkShareTags('<html><head><meta name="viewport" content="width=device-width"><title>Old</title></head><body></body></html>');
  assert.match(rewritten, /twitter:card/);
});

test('a shared search page preview names the theme and cited books', () => {
  const token = encodeSharedSearchToken(SAMPLE);
  assert.ok(token);
  const html = sharedSearchDocument(token!, DEFAULT_SITE_URL, CANON.pathname);
  assert.ok(html);
  assert.match(html!, /Signal Ark search: open wide/);
  assert.match(html!, /Cited books: Psalms, Jude/);
  assert.match(html!, /<title>Signal Ark Bible search: open wide \| BaileyOS<\/title>/);
  assert.match(html!, /property="og:title" content="Signal Ark Bible search: open wide \| BaileyOS"/);
  assert.match(html!, /name="twitter:title" content="Signal Ark Bible search: open wide \| BaileyOS"/);
  assert.match(html!, /rel="canonical" href="https:\/\/baileyos-app\.vercel\.app\/signal-ark\/s\//);
  assert.match(html!, /open thy mouth wide/);
  assert.match(html!, /Explore BaileyOS/);
  assert.match(html!, /https:\/\/os\.swaggconsulting\.com/);
  assert.match(html!, /property="og:title"/);
  assert.match(html!, /twitter:card" content="summary_large_image"/);
  assert.equal(html!.includes('steward'), false);
  assert.equal(sharedSearchDocument('%%%%', DEFAULT_SITE_URL, CANON.pathname), null);
});

test('share visit body accepts only an allowlisted category', async () => {
  assert.equal(parseShareVisitBody({ category: 'share_linkedin' }), 'share_linkedin');
  assert.equal(parseShareVisitBody({ category: 'share_copy' }), 'share_copy');
  assert.equal(parseShareVisitBody({ category: 'share_linkedin', query: 'open wide' }), null);
  assert.equal(parseShareVisitBody({ category: 'logged_in' }), null);
  const recorded: string[] = [];
  const store: ShareVisitStore = { async record(category) { recorded.push(category); } };
  const ok = await handleShareVisit(new Request('https://baileyos-app.vercel.app/api/signal-ark/share', {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: 'https://baileyos-app.vercel.app' },
    body: JSON.stringify({ category: 'share_x' }),
  }), { store, allowImpl: () => true });
  assert.equal(ok.status, 204);
  const bad = await handleShareVisit(new Request('https://baileyos-app.vercel.app/api/signal-ark/share', {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: 'https://baileyos-app.vercel.app' },
    body: JSON.stringify({ category: 'share_x', ip: '1.1.1.1' }),
  }), { store, allowImpl: () => true });
  assert.equal(bad.status, 400);
  assert.deepEqual(recorded, ['share_x']);
});

const PRINCIPALITIES = {
  query: 'Principalities',
  results: [
    { ref: 'Henok (1 Enoch) 61:10', text: 'And He will summon all the host of the heavens, and all the holy ones above, and the host of God, the Cherubin, Seraphin and Ophannin, and all the angels of power, and all the angels of principalities, and the Elect One, and the other powers on the earth (and) over the water.' },
    { ref: 'Jeremiah 13:18', text: 'Say unto the king and to the queen, Humble yourselves, sit down: for your principalities shall come down, even the crown of your glory.' },
    { ref: 'Romans 8:38', text: 'For I am persuaded, that neither death, nor life, nor angels, nor principalities, nor powers, nor things present, nor things to come,' },
    { ref: 'Ephesians 6:12', text: 'For we wrestle not against flesh and blood, but against principalities, against powers, against the rulers of the darkness of this world, against spiritual wickedness in high places.' },
  ],
};

test('search share text keeps blank lines, full verses, and separated links', () => {
  const token = encodeSharedSearchToken(PRINCIPALITIES);
  assert.ok(token);
  assert.equal(decodeSharedSearchToken(token!)?.results.length, 3);
  const message = searchShareMessage(PRINCIPALITIES, `https://baileyos-app.vercel.app/signal-ark/s/${token}`);
  assert.equal(message.includes('...'), false);
  assert.match(message, /Henok \(1 Enoch\) 61:10 "And He will summon all the host of the heavens, and all the holy ones above, and the host of God, the Cherubin, Seraphin and Ophannin, and all the angels of power, and all the angels of principalities, and the Elect One, and the other powers on the earth \(and\) over the water\."/);
  assert.match(message, /Jeremiah 13:18 "Say unto the king and to the queen, Humble yourselves, sit down: for your principalities shall come down, even the crown of your glory\."/);
  assert.match(message, /Romans 8:38 "For I am persuaded, that neither death, nor life, nor angels, nor principalities, nor powers, nor things present, nor things to come,"/);
  assert.equal(message.includes('Ephesians 6:12'), false);
  assert.equal(/\n\n/.test(message), true);
  assert.equal(/[^\s]https?:\/\//.test(message), false);
  const long = selectSharePassages([
    { ref: 'Long 1:1', text: 'A'.repeat(300) },
    { ref: 'Short 1:2', text: 'A short complete verse.' },
  ]);
  assert.equal(long.length, 1);
  assert.equal(long[0].text.length, 300);
});

test('X share text stays within 280 characters and email uses CRLF breaks', () => {
  const token = encodeSharedSearchToken(PRINCIPALITIES)!;
  const searchUrl = `https://baileyos-app.vercel.app/signal-ark/s/${token}`;
  const xText = xShareText({
    title: 'Signal Ark search: Principalities',
    passages: PRINCIPALITIES.results,
    searchUrl,
  });
  assert.equal(xShareLength(xText) <= 280, true);
  assert.match(xText, /Signal Ark search: Principalities/);
  assert.match(xText, /See the full search: /);
  assert.equal(xText.includes('Henok (1 Enoch) 61:10'), false);
  assert.equal(/[^\s]https?:\/\//.test(xText), false);
  const email = encodeEmailBody('Signal Ark search: Principalities\n\nSee the full search: https://example.com');
  assert.match(email, /%0D%0A/);
  assert.equal(email.includes('%0D%0D%0A'), false);
  assert.equal(email.includes('%0A%0A') && !email.includes('%0D%0A'), false);
});

test('share files stay free of trackers, steward data, and em dashes', () => {
  const client = read('lib/signal-ark/shareClient.js');
  const sql = read('supabase/migrations/20270101094000_signal_ark_share_counts.sql');
  const html = read('../signal-ark/index.html');
  assert.match(client, /Share my search too/);
  assert.match(client, /navigator\.share/);
  assert.match(client, /Explore BaileyOS/);
  assert.match(client, /explore\.hidden = !fromShare/);
  assert.match(client, /explore-baileyos\[hidden\]\{display:none !important;\}/);
  assert.match(client, /Share the Ark/);
  assert.match(client, /max-width: 359px/);
  assert.match(client, /min-height:48px/);
  assert.match(client, /var\(--gold,#ffd700\)/);
  assert.match(client, /safe-area-inset-bottom/);
  assert.match(client, /share-fab:focus-visible/);
  assert.match(client, /share-search-opt/);
  assert.match(client, /#0A66C2/);
  assert.match(client, /color:#fff/);
  assert.equal(client.includes('id="ark-share-search" checked'), false);
  assert.match(client, /Text copied, paste it into your post/);
  assert.match(client, /See the full search:/);
  assert.match(client, /%0D%0A/);
  assert.equal(client.includes('platform.twitter.com'), false);
  assert.equal(client.includes('connect.facebook.net'), false);
  assert.match(sql, /share_linkedin/);
  assert.match(sql, /Not applied live/);
  assert.match(sql, /record_signal_ark_share/);
  assert.doesNotMatch(sql, /grant insert on table public.visit_events to anon/);
  assert.match(html, /ARK_LAST_CANON_SEARCH/);
  assert.equal(EM_DASH.test(client + sql), false);
});
