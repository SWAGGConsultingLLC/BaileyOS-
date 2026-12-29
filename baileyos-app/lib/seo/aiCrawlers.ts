/** Named AI crawlers blocked from the site. Search bots and LinkedIn stay allowed. */

export const AI_CRAWLER_AGENTS = [
  'ClaudeBot',
  'Claude-SearchBot',
  'anthropic-ai',
  'Claude-Web',
  'GPTBot',
  'ChatGPT-User',
  'OAI-SearchBot',
  'CCBot',
  'Google-Extended',
  'Applebot-Extended',
  'PerplexityBot',
  'Perplexity-User',
  'Bytespider',
  'Amazonbot',
  'meta-externalagent',
  'FacebookBot',
  'cohere-ai',
  'Diffbot',
  'ImagesiftBot',
  'Omgilibot',
  'YouBot',
  'Timpibot',
] as const;

export const AI_CRAWLER_DENY = 'Access by AI crawlers is not permitted.';
export const AI_ROBOTS_TAG = 'noai, noimageai';

export function isAiCrawler(userAgent: string | null | undefined): boolean {
  const ua = (userAgent ?? '').toLowerCase();
  if (!ua) return false;
  return AI_CRAWLER_AGENTS.some(name => ua.includes(name.toLowerCase()));
}

export function withAiRobotsTag(existing?: string | null): string {
  const current = (existing ?? '').trim();
  if (!current) return AI_ROBOTS_TAG;
  if (/\bnoai\b/i.test(current) && /\bnoimageai\b/i.test(current)) return current;
  return `${current}, ${AI_ROBOTS_TAG}`;
}
