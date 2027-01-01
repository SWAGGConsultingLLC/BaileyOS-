import { allow as memoryAllow } from '../rateLimit';

export const CANON_VISIT_CATEGORIES = ['canon_reader', 'canon_app', 'canon_download'] as const;
export type CanonVisitCategory = (typeof CANON_VISIT_CATEGORIES)[number];

export const CANON_VISIT_ORIGINS = [
  'https://os.swaggconsulting.com',
  'https://swaggconsultingllc.github.io',
] as const;

export const CANON_VISIT_SINCE = '2027-01-01';
export const CANON_VISIT_BURST_LIMIT = 40;
export const CANON_VISIT_BURST_WINDOW_MS = 10_000;
export const CANON_TOTAL_CACHE = 'public, max-age=300';

export const CANON_VISIT_NOTE =
  'This counter records page opens by category. It does not count unique people. JavaScript bots may inflate the totals. Do Not Track and Global Privacy Control are respected, so those visits are not counted. No IP, cookie, user agent, device, or chapter is stored. Event rows older than 28 days are deleted. Running totals stay.';

export type CanonBookTotal = { book: string; count: number };

export type CanonVisitStore = {
  record: (category: CanonVisitCategory) => Promise<void>;
  totals: () => Promise<Record<CanonVisitCategory, number>>;
  since: () => Promise<string>;
  recent: () => Promise<Array<{ category: CanonVisitCategory; createdAt: string }>>;
  earlierByBook: () => Promise<CanonBookTotal[]>;
};

export function publicBookTotals(rows: Array<{ book?: unknown; count?: unknown }>): CanonBookTotal[] {
  const out: CanonBookTotal[] = [];
  for (const row of rows) {
    if (typeof row.book !== 'string' || !row.book.trim()) continue;
    const count = typeof row.count === 'number' ? row.count : Number(row.count);
    if (!Number.isFinite(count) || count <= 0) continue;
    out.push({ book: row.book, count });
  }
  return out;
}

export type CanonVisitDeps = {
  store?: CanonVisitStore;
  allowImpl?: (key: string, limit: number, windowMs: number) => boolean;
};

export function isCanonVisitCategory(value: unknown): value is CanonVisitCategory {
  return typeof value === 'string' && (CANON_VISIT_CATEGORIES as readonly string[]).includes(value);
}

export function isCanonVisitOrigin(origin: string | null): boolean {
  if (!origin) return false;
  return (CANON_VISIT_ORIGINS as readonly string[]).includes(origin);
}

export function parseCanonVisitBody(body: unknown): CanonVisitCategory | null {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  const record = body as Record<string, unknown>;
  const keys = Object.keys(record);
  if (keys.length !== 1 || keys[0] !== 'category') return null;
  return isCanonVisitCategory(record.category) ? record.category : null;
}

export function canonCorsHeaders(origin: string | null, extra?: Record<string, string>): Headers {
  const headers = new Headers();
  headers.set('Vary', 'Origin');
  if (origin && isCanonVisitOrigin(origin)) {
    headers.set('Access-Control-Allow-Origin', origin);
    headers.set('Access-Control-Allow-Credentials', 'true');
  }
  if (extra) for (const [key, value] of Object.entries(extra)) headers.set(key, value);
  return headers;
}

function originAllowed(origin: string | null): boolean {
  if (!origin) return true;
  return isCanonVisitOrigin(origin);
}

function emptyResponse(origin: string | null, status: number, extra?: Record<string, string>): Response {
  return new Response(null, { status, headers: canonCorsHeaders(origin, extra) });
}

function jsonResponse(origin: string | null, status: number, body: unknown, extra?: Record<string, string>): Response {
  const headers = canonCorsHeaders(origin, extra);
  headers.set('Content-Type', 'application/json; charset=utf-8');
  return new Response(JSON.stringify(body), { status, headers });
}

export function sumCanonTotals(totals: Record<CanonVisitCategory, number>): number {
  return CANON_VISIT_CATEGORIES.reduce((sum, category) => sum + (totals[category] || 0), 0);
}

export function emptyCanonTotals(): Record<CanonVisitCategory, number> {
  return { canon_reader: 0, canon_app: 0, canon_download: 0 };
}

export function utcDay(iso: string): string {
  return iso.slice(0, 10);
}

export function last28DaysByDay(
  events: Array<{ category: CanonVisitCategory; createdAt: string }>,
  now = new Date(),
): Array<{ day: string; canon_reader: number; canon_app: number; canon_download: number; total: number }> {
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  start.setUTCDate(start.getUTCDate() - 27);
  const days: Array<{ day: string; canon_reader: number; canon_app: number; canon_download: number; total: number }> = [];
  const index = new Map<string, (typeof days)[number]>();
  for (let i = 0; i < 28; i += 1) {
    const dayDate = new Date(start);
    dayDate.setUTCDate(start.getUTCDate() + i);
    const day = dayDate.toISOString().slice(0, 10);
    const row = { day, canon_reader: 0, canon_app: 0, canon_download: 0, total: 0 };
    days.push(row);
    index.set(day, row);
  }
  for (const event of events) {
    if (!isCanonVisitCategory(event.category)) continue;
    const row = index.get(utcDay(event.createdAt));
    if (!row) continue;
    row[event.category] += 1;
    row.total += 1;
  }
  return days;
}

