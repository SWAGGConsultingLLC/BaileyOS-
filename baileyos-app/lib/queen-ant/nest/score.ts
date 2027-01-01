import type { CanonVerseHit, NestSignal } from './types';

const STOP = new Set(['the', 'and', 'for', 'with', 'from', 'that', 'this', 'into', 'over']);

export function queryTokens(query: string): string[] {
  const seen = new Set<string>();
  const tokens: string[] = [];
  for (const raw of query.toLowerCase().split(/[^a-z0-9]+/)) {
    if (raw.length < 3 || STOP.has(raw) || seen.has(raw)) continue;
    seen.add(raw);
    tokens.push(raw);
  }
  return tokens;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Whole-token match so "grand" does not hit "Rio Grande" or "grandmother". */
export function textMentions(text: string, tokens: string[]): boolean {
  if (!tokens.length) return true;
  const hay = text.toLowerCase();
  return tokens.some((token) => new RegExp(`(?:^|[^a-z0-9])${escapeRegExp(token)}(?:[^a-z0-9]|$)`).test(hay));
}

export function signalHaystack(row: NestSignal): string {
  return `${row.source} ${row.kind} ${row.summary} ${row.ref} ${row.region_h3 ?? ''}`;
}

export function matchingSources(
  signals: NestSignal[],
  canon: CanonVerseHit[],
  tokens: string[],
): Set<string> {
  const sources = new Set<string>();
  for (const row of signals) {
    if (textMentions(signalHaystack(row), tokens)) sources.add(row.source);
  }
  if (canon.some((hit) => textMentions(`${hit.bookName} ${hit.text}`, tokens))) {
    sources.add('canon_81');
  }
  return sources;
}

/** Independent sources that mention the same query tokens in the current match set. */
export function agreementScore(sources: Set<string>): number {
  return sources.size;
}

export function resultAgreement(
  haystack: string,
  tokens: string[],
  signals: NestSignal[],
  canon: CanonVerseHit[],
): number {
  if (!tokens.length) {
    const sources = new Set(signals.map((row) => row.source));
    if (canon.length) sources.add('canon_81');
    return sources.size;
  }
  const localTokens = tokens.filter((token) => haystack.toLowerCase().includes(token));
  const use = localTokens.length ? localTokens : tokens;
  return agreementScore(matchingSources(signals, canon, use));
}
