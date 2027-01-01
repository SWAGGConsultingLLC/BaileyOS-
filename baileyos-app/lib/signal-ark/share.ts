/** Public Signal Ark share helpers. Link only by default. No identity in the URL. */

import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import {
  BAILEYOS_HOME_SHARE_LINE,
  BAILEYOS_HOME_URL,
  SIGNAL_ARK_DESCRIPTION,
  SIGNAL_ARK_TITLE,
} from '../seo/copy';
import { versionedImageUrl } from '../seo/metadata';
import { catalogForPath } from '../seo/catalog';
import { jsonLdScript, signalArkJsonLd } from '../seo/jsonld';
import { absoluteUrl, siteUrl } from '../seo/site';
import { readVerse } from './scan';

export const SIGNAL_ARK_SHARE_PATH = '/signal-ark';
export const SIGNAL_ARK_OG_PATH = '/signal-ark/og';
export const SIGNAL_ARK_SHARE_FROM = 'share';
export const SHARE_SEARCH_OPT_IN_LABEL = 'Share my search too';
export const SHARE_PREVIEW_LABEL = 'Preview of what will be shared';
export const SHARE_PASSAGE_LIMIT = 5;
export const SHARE_TEXT_PASSAGE_LIMIT = 3;
export const SHARE_LONG_VERSE_LIMIT = 280;
export const SHARE_EXCERPT_LIMIT = 160;
export const SHARE_QUERY_LIMIT = 200;
export const SHARE_TOKEN_LIMIT = 1800;
export const X_SHARE_LIMIT = 280;
export const SHARE_COPY_NOTE = 'Text copied, paste it into your post';
export const SIGNAL_ARK_OG_ALT = 'Signal Ark share card for BaileyOS in Grand Junction, CO';

export const SHARE_DESTINATIONS = ['linkedin', 'x', 'facebook', 'reddit', 'email', 'copy', 'native'] as const;
export type ShareDestination = (typeof SHARE_DESTINATIONS)[number];

export type CanonSearchHit = { ref: string; text: string };
export type CanonSearchShare = { query: string; results: CanonSearchHit[] };

const BLOCKED_SEARCH = /steward|beneficiary|@|password|token|cookie|subject_id|linkedin\.com\/in\//i;

export function isStewardSharePath(pathname: string): boolean {
  const pathName = normalizeSharePath(pathname);
  return pathName === '/signal-ark/steward' || pathName.startsWith('/signal-ark/steward/');
}

export function normalizeSharePath(pathname: string): string {
  const raw = String(pathname || '').split('?')[0].split('#')[0];
  if (!raw.startsWith('/')) return SIGNAL_ARK_SHARE_PATH;
  if (raw.length > 1 && raw.endsWith('/')) return raw.slice(0, -1);
  return raw;
}

/** Public page URL only. Never steward, never a typed search. */
export function publicShareUrl(pathname = SIGNAL_ARK_SHARE_PATH, origin = siteUrl()): string {
  const pathName = normalizeSharePath(pathname);
  if (isStewardSharePath(pathName) || pathName !== SIGNAL_ARK_SHARE_PATH) {
    return absoluteUrl(SIGNAL_ARK_SHARE_PATH, origin);
  }
  return absoluteUrl(pathName, origin);
}

export function sharedArkUrl(origin = siteUrl()): string {
  return `${publicShareUrl(SIGNAL_ARK_SHARE_PATH, origin)}?from=${SIGNAL_ARK_SHARE_FROM}`;
}

export function sharedSearchPath(token: string): string {
  return `/signal-ark/s/${token}`;
}

export function sharedSearchUrl(token: string, origin = siteUrl()): string {
  return absoluteUrl(sharedSearchPath(token), origin);
}

export function signalArkOgImageUrl(origin = siteUrl()): string {
  return versionedImageUrl(absoluteUrl(SIGNAL_ARK_OG_PATH, origin));
}

export function sharedSearchOgPath(token: string): string {
  return `/signal-ark/s/${token}/og`;
}

export function sharedSearchOgImageUrl(token: string, origin = siteUrl()): string {
  return versionedImageUrl(absoluteUrl(sharedSearchOgPath(token), origin));
}

