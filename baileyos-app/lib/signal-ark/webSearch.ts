/** Visitor-side web search links for Signal Ark. No server call, no tracking. */

export const WEB_SEARCH_QUERY_LIMIT = 200;
export const WEB_SEARCH_LABEL = 'Search the web';
export const WEB_SEARCH_NOTE = 'Web results are from outside the 81 Canon. Check them against the passages above.';
export const DUCKDUCKGO_SEARCH = 'https://duckduckgo.com/?q=';
export const GOOGLE_SEARCH = 'https://www.google.com/search?q=';

export function clipWebSearchQuery(query: unknown): string {
  const clean = String(query ?? '').replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  if (clean.length <= WEB_SEARCH_QUERY_LIMIT) return clean;
  const cut = clean.slice(0, WEB_SEARCH_QUERY_LIMIT);
  const last = cut.lastIndexOf(' ');
  return (last > 40 ? cut.slice(0, last) : cut).trim();
}

export function webSearchVisible(query: unknown): boolean {
  return clipWebSearchQuery(query).length > 0;
}

export function duckDuckGoSearchUrl(query: unknown): string | null {
  const clipped = clipWebSearchQuery(query);
  if (!clipped) return null;
  return DUCKDUCKGO_SEARCH + encodeURIComponent(clipped);
}

export function googleSearchUrl(query: unknown): string | null {
  const clipped = clipWebSearchQuery(query);
  if (!clipped) return null;
  return GOOGLE_SEARCH + encodeURIComponent(clipped);
}
