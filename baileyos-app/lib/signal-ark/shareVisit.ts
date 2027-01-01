/**
 * Categorical Signal Ark share counts. No IP, cookie, user agent, device, or token.
 * Categories: share_linkedin, share_x, share_facebook, share_reddit, share_email, share_copy, share_native.
 */

import { allow as memoryAllow } from '../rateLimit';

export const SHARE_VISIT_CATEGORIES = [
  'share_linkedin',
  'share_x',
  'share_facebook',
  'share_reddit',
  'share_email',
  'share_copy',
  'share_native',
] as const;
export type ShareVisitCategory = (typeof SHARE_VISIT_CATEGORIES)[number];

export const SHARE_VISIT_ORIGINS = [
  'https://baileyos-app.vercel.app',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
] as const;

export const SHARE_VISIT_BURST_LIMIT = 40;
export const SHARE_VISIT_BURST_WINDOW_MS = 10_000;

export type ShareVisitStore = {
  record: (category: ShareVisitCategory) => Promise<void>;
};

export type ShareVisitDeps = {
  store?: ShareVisitStore;
  allowImpl?: (key: string, limit: number, windowMs: number) => boolean;
};

export function isShareVisitCategory(value: unknown): value is ShareVisitCategory {
  return typeof value === 'string' && (SHARE_VISIT_CATEGORIES as readonly string[]).includes(value);
}

export function isShareVisitOrigin(origin: string | null): boolean {
  if (!origin) return false;
  return (SHARE_VISIT_ORIGINS as readonly string[]).includes(origin);
}

export function parseShareVisitBody(body: unknown): ShareVisitCategory | null {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  const record = body as Record<string, unknown>;
  const keys = Object.keys(record);
  if (keys.length !== 1 || keys[0] !== 'category') return null;
  return isShareVisitCategory(record.category) ? record.category : null;
}

export function shareVisitCorsHeaders(origin: string | null, extra?: Record<string, string>): Headers {
  const headers = new Headers();
  headers.set('Vary', 'Origin');
  if (origin && isShareVisitOrigin(origin)) {
    headers.set('Access-Control-Allow-Origin', origin);
  }
  if (extra) for (const [key, value] of Object.entries(extra)) headers.set(key, value);
  return headers;
}

function originAllowed(origin: string | null): boolean {
  if (!origin) return true;
  return isShareVisitOrigin(origin);
}

function emptyResponse(origin: string | null, status: number, extra?: Record<string, string>): Response {
  return new Response(null, { status, headers: shareVisitCorsHeaders(origin, extra) });
}

async function readBody(req: Request): Promise<unknown> {
  const text = await req.text();
  if (!text.trim()) return null;
  return JSON.parse(text) as unknown;
}

async function defaultStore(): Promise<ShareVisitStore> {
  const { admin } = await import('../supabaseAdmin');
  return {
    async record(category) {
      const { error } = await admin().rpc('record_signal_ark_share', { p_category: category });
      if (error) throw new Error('record failed');
    },
  };
}

export async function handleShareVisit(req: Request, deps: ShareVisitDeps = {}): Promise<Response> {
  const origin = req.headers.get('origin');
  if (!originAllowed(origin)) return emptyResponse(null, 403);
  if (req.method === 'OPTIONS') {
    return emptyResponse(origin, 204, {
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '86400',
      'Cache-Control': 'no-store',
    });
  }
  if (req.method !== 'POST') {
    return emptyResponse(origin, 405, { Allow: 'POST, OPTIONS', 'Cache-Control': 'no-store' });
  }

  let parsed: unknown;
  try {
    parsed = await readBody(req);
  } catch {
    return emptyResponse(origin, 400, { 'Cache-Control': 'no-store' });
  }
  const category = parseShareVisitBody(parsed);
  if (!category) return emptyResponse(origin, 400, { 'Cache-Control': 'no-store' });

  const allowImpl = deps.allowImpl || memoryAllow;
  if (!allowImpl('signal-ark-share-burst', SHARE_VISIT_BURST_LIMIT, SHARE_VISIT_BURST_WINDOW_MS)) {
    return emptyResponse(origin, 204, { 'Cache-Control': 'no-store' });
  }

  try {
    const store = deps.store || await defaultStore();
    await store.record(category);
  } catch {
    return emptyResponse(origin, 204, { 'Cache-Control': 'no-store' });
  }
  return emptyResponse(origin, 204, { 'Cache-Control': 'no-store' });
}