async function defaultStore(): Promise<CanonVisitStore> {
  const { admin } = await import('../supabaseAdmin');
  return {
    async record(category) {
      const { error } = await admin().rpc('record_canon_visit', { p_category: category });
      if (error) throw new Error('record failed');
    },
    async totals() {
      const { data, error } = await admin()
        .from('visit_category_totals')
        .select('category, total')
        .in('category', [...CANON_VISIT_CATEGORIES]);
      if (error) throw new Error('totals failed');
      const totals = emptyCanonTotals();
      for (const row of data || []) {
        if (isCanonVisitCategory(row.category) && typeof row.total === 'number') {
          totals[row.category] = row.total;
        }
      }
      return totals;
    },
    async since() {
      const { data, error } = await admin()
        .from('canon_visit_counter')
        .select('since')
        .eq('id', true)
        .maybeSingle();
      if (error) throw new Error('since failed');
      return typeof data?.since === 'string' ? data.since : CANON_VISIT_SINCE;
    },
    async recent() {
      const since = new Date(Date.now() - 28 * 24 * 60 * 60 * 1000).toISOString();
      const { data, error } = await admin()
        .from('visit_events')
        .select('category, created_at')
        .in('category', [...CANON_VISIT_CATEGORIES])
        .gte('created_at', since);
      if (error) throw new Error('recent failed');
      return (data || [])
        .filter((row): row is { category: CanonVisitCategory; created_at: string } => (
          isCanonVisitCategory(row.category) && typeof row.created_at === 'string'
        ))
        .map(row => ({ category: row.category, createdAt: row.created_at }));
    },
    async earlierByBook() {
      const { data, error } = await admin().rpc('canon_reads_book_totals');
      if (error) throw new Error('earlier failed');
      return publicBookTotals(Array.isArray(data) ? data : []);
    },
  };
}

export async function handleCanonVisit(req: Request, deps: CanonVisitDeps = {}): Promise<Response> {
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
  if (req.method !== 'POST') return emptyResponse(origin, 405, { Allow: 'POST, OPTIONS', 'Cache-Control': 'no-store' });

  let parsed: unknown;
  try {
    parsed = await req.json();
  } catch {
    return emptyResponse(origin, 400, { 'Cache-Control': 'no-store' });
  }
  const category = parseCanonVisitBody(parsed);
  if (!category) return emptyResponse(origin, 400, { 'Cache-Control': 'no-store' });

  const allowImpl = deps.allowImpl || memoryAllow;
  if (!allowImpl('canon-visit-burst', CANON_VISIT_BURST_LIMIT, CANON_VISIT_BURST_WINDOW_MS)) {
    return emptyResponse(origin, 204, { 'Cache-Control': 'no-store' });
  }

  try {
    const store = deps.store || await defaultStore();
    await store.record(category);
  } catch {
    return emptyResponse(origin, 503, { 'Cache-Control': 'no-store' });
  }
  return emptyResponse(origin, 204, { 'Cache-Control': 'no-store' });
}

export async function handleCanonTotal(req: Request, deps: CanonVisitDeps = {}): Promise<Response> {
  const origin = req.headers.get('origin');
  if (!originAllowed(origin)) return jsonResponse(null, 403, { error: 'Origin is not allowed.' });
  if (req.method === 'OPTIONS') {
    return emptyResponse(origin, 204, {
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '86400',
      'Cache-Control': CANON_TOTAL_CACHE,
    });
  }
  if (req.method !== 'GET') return jsonResponse(origin, 405, { error: 'Use GET.' }, { Allow: 'GET, OPTIONS' });
  try {
    const store = deps.store || await defaultStore();
    const totals = await store.totals();
    const since = await store.since();
    let earlierByBook: CanonBookTotal[] = [];
    try {
      earlierByBook = publicBookTotals(await store.earlierByBook());
    } catch {
      earlierByBook = [];
    }
    return jsonResponse(
      origin,
      200,
      { total: sumCanonTotals(totals), since, earlierByBook },
      { 'Cache-Control': CANON_TOTAL_CACHE },
    );
  } catch {
    return jsonResponse(origin, 503, { error: 'The total could not be read.' }, { 'Cache-Control': 'no-store' });
  }
}

export async function readCanonVisitReport(store?: CanonVisitStore) {
  const db = store || await defaultStore();
  const totals = await db.totals();
  const events = await db.recent();
  return {
    totals,
    total: sumCanonTotals(totals),
    since: await db.since(),
    days: last28DaysByDay(events),
    note: CANON_VISIT_NOTE,
  };
}
