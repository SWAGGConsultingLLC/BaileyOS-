import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { CanonScan } from './scan';

let cached: CanonScan | null = null;

export function inquiryIndexPath(): string {
  return path.join(process.cwd(), 'data/signal-ark/inquiry-index.json');
}

/** The committed scan of the 81 Canon. Built from canon/books.json and canon/texts. */
export function loadInquiryIndex(): CanonScan {
  if (cached) return cached;
  cached = JSON.parse(readFileSync(inquiryIndexPath(), 'utf8')) as CanonScan;
  return cached;
}