export function shortExcerpt(text: string, limit = SHARE_EXCERPT_LIMIT): string {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= limit) return clean;
  const cut = clean.slice(0, limit);
  const lastSpace = cut.lastIndexOf(' ');
  return (lastSpace > 40 ? cut.slice(0, lastSpace) : cut).trim();
}

export function passageRef(input: { ref?: unknown; chapter?: unknown; num?: unknown }): string | null {
  const book = typeof input.ref === 'string' ? input.ref.trim() : '';
  if (!book) return null;
  const chapter = input.chapter == null || input.chapter === '' ? '' : String(input.chapter).trim();
  const verse = input.num == null || input.num === '' ? '' : String(input.num).trim();
  if (chapter && verse) return `${book} ${chapter}:${verse}`;
  if (verse) return `${book} ${verse}`;
  if (chapter) return `${book} ${chapter}`;
  return book;
}

export function sanitizeCanonSearch(input: unknown): CanonSearchShare | null {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const record = input as Record<string, unknown>;
  const query = typeof record.query === 'string' ? record.query.replace(/\s+/g, ' ').trim().slice(0, SHARE_QUERY_LIMIT) : '';
  if (!query || BLOCKED_SEARCH.test(query)) return null;
  const rawResults = Array.isArray(record.results) ? record.results : [];
  const results: CanonSearchHit[] = [];
  for (const row of rawResults) {
    if (!row || typeof row !== 'object' || Array.isArray(row)) continue;
    const item = row as Record<string, unknown>;
    const ref = typeof item.ref === 'string' && item.ref.trim()
      ? item.ref.trim()
      : passageRef(item);
    const text = typeof item.text === 'string' ? item.text.replace(/\s+/g, ' ').trim() : '';
    if (!ref || !text) continue;
    if (BLOCKED_SEARCH.test(ref) || BLOCKED_SEARCH.test(text)) continue;
    results.push({ ref, text });
    if (results.length >= SHARE_PASSAGE_LIMIT) break;
  }
  if (!results.length) return null;
  return { query, results };
}

export function booksCited(search: CanonSearchShare): string[] {
  const books: string[] = [];
  for (const hit of search.results) {
    const book = hit.ref.replace(/\s+\d+(?::[0-9A-Za-z]+)?$/, '').trim();
    if (book && !books.includes(book)) books.push(book);
  }
  return books;
}

export function searchTheme(query: string): string {
  return query.replace(/\s+/g, ' ').trim().slice(0, 80);
}

function utf8ToBase64Url(value: string): string {
  const bytes = Buffer.from(value, 'utf8');
  return bytes.toString('base64url');
}

function base64UrlToUtf8(value: string): string | null {
  try {
    return Buffer.from(value, 'base64url').toString('utf8');
  } catch {
    return null;
  }
}

export function encodeSharedSearchToken(search: CanonSearchShare): string | null {
  const clean = sanitizeCanonSearch(search);
  if (!clean) return null;
  const token = utf8ToBase64Url(JSON.stringify({
    q: clean.query,
    h: selectSharePassages(clean.results).map(hit => ({ r: hit.ref })),
  }));
  if (!token || token.length > SHARE_TOKEN_LIMIT) return null;
  return token;
}

export function decodeSharedSearchToken(token: string): CanonSearchShare | null {
  if (!token || token.length > SHARE_TOKEN_LIMIT || !/^[A-Za-z0-9_-]+$/.test(token)) return null;
  const raw = base64UrlToUtf8(token);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as { q?: unknown; h?: unknown };
    const results = Array.isArray(parsed.h)
      ? parsed.h.map(row => {
        const item = row && typeof row === 'object' ? row as { r?: unknown; t?: unknown } : {};
        return { ref: item.r, text: typeof item.t === 'string' && item.t.trim() ? item.t : String(item.r || 'Canon passage') };
      })
      : [];
    return sanitizeCanonSearch({ query: parsed.q, results });
  } catch {
    return null;
  }
}

export function completeVerse(text: string): string {
  return String(text || '').replace(/\s+/g, ' ').trim();
}

