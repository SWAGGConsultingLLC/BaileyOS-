import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

export type CanonBookMeta = { n: number; name: string; division: string };

export type ParsedVerse = {
  book: number;
  bookName: string;
  chapter: number;
  verse: number | string;
  text: string;
};

type BooksFile = { books: CanonBookMeta[]; has?: number[] };
type TextFile = { source?: string; parts?: { title?: string; chapters?: unknown[] }[] };

const PUBLIC_CANON = 'https://os.swaggconsulting.com/canon';

export function verseText(verse: unknown): { n: number | string | null; t: string } | null {
  if (typeof verse === 'string') {
    const t = verse.trim();
    return t ? { n: null, t } : null;
  }
  if (!verse || typeof verse !== 'object') return null;
  const obj = verse as { n?: unknown; t?: unknown; text?: unknown };
  const raw = typeof obj.t === 'string' ? obj.t : typeof obj.text === 'string' ? obj.text : '';
  const t = raw.trim();
  if (!t) return null;
  if (typeof obj.n === 'number' && Number.isInteger(obj.n) && obj.n > 0) return { n: obj.n, t };
  if (typeof obj.n === 'string' && obj.n.trim()) {
    const label = obj.n.trim();
    return { n: /^[0-9]+$/.test(label) ? Number(label) : label, t };
  }
  return { n: null, t };
}

export function parseCanonTextFile(book: number, bookName: string, data: unknown): ParsedVerse[] {
  if (!data || typeof data !== 'object') return [];
  const file = data as TextFile;
  const out: ParsedVerse[] = [];
  for (const part of file.parts || []) {
    (part.chapters || []).forEach((chapter, chapterIndex) => {
      if (!Array.isArray(chapter)) return;
      chapter.forEach((verse, verseIndex) => {
        const parsed = verseText(verse);
        if (!parsed) return;
        out.push({
          book,
          bookName,
          chapter: chapterIndex + 1,
          verse: parsed.n ?? verseIndex + 1,
          text: parsed.t,
        });
      });
    });
  }
  return out;
}

export function canonRootCandidates(cwd = process.cwd()): string[] {
  return [
    path.join(cwd, '..', 'canon'),
    path.join(cwd, 'canon'),
    path.join(cwd, 'data', 'canon'),
  ];
}

export function findCanonRoot(cwd = process.cwd()): string | null {
  for (const root of canonRootCandidates(cwd)) {
    if (existsSync(path.join(root, 'books.json')) && existsSync(path.join(root, 'texts'))) return root;
  }
  return null;
}

export function loadCanonBooks(root: string): CanonBookMeta[] {
  const parsed = JSON.parse(readFileSync(path.join(root, 'books.json'), 'utf8')) as BooksFile;
  return Array.isArray(parsed.books) ? parsed.books : [];
}

export function loadCanonVersesFromDisk(root: string): ParsedVerse[] {
  const books = loadCanonBooks(root);
  const textsDir = path.join(root, 'texts');
  const present = new Set(
    existsSync(textsDir) ? readdirSync(textsDir).filter((name) => /^\d+\.json$/.test(name)) : [],
  );
  const verses: ParsedVerse[] = [];
  for (const book of books) {
    const file = `${book.n}.json`;
    if (!present.has(file)) continue;
    const data = JSON.parse(readFileSync(path.join(textsDir, file), 'utf8')) as unknown;
    verses.push(...parseCanonTextFile(book.n, book.name, data));
  }
  return verses;
}

export async function loadCanonVersesFromPublic(fetchImpl: typeof fetch = fetch): Promise<ParsedVerse[]> {
  const booksRes = await fetchImpl(`${PUBLIC_CANON}/books.json`, { signal: AbortSignal.timeout(12_000) });
  if (!booksRes.ok) return [];
  const booksDoc = (await booksRes.json()) as BooksFile;
  const books = Array.isArray(booksDoc.books) ? booksDoc.books : [];
  const loaded = await Promise.all(books.map(async (book) => {
    try {
      const res = await fetchImpl(`${PUBLIC_CANON}/texts/${book.n}.json`, { signal: AbortSignal.timeout(12_000) });
      if (!res.ok) return [] as ParsedVerse[];
      return parseCanonTextFile(book.n, book.name, await res.json());
    } catch {
      return [] as ParsedVerse[];
    }
  }));
  return loaded.flat();
}

let cached: { at: number; verses: ParsedVerse[] } | null = null;
const CACHE_MS = 10 * 60 * 1000;

export async function loadCanonVerses(fetchImpl: typeof fetch = fetch, cwd = process.cwd()): Promise<ParsedVerse[]> {
  const now = Date.now();
  if (cached && now - cached.at < CACHE_MS) return cached.verses;
  const root = findCanonRoot(cwd);
  let verses = root ? loadCanonVersesFromDisk(root) : [];
  if (!verses.length) {
    try {
      verses = await loadCanonVersesFromPublic(fetchImpl);
    } catch {
      verses = [];
    }
  }
  cached = { at: now, verses };
  return verses;
}

export function searchCanonVerses(verses: ParsedVerse[], tokens: string[], limit = 40): ParsedVerse[] {
  if (!tokens.length) return [];
  const hits: ParsedVerse[] = [];
  for (const verse of verses) {
    const hay = verse.text.toLowerCase();
    const hit = tokens.some((token) => new RegExp(`(?:^|[^a-z0-9])${token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:[^a-z0-9]|$)`).test(hay));
    if (hit) {
      hits.push(verse);
      if (hits.length >= limit) break;
    }
  }
  return hits;
}

export function clearCanonCache(): void {
  cached = null;
}
