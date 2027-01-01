import { allow as memoryAllow } from '../rateLimit';
import { clientIp, isAllowedOrigin, ORACLE_LIMITS } from '../oracle';
import { clientPassagesRejected, selectOraclePassages, canonGroundingInstructions } from './passages';

function requestOriginOf(req: Request): string | null {
  try { return new URL(req.url).origin; } catch { return null; }
}

function corsHeaders(origin: string | null, requestOrigin?: string | null): Headers {
  const headers = new Headers();
  headers.set('Vary', 'Origin');
  headers.set('Cache-Control', 'no-store');
  if (origin && isAllowedOrigin(origin, requestOrigin)) headers.set('Access-Control-Allow-Origin', origin);
  return headers;
}

function jsonResponse(origin: string | null, status: number, body: unknown, requestOrigin?: string | null): Response {
  const headers = corsHeaders(origin, requestOrigin);
  headers.set('Content-Type', 'application/json; charset=utf-8');
  return new Response(JSON.stringify(body), { status, headers });
}

export async function handleOraclePassages(req: Request, deps: {
  allowImpl?: (key: string, limit: number, windowMs: number) => boolean;
} = {}): Promise<Response> {
  const origin = req.headers.get('origin');
  const selfOrigin = requestOriginOf(req);
  const reply = (status: number, body: unknown) => jsonResponse(origin, status, body, selfOrigin);
  if (origin && !isAllowedOrigin(origin, selfOrigin)) {
    return jsonResponse(null, 403, { error: 'Origin is not allowed.', code: 'forbidden' }, selfOrigin);
  }
  if (req.method === 'OPTIONS') {
    const headers = corsHeaders(origin, selfOrigin);
    headers.set('Access-Control-Allow-Methods', 'POST, OPTIONS');
    headers.set('Access-Control-Allow-Headers', 'Content-Type');
    headers.set('Access-Control-Max-Age', '86400');
    return new Response(null, { status: 204, headers });
  }
  if (req.method !== 'POST') {
    return reply(405, { error: 'Use POST.', code: 'bad_request' });
  }
  const allowImpl = deps.allowImpl || memoryAllow;
  if (!allowImpl('oracle-passages:' + clientIp(req), ORACLE_LIMITS.rateLimit, ORACLE_LIMITS.rateWindowMs)) {
    return reply(429, {
      error: 'Too many oracle requests from this network. Try again in a few minutes.',
      code: 'rate_limit',
    });
  }
  const declared = Number(req.headers.get('content-length') || 0);
  if (Number.isFinite(declared) && declared > ORACLE_LIMITS.maxBodyBytes) {
    return reply(400, { error: 'Request body is too large.', code: 'bad_request' });
  }
  let payload: unknown;
  try { payload = await req.json(); } catch {
    return reply(400, { error: 'Request body must be JSON.', code: 'bad_request' });
  }
  if (clientPassagesRejected(payload)) {
    return reply(400, {
      error: 'Passages are chosen on the server from the Canon texts on hand.',
      code: 'bad_request',
    });
  }
  const query = payload && typeof payload === 'object' && !Array.isArray(payload) && typeof (payload as { query?: unknown }).query === 'string'
    ? (payload as { query: string }).query
    : '';
  if (!query.trim()) {
    return reply(400, { error: 'query must be a non-empty string.', code: 'bad_request' });
  }
  if (query.length > ORACLE_LIMITS.maxMessageChars) {
    return reply(400, { error: 'A message is too long.', code: 'bad_request' });
  }
  const selection = selectOraclePassages(query);
  return reply(200, {
    query: selection.query,
    passages: selection.passages,
    noMatch: selection.noMatch,
    missingBooks: selection.missingBooks,
    note: selection.note,
    grounding: canonGroundingInstructions(selection),
  });
}