export function selectSharePassages(results: CanonSearchHit[], limit = SHARE_TEXT_PASSAGE_LIMIT): CanonSearchHit[] {
  const chosen: CanonSearchHit[] = [];
  for (const hit of results) {
    const text = completeVerse(hit.text);
    if (!hit.ref || !text) continue;
    if (text.length > SHARE_LONG_VERSE_LIMIT && chosen.length > 0) break;
    chosen.push({ ref: hit.ref, text });
    if (text.length > SHARE_LONG_VERSE_LIMIT) break;
    if (chosen.length >= limit) break;
  }
  return chosen;
}

export function shareLinkBlock(input: { searchUrl?: string | null; arkUrl?: string }): string {
  const ark = input.arkUrl ?? sharedArkUrl();
  const lines: string[] = [];
  if (input.searchUrl) lines.push(`See the full search: ${input.searchUrl}`);
  lines.push(`Signal Ark: ${ark}`);
  lines.push(`${BAILEYOS_HOME_SHARE_LINE} ${BAILEYOS_HOME_URL}`);
  return lines.join('\n');
}

export function defaultShareMessage(url = sharedArkUrl()): string {
  return `${SIGNAL_ARK_TITLE}\n\n${shareLinkBlock({ arkUrl: url })}`;
}

export function searchShareMessage(search: CanonSearchShare, url: string, arkUrl = sharedArkUrl()): string {
  const passages = selectSharePassages(search.results);
  const blocks = [`Signal Ark search: ${searchTheme(search.query)}`];
  for (const hit of passages) {
    blocks.push(`${hit.ref} "${hit.text}"`);
  }
  blocks.push(shareLinkBlock({ searchUrl: url, arkUrl }));
  return blocks.join('\n\n');
}

export function xShareText(input: {
  title: string;
  passages?: CanonSearchHit[];
  searchUrl?: string | null;
  arkUrl?: string;
}): string {
  const links = shareLinkBlock({ searchUrl: input.searchUrl, arkUrl: input.arkUrl });
  const short = (input.passages || []).find(hit => completeVerse(hit.text).length > 0 && completeVerse(hit.text).length <= 140);
  const withPassage = short
    ? `${input.title}\n\n${short.ref} "${completeVerse(short.text)}"\n\n${links}`
    : `${input.title}\n\n${links}`;
  if (xShareLength(withPassage) <= X_SHARE_LIMIT) return withPassage;
  const withoutPassage = `${input.title}\n\n${links}`;
  return xShareLength(withoutPassage) <= X_SHARE_LIMIT ? withoutPassage : `${input.title}\n\n${BAILEYOS_HOME_SHARE_LINE} ${BAILEYOS_HOME_URL}`;
}

export function xShareLength(text: string): number {
  return text.replace(/https?:\/\/[^\s]+/g, 'x'.repeat(23)).length;
}

export function encodeEmailBody(text: string): string {
  return encodeURIComponent(text.replace(/\r\n/g, '\n')).replace(/%0A/g, '%0D%0A');
}

export function separatedShareText(text: string): string {
  return text.replace(/([^\s])((?:https?:\/\/)[^\s]+)/g, '$1 $2');
}

export function buildShareMessage(input: {
  includeSearch?: boolean;
  search?: unknown;
  edited?: string | null;
  url?: string;
  token?: string | null;
}): string {
  if (typeof input.edited === 'string') return input.edited;
  if (input.includeSearch) {
    const search = sanitizeCanonSearch(input.search);
    const token = input.token || (search ? encodeSharedSearchToken(search) : null);
    if (search && token) return searchShareMessage(search, input.url ?? sharedSearchUrl(token));
  }
  return defaultShareMessage(input.url ?? sharedArkUrl());
}

export function shareTargets(url: string, title: string, message: string, xText = message): Record<Exclude<ShareDestination, 'copy' | 'native'>, string> {
  const encodedUrl = encodeURIComponent(url);
  const encodedTitle = encodeURIComponent(title);
  const safeMessage = separatedShareText(message);
  return {
    linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`,
    x: `https://twitter.com/intent/tweet?text=${encodeURIComponent(xText)}`,
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`,
    reddit: `https://www.reddit.com/submit?url=${encodedUrl}&title=${encodeURIComponent(title)}`,
    email: `mailto:?subject=${encodedTitle}&body=${encodeEmailBody(safeMessage)}`,
  };
}

