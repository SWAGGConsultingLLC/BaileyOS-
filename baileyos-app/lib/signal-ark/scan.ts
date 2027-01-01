import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

export const INQUIRY_NAMES = ['Enoch', 'Jacob', 'Ezekiel', 'Jonah'] as const;
export type InquiryName = (typeof INQUIRY_NAMES)[number];
export const INQUIRY_GROUP = 'Inhabitation';

export type CanonBook = { n: number; name: string; division: string; hasText: boolean };

export type CanonHit = {
  book: number;
  bookName: string;
  chapter: number;
  verse: number | string;
  text: string;
  names: InquiryName[];
};

export type CanonScan = { books: CanonBook[]; hits: CanonHit[] };

const PATTERNS = INQUIRY_NAMES.map(name => ({ name, re: new RegExp(`\\b${name}\\b`) }));

/** String verses use the 1-based index. Charles {n, t} verses keep his label, including lettered ones. */
export function readVerse(verse: unknown, verseIndex: number): { verse: number | string; text: string } | null {
  if (typeof verse === 'string') return { verse: verseIndex + 1, text: verse };
  if (!verse || typeof verse !== 'object' || Array.isArray(verse)) return null;
  const row = verse as { n?: unknown; t?: unknown };
  if (typeof row.t !== 'string' || !row.t) return null;
  const label = row.n == null || row.n === '' ? String(verseIndex + 1) : String(row.n);
  const numeric = /^[0-9]+$/.test(label) ? Number(label) : label;
  return { verse: numeric, text: row.t };
}

type BooksFile = { books: { n: number; name: string; division: string }[]; has: number[] };
type TextFile = { parts?: { chapters?: unknown[] }[] };

/** Reads the 81 Canon shelf and keeps only lines that name an Inhabitation inquiry. */
export function scanCanon(root: string): CanonScan {
  const booksDoc = JSON.parse(readFileSync(path.join(root, 'books.json'), 'utf8')) as BooksFile;
  const has = new Set(booksDoc.has);
  const books: CanonBook[] = booksDoc.books.map(book => ({
    n: book.n,
    name: book.name,
    division: book.division,
    hasText: has.has(book.n),
  }));
  const hits: CanonHit[] = [];
  for (const book of books) {
    if (!book.hasText) continue;
    const file = path.join(root, 'texts', `${book.n}.json`);
    if (!existsSync(file)) continue;
    const data = JSON.parse(readFileSync(file, 'utf8')) as TextFile;
    for (const part of data.parts || []) {
      (part.chapters || []).forEach((chapter, chapterIndex) => {
        if (!Array.isArray(chapter)) return;
        chapter.forEach((verse, verseIndex) => {
          const parsed = readVerse(verse, verseIndex);
          if (!parsed) return;
          const names = PATTERNS.filter(pattern => pattern.re.test(parsed.text)).map(pattern => pattern.name);
          if (!names.length) return;
          hits.push({
            book: book.n,
            bookName: book.name,
            chapter: chapterIndex + 1,
            verse: parsed.verse,
            text: parsed.text,
            names,
          });
        });
      });
    }
  }
  return { books, hits };
}

export function homeBook(name: InquiryName, books: CanonBook[]): CanonBook | null {
  const re = new RegExp(`\\b${name}\\b`);
  return books.find(book => re.test(book.name)) ?? null;
}
