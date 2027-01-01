/** Server-side Canon passage selection for the Signal Ark oracle. */

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { findCanonRoot, verseText } from '../queen-ant/nest/canon';

export const ORACLE_PASSAGE_MIN = 5;
export const ORACLE_PASSAGE_MAX = 8;
export const NO_MATCH_MESSAGE = 'The Canon texts on hand did not return a matching passage.';
export const SIGNAL_ARK_GROUND = 'signal-ark';

export type OraclePassage = {
  book: number;
  bookName: string;
  chapter: number;
  verse: number | string;
  text: string;
  ref: string;
};

export type PassageSelection = {
  query: string;
  passages: OraclePassage[];
  noMatch: boolean;
  missingBooks: string[];
  booksOnHand: number;
  booksInCanon: number;
  note: string;
};

type CanonBookRow = { n: number; name: string; hasText: boolean };
type LoadedVerse = OraclePassage & { hay: string; partTitle: string };

type BooksFile = { books: { n: number; name: string }[]; has?: number[] };
type TextFile = { parts?: { title?: string; chapters?: unknown[] }[] };

const STOP = new Set([
  'the', 'and', 'for', 'with', 'from', 'that', 'this', 'into', 'over', 'what', 'when',
  'where', 'which', 'who', 'whom', 'why', 'how', 'does', 'did', 'are', 'was', 'were',
  'been', 'being', 'have', 'has', 'had', 'will', 'would', 'could', 'should', 'shall',
  'may', 'might', 'must', 'can', 'about', 'tell', 'please', 'just', 'than', 'then',
  'them', 'they', 'their', 'there', 'these', 'those', 'your', 'you', 'our', 'his',
  'her', 'she', 'him', 'its', 'not', 'but', 'nor', 'yet', 'also', 'only', 'very',
  'thy', 'thou', 'thee', 'hath', 'doth', 'unto', 'shall', 'ye', 'hast', 'art',
  'more', 'most', 'some', 'any', 'all', 'each', 'few', 'other', 'such', 'own',
  'same', 'too', 'out', 'off', 'again', 'further', 'once', 'here', 'say', 'says',
  'said', 'ask', 'asked', 'question', 'oracle', 'signal', 'ark', 'canon', 'verse',
  'verses', 'passage', 'passages', 'scripture', 'bible', 'quote', 'quoted',
]);

const ALIASES: Record<string, string[]> = {
  psalms: ['psalm', 'psalms'],
  samuel: ['samuel', '1 samuel', '2 samuel', 'i samuel', 'ii samuel'],
  kings: ['kings', '1 kings', '2 kings', 'i kings', 'ii kings'],
  'ezra and nehemiah': ['ezra', 'nehemiah', 'ezra and nehemiah'],
  'ezra (2nd) and ezra sutuel': ['1 esdras', '2 esdras', 'esdras', 'ezra sutuel'],
  'henok (1 enoch)': ['enoch', '1 enoch', 'henok', 'henok (1 enoch)'],
  'song of solomon': ['song of solomon', 'song of songs', 'canticles'],
  'kufale (jubilees)': ['kufale', 'jubilees', 'kufale (jubilees)'],
  '1 meqabyan': ['1 meqabyan', 'meqabyan'],
  'ii and iii meqabyan': ['2 meqabyan', '3 meqabyan', 'ii meqabyan', 'iii meqabyan', 'ii and iii meqabyan'],
  revelation: ['revelation', 'apocalypse'],
};

let cached: { root: string; books: CanonBookRow[]; verses: LoadedVerse[] } | null = null;

export function passageRef(bookName: string, chapter: number, verse: number | string): string {
  return `${bookName} ${chapter}:${verse}`;
}