export function shouldUseNativeShare(input: { phone: boolean; canShare: boolean }): boolean {
  return input.phone && input.canShare;
}

export function sharedSearchTitle(search: CanonSearchShare): string {
  return `Signal Ark search: ${searchTheme(search.query)}`;
}

export function sharedSearchDescription(search: CanonSearchShare): string {
  const books = booksCited(search);
  const cited = books.length ? books.join(', ') : 'the 81 Canon';
  return `A shared Signal Ark search on ${searchTheme(search.query)}. Cited books: ${cited}. Open the passages, then visit Signal Ark. Free, no login needed.`;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function shareMetaTags(input: {
  title: string;
  description: string;
  url: string;
  image: string;
  imageAlt?: string;
  robots?: string;
  category?: string;
  keywords?: readonly string[];
}): string {
  const title = escapeHtml(input.title);
  const description = escapeHtml(input.description);
  const url = escapeHtml(input.url);
  const image = escapeHtml(input.image);
  const alt = escapeHtml(input.imageAlt ?? SIGNAL_ARK_OG_ALT);
  const tags = [
    `<title>${title}</title>`,
    `<meta name="description" content="${description}">`,
    `<link rel="canonical" href="${url}">`,
  ];
  if (input.robots) tags.push(`<meta name="robots" content="${escapeHtml(input.robots)}">`);
  if (input.category) tags.push(`<meta name="category" content="${escapeHtml(input.category)}">`);
  if (input.keywords?.length) {
    tags.push(`<meta name="keywords" content="${escapeHtml(input.keywords.join(', '))}">`);
  }
  tags.push(
    `<meta property="og:type" content="website">`,
    `<meta property="og:title" content="${title}">`,
    `<meta property="og:description" content="${description}">`,
    `<meta property="og:url" content="${url}">`,
    `<meta property="og:image" content="${image}">`,
    `<meta property="og:image:width" content="1200">`,
    `<meta property="og:image:height" content="630">`,
    `<meta property="og:image:alt" content="${alt}">`,
    `<meta property="og:site_name" content="BaileyOS">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="twitter:title" content="${title}">`,
    `<meta name="twitter:description" content="${description}">`,
    `<meta name="twitter:image" content="${image}">`,
  );
  return tags.join('\n');
}

export function signalArkShareTags(origin = siteUrl()): string {
  const entry = catalogForPath('/signal-ark');
  return shareMetaTags({
    title: SIGNAL_ARK_TITLE,
    description: SIGNAL_ARK_DESCRIPTION,
    url: publicShareUrl(SIGNAL_ARK_SHARE_PATH, origin),
    image: signalArkOgImageUrl(origin),
    category: entry?.category,
    keywords: entry?.tags,
  });
}

export function applySignalArkShareTags(html: string, origin = siteUrl()): string {
  const tags = signalArkShareTags(origin);
  const replaced = html
    .replace(/<title>[\s\S]*?<\/title>/i, '')
    .replace(/<meta name="description"[^>]*>\s*/i, '')
    .replace(/<link rel="canonical"[^>]*>\s*/i, '')
    .replace(/<meta property="og:[^"]+"[^>]*>\s*/gi, '')
    .replace(/<meta name="twitter:[^"]+"[^>]*>\s*/gi, '');
  if (!replaced.includes('<meta name="viewport"')) {
    throw new Error('Signal Ark page is missing its viewport tag.');
  }
  const withTags = replaced.replace(
    /<meta name="viewport"[^>]*>/i,
    match => `${match}\n${tags}`,
  );
  const jsonLd = `<script type="application/ld+json">${jsonLdScript(signalArkJsonLd(origin))}</script>`;
  if (withTags.includes('application/ld+json')) {
    return withTags.replace(
      /<script type="application\/ld\+json">[\s\S]*?<\/script>/i,
      jsonLd,
    );
  }
  return withTags.replace('</head>', `${jsonLd}\n</head>`);
}

type BooksFile = { books: { n: number; name: string }[]; has: number[] };
type TextFile = { parts?: { chapters?: unknown[][] }[] };

function canonRoot(): string {
  return path.join(process.cwd(), '..', 'canon');
}

function bookAliases(name: string): string[] {
  const clean = name.trim().toLowerCase();
  if (clean === 'psalm' || clean === 'psalms') return ['psalms', 'psalm'];
  return [clean];
}

export function quoteCanonPassage(ref: string, fallback: string, root = canonRoot()): string {
  const match = ref.trim().match(/^(.+?)\s+(\d+)(?::([0-9A-Za-z]+))?$/);
  if (!match) return fallback;
  const bookName = match[1];
  const chapter = Number(match[2]);
  const verseLabel = match[3] || '';
  try {
    const booksDoc = JSON.parse(readFileSync(path.join(root, 'books.json'), 'utf8')) as BooksFile;
    const aliases = bookAliases(bookName);
    const book = booksDoc.books.find(row => aliases.includes(row.name.toLowerCase()) || row.name.toLowerCase() === bookName.toLowerCase());
    if (!book || !booksDoc.has.includes(book.n)) return fallback;
    const file = path.join(root, 'texts', `${book.n}.json`);
    if (!existsSync(file)) return fallback;
    const data = JSON.parse(readFileSync(file, 'utf8')) as TextFile;
    const verses = data.parts?.[0]?.chapters?.[chapter - 1];
    if (!Array.isArray(verses)) return fallback;
    for (let i = 0; i < verses.length; i += 1) {
      const parsed = readVerse(verses[i], i);
      if (!parsed) continue;
      if (!verseLabel || String(parsed.verse) === verseLabel) return parsed.text;
    }
  } catch {
    return fallback;
  }
  return fallback;
}

export function quotedSearch(search: CanonSearchShare, root = canonRoot()): CanonSearchShare {
  return {
    query: search.query,
    results: search.results.map(hit => ({
      ref: hit.ref,
      text: quoteCanonPassage(hit.ref, hit.text, root),
    })),
  };
}

export function sharedSearchDocument(token: string, origin = siteUrl(), root = canonRoot()): string | null {
  const decoded = decodeSharedSearchToken(token);
  if (!decoded) return null;
  const search = quotedSearch(decoded, root);
  const pageUrl = sharedSearchUrl(token, origin);
  const title = sharedSearchTitle(search);
  const description = sharedSearchDescription(search);
  const image = sharedSearchOgImageUrl(token, origin);
  const passages = search.results.map(hit => (
    `<article class="hit"><h2>${escapeHtml(hit.ref)}</h2><p>"${escapeHtml(hit.text)}"</p></article>`
  )).join('');
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
${shareMetaTags({
    title,
    description,
    url: pageUrl,
    image,
    imageAlt: `Signal Ark shared search for ${searchTheme(search.query)} with cited Canon passages`,
    robots: 'noindex, follow',
    category: 'Search',
    keywords: ['Bible', 'Signal Ark', 'shared search'],
  })}
<style>
body{margin:0;background:#050810;color:#00f5ff;font-family:Georgia,serif;line-height:1.55;}
main{max-width:42rem;margin:0 auto;padding:28px 18px 88px;}
h1{font-size:1.4rem;color:#ffd700;letter-spacing:.04em;}
p,li{color:rgba(0,245,255,.88);}
a{color:#ffd700;}
.hit{border:1px solid rgba(255,215,0,.25);padding:12px 14px;margin:12px 0;background:rgba(0,20,40,.85);}
.hit h2{margin:0 0 8px;font-size:1rem;color:#ffd700;}
.links{display:flex;gap:10px;flex-wrap:wrap;margin-top:22px;}
.links a{display:inline-flex;align-items:center;min-height:44px;padding:8px 12px;border:1px solid rgba(0,245,255,.45);text-decoration:none;color:#00f5ff;}
</style>
</head>
<body>
<main>
  <p>Shared Signal Ark search. Read only. No account is attached.</p>
  <h1>${escapeHtml(title)}</h1>
  <p>${escapeHtml(description)}</p>
  <p>Search: ${escapeHtml(search.query)}</p>
  ${passages}
  <div class="links">
    <a href="${escapeHtml(sharedArkUrl(origin))}">Open Signal Ark</a>
    <a href="${BAILEYOS_HOME_URL}">Explore BaileyOS</a>
  </div>
  <p>${escapeHtml(BAILEYOS_HOME_SHARE_LINE)}</p>
</main>
</body>
</html>`;
}