export function clearPassageCache(): void {
  cached = null;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalize(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function bookAliases(book: CanonBookRow, partTitles: string[]): string[] {
  const names = new Set<string>([book.name.toLowerCase(), ...(ALIASES[book.name.toLowerCase()] || [])]);
  for (const title of partTitles) names.add(title.toLowerCase());
  return [...names].sort((a, b) => b.length - a.length);
}

function loadShelf(root: string): { books: CanonBookRow[]; verses: LoadedVerse[] } {
  if (cached && cached.root === root) return cached;
  const booksDoc = JSON.parse(readFileSync(path.join(root, 'books.json'), 'utf8')) as BooksFile;
  const has = new Set(Array.isArray(booksDoc.has) ? booksDoc.has : []);
  const books: CanonBookRow[] = (booksDoc.books || []).map(book => ({
    n: book.n,
    name: book.name,
    hasText: has.has(book.n),
  }));
  const textsDir = path.join(root, 'texts');
  const present = new Set(
    existsSync(textsDir) ? readdirSync(textsDir).filter(name => /^\d+\.json$/.test(name)) : [],
  );
  const verses: LoadedVerse[] = [];
  for (const book of books) {
    if (!book.hasText || !present.has(`${book.n}.json`)) continue;
    const data = JSON.parse(readFileSync(path.join(textsDir, `${book.n}.json`), 'utf8')) as TextFile;
    for (const part of data.parts || []) {
      const partTitle = (part.title || book.name).trim() || book.name;
      (part.chapters || []).forEach((chapter, chapterIndex) => {
        if (!Array.isArray(chapter)) return;
        chapter.forEach((verse, verseIndex) => {
          const parsed = verseText(verse);
          if (!parsed) return;
          const verseNo = parsed.n ?? verseIndex + 1;
          const bookName = partTitle;
          verses.push({
            book: book.n,
            bookName,
            chapter: chapterIndex + 1,
            verse: verseNo,
            text: parsed.t,
            ref: passageRef(bookName, chapterIndex + 1, verseNo),
            hay: parsed.t.toLowerCase(),
            partTitle,
          });
        });
      });
    }
  }
  cached = { root, books, verses };
  return cached;
}

export function loadOracleCanon(cwd = process.cwd()): { books: CanonBookRow[]; verses: LoadedVerse[]; root: string | null } {
  const root = findCanonRoot(cwd);
  if (!root) return { books: [], verses: [], root: null };
  const shelf = loadShelf(root);
  return { ...shelf, root };
}

function queryTokens(query: string, skip: Set<string>): string[] {
  const seen = new Set<string>();
  const tokens: string[] = [];
  for (const raw of query.toLowerCase().split(/[^a-z0-9]+/)) {
    if (raw.length < 3 || STOP.has(raw) || skip.has(raw) || seen.has(raw)) continue;
    seen.add(raw);
    tokens.push(raw);
    if (raw.endsWith('ing') && raw.length > 5) {
      const stem = raw.slice(0, -3);
      if (stem.length >= 3 && !STOP.has(stem) && !skip.has(stem) && !seen.has(stem)) {
        seen.add(stem);
        tokens.push(stem);
      }
    }
  }
  return tokens;
}

function mentionsAlias(query: string, alias: string): boolean {
  const hay = ` ${normalize(query)} `;
  const needle = ` ${normalize(alias)} `;
  return needle.trim().length > 0 && hay.includes(needle);
}

type NamedHit = { book: CanonBookRow; partTitle: string | null; chapter: number | null; verse: string | null };

function findNamedBooks(query: string, books: CanonBookRow[], verses: LoadedVerse[]): NamedHit[] {
  const titlesByBook = new Map<number, string[]>();
  for (const verse of verses) {
    const list = titlesByBook.get(verse.book) || [];
    if (!list.includes(verse.partTitle)) list.push(verse.partTitle);
    titlesByBook.set(verse.book, list);
  }
  const hits: NamedHit[] = [];
  const ranked = books
    .map(book => ({ book, aliases: bookAliases(book, titlesByBook.get(book.n) || []) }))
    .sort((a, b) => (b.aliases[0]?.length || 0) - (a.aliases[0]?.length || 0));
  const used = new Set<number>();
  for (const row of ranked) {
    if (used.has(row.book.n)) continue;
    const alias = row.aliases.find(name => mentionsAlias(query, name));
    if (!alias) continue;
    used.add(row.book.n);
    const cite = citationFor(query, alias);
    const partTitle = (titlesByBook.get(row.book.n) || []).find(title => mentionsAlias(query, title)) || null;
    hits.push({
      book: row.book,
      partTitle,
      chapter: cite.chapter,
      verse: cite.verse,
    });
  }
  return hits;
}

function citationFor(query: string, alias: string): { chapter: number | null; verse: string | null } {
  const pattern = new RegExp(
    `${escapeRegExp(alias)}\\s+(\\d+)(?:\\s*[:.]\\s*([0-9]+[a-z]?))?`,
    'i',
  );
  const match = query.match(pattern);
  if (!match) return { chapter: null, verse: null };
  return { chapter: Number(match[1]), verse: match[2] ? match[2].toLowerCase() : null };
}

function tokenHits(hay: string, tokens: string[]): number {
  let n = 0;
  for (const token of tokens) {
    const stem = token.endsWith('ing') && token.length > 5 ? token.slice(0, -3) : token;
    const re = new RegExp(`(?:^|[^a-z0-9])${escapeRegExp(token)}(?:[^a-z0-9]|$)`);
    const stemRe = new RegExp(`(?:^|[^a-z0-9])${escapeRegExp(stem)}(?:ing|ed|s)?(?:[^a-z0-9]|$)`);
    if (re.test(hay) || (stem !== token && stemRe.test(hay)) || stemRe.test(hay)) n += 1;
  }
  return n;
}

function scoreVerse(verse: LoadedVerse, tokens: string[], phrase: string, named: NamedHit | null): number {
  let score = 0;
  if (phrase.length >= 8 && verse.hay.includes(phrase)) score += 24;
  const hits = tokenHits(verse.hay, tokens);
  score += hits * 4;
  if (tokens.length && hits === tokens.length) score += 10;
  if (named) {
    score += 6;
    if (named.partTitle && verse.partTitle.toLowerCase() === named.partTitle.toLowerCase()) score += 4;
    if (named.chapter && verse.chapter === named.chapter) score += 12;
    if (named.verse && String(verse.verse).toLowerCase() === named.verse) score += 20;
  }
  return score;
}

function pickDiverse(ranked: { verse: LoadedVerse; score: number }[], limit: number): OraclePassage[] {
  const chosen: OraclePassage[] = [];
  const perChapter = new Map<string, number>();
  const tryAdd = (row: { verse: LoadedVerse; score: number }, chapterCap: number) => {
    if (chosen.length >= limit) return;
    const key = `${row.verse.book}:${row.verse.partTitle}:${row.verse.chapter}`;
    const used = perChapter.get(key) || 0;
    if (used >= chapterCap) return;
    if (chosen.some(item => item.ref === row.verse.ref)) return;
    chosen.push({
      book: row.verse.book,
      bookName: row.verse.bookName,
      chapter: row.verse.chapter,
      verse: row.verse.verse,
      text: row.verse.text,
      ref: row.verse.ref,
    });
    perChapter.set(key, used + 1);
  };
  for (const row of ranked) tryAdd(row, 2);
  if (chosen.length < Math.min(ORACLE_PASSAGE_MIN, ranked.length)) {
    for (const row of ranked) tryAdd(row, 8);
  }
  return chosen;
}

function missingNote(missing: string[]): string {
  if (!missing.length) return NO_MATCH_MESSAGE;
  const names = missing.join(', ');
  return `${names} ${missing.length === 1 ? 'is' : 'are'} in the 81 Canon, and this copy has no text on hand for ${missing.length === 1 ? 'that book' : 'those books'}. ${NO_MATCH_MESSAGE}`;
}

export function selectOraclePassages(query: string, cwd = process.cwd()): PassageSelection {
  const clean = String(query || '').replace(/\s+/g, ' ').trim();
  const shelf = loadOracleCanon(cwd);
  const booksOnHand = shelf.books.filter(book => book.hasText).length;
  const booksInCanon = shelf.books.length || 81;
  const empty = (missingBooks: string[], note: string): PassageSelection => ({
    query: clean,
    passages: [],
    noMatch: true,
    missingBooks,
    booksOnHand,
    booksInCanon,
    note,
  });
  if (!clean) return empty([], NO_MATCH_MESSAGE);
  if (!shelf.verses.length) {
    return empty([], 'The Canon texts on hand could not be read. ' + NO_MATCH_MESSAGE);
  }

  const named = findNamedBooks(clean, shelf.books, shelf.verses);
  const missingBooks = named.filter(hit => !hit.book.hasText).map(hit => hit.book.name);
  const namedOnHand = named.filter(hit => hit.book.hasText);
  if (named.length && !namedOnHand.length) {
    return empty(missingBooks, missingNote(missingBooks));
  }

  const skip = new Set<string>();
  for (const hit of named) {
    for (const alias of bookAliases(hit.book, hit.partTitle ? [hit.partTitle] : [])) {
      for (const part of normalize(alias).split(' ')) if (part) skip.add(part);
    }
  }
  const tokens = queryTokens(clean, skip);
  const phrase = normalize(clean);
  let pool = shelf.verses;
  if (namedOnHand.length) {
    const ids = new Set(namedOnHand.map(hit => hit.book.n));
    pool = pool.filter(verse => ids.has(verse.book));
    const partLocked = namedOnHand.filter(hit => hit.partTitle);
    if (partLocked.length) {
      const titles = new Set(partLocked.map(hit => hit.partTitle!.toLowerCase()));
      pool = pool.filter(verse => titles.has(verse.partTitle.toLowerCase()) || !partLocked.some(hit => hit.book.n === verse.book));
    }
    const chapterLocked = namedOnHand.filter(hit => hit.chapter);
    if (chapterLocked.length) {
      pool = pool.filter(verse => chapterLocked.some(hit => (
        hit.book.n === verse.book
        && verse.chapter === hit.chapter
        && (!hit.partTitle || verse.partTitle.toLowerCase() === hit.partTitle.toLowerCase())
      )));
    }
  }

  const namedByBook = new Map(namedOnHand.map(hit => [hit.book.n, hit]));
  const chapterCited = namedOnHand.some(hit => hit.chapter);
  let ranked = pool
    .map(verse => {
      const hits = tokenHits(verse.hay, tokens);
      return {
        verse,
        hits,
        score: scoreVerse(verse, tokens, phrase, namedByBook.get(verse.book) || null),
      };
    })
    .filter(row => {
      if (chapterCited && tokens.length) {
        const named = namedByBook.get(row.verse.book);
        const citedVerse = named?.verse && String(row.verse.verse).toLowerCase() === named.verse;
        return citedVerse || row.hits > 0 || (phrase.length >= 8 && row.verse.hay.includes(phrase));
      }
      if (namedOnHand.length && !tokens.length) return row.score > 0;
      if (tokens.length >= 2) return row.hits >= 2 || row.score >= 24;
      if (tokens.length === 1) return row.hits >= 1;
      return namedOnHand.length > 0 && row.score > 0;
    })
    .sort((a, b) => b.score - a.score || b.hits - a.hits || a.verse.book - b.verse.book || a.verse.chapter - b.verse.chapter);

  if (!ranked.length && chapterCited) {
    const fallback = pool
      .map(verse => ({ verse, hits: 0, score: scoreVerse(verse, tokens, phrase, namedByBook.get(verse.book) || null) }))
      .sort((a, b) => a.verse.chapter - b.verse.chapter || String(a.verse.verse).localeCompare(String(b.verse.verse), undefined, { numeric: true }));
    ranked.push(...fallback.slice(0, ORACLE_PASSAGE_MAX));
  }

  if (!ranked.length) {
    return empty(missingBooks, missingBooks.length ? missingNote(missingBooks) : NO_MATCH_MESSAGE);
  }

  if (ranked.length < ORACLE_PASSAGE_MIN && chapterCited) {
    const anchor = ranked[0]?.verse;
    const neighbors = [...pool].sort((a, b) => {
      const da = anchor ? Math.abs(Number(a.verse) - Number(anchor.verse)) : 0;
      const db = anchor ? Math.abs(Number(b.verse) - Number(anchor.verse)) : 0;
      return da - db || a.chapter - b.chapter;
    });
    for (const verse of neighbors) {
      if (ranked.length >= ORACLE_PASSAGE_MIN) break;
      if (ranked.some(row => row.verse.ref === verse.ref)) continue;
      ranked.push({ verse, hits: tokenHits(verse.hay, tokens), score: 1 });
    }
  }

  const passages = pickDiverse(ranked, Math.min(ORACLE_PASSAGE_MAX, ranked.length));
  if (!passages.length) return empty(missingBooks, missingBooks.length ? missingNote(missingBooks) : NO_MATCH_MESSAGE);
  return {
    query: clean,
    passages,
    noMatch: false,
    missingBooks,
    booksOnHand,
    booksInCanon,
    note: missingBooks.length ? missingNote(missingBooks) : '',
  };
}

export function formatPassageBlock(selection: PassageSelection): string {
  if (!selection.passages.length) {
    return [
      'CANON PASSAGES FOR THIS QUESTION:',
      selection.note || NO_MATCH_MESSAGE,
      `Texts on hand: ${selection.booksOnHand} of ${selection.booksInCanon} books.`,
    ].join('\n');
  }
  const lines = [
    'CANON PASSAGES FOR THIS QUESTION:',
    `Texts on hand: ${selection.booksOnHand} of ${selection.booksInCanon} books.`,
  ];
  if (selection.note) lines.push(selection.note);
  selection.passages.forEach((passage, index) => {
    lines.push(`${index + 1}. ${passage.ref}`);
    lines.push(passage.text);
  });
  return lines.join('\n');
}

export function canonGroundingInstructions(selection: PassageSelection): string {
  const noMatch = selection.passages.length
    ? ''
    : ` If no passage fits, say plainly: "${NO_MATCH_MESSAGE}"`;
  return [
    'CANON GROUNDING RULES:',
    'The passages listed below are the ONLY scripture you may quote.',
    'Ignore any scripture quoted earlier in these instructions unless it also appears in the passages below.',
    'Cite book, chapter, and verse for every quote.',
    'Quote word for word from the given passages.',
    'Never invent a verse. Never paraphrase a verse and present it as a quote.',
    'Never claim a verse says something it does not say.',
    'Do not fall back to quoting scripture from memory.',
    'You may explain and reflect, and you must keep Canon text clearly separate from commentary.',
    `When no passage fits, say plainly that the Canon texts on hand did not return a matching passage.${noMatch}`,
    'Do not use web search. Answer from the passages on hand.',
    formatPassageBlock(selection),
  ].join('\n');
}

export function applyCanonGrounding(system: string, selection: PassageSelection): string {
  const block = canonGroundingInstructions(selection);
  const base = String(system || '').trim();
  return base ? `${base}\n\n${block}` : block;
}

export function wantsSignalArkGround(body: unknown, system = ''): boolean {
  if (body && typeof body === 'object' && !Array.isArray(body)) {
    const ground = (body as { ground?: unknown }).ground;
    if (ground === SIGNAL_ARK_GROUND) return true;
  }
  return /\bSIGNAL ARK\b/.test(system);
}

export function clientPassagesRejected(body: unknown): boolean {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return false;
  const record = body as Record<string, unknown>;
  return record.passages != null || record.canonPassages != null;
}
