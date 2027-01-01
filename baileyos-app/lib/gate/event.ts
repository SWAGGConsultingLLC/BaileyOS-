/**
 * Categorical gate events. No IP, cookie, user agent, device, or token is stored.
 * Documented visit_events categories:
 *   shown      -> gate_shown
 *   yes        -> gate_yes
 *   no         -> gate_no
 *   backed_out -> backed_out
 */

import { allow as memoryAllow } from '../rateLimit';

export const GATE_EVENT_GATES = ['oasis', 'vercel_oasis', 'age_gate'] as const;
export type GateEventGate = (typeof GATE_EVENT_GATES)[number];

export const GATE_EVENT_NAMES = ['shown', 'yes', 'no', 'backed_out'] as const;
export type GateEventName = (typeof GATE_EVENT_NAMES)[number];

export const GATE_EVENT_CATEGORIES = ['gate_shown', 'gate_yes', 'gate_no', 'backed_out'] as const;
export type GateEventCategory = (typeof GATE_EVENT_CATEGORIES)[number];

export const GATE_EVENT_ORIGINS = [
  'https://www.swaggconsulting.com',
  'https://swaggconsulting.com',
  'https://baileyos-app.vercel.app',
] as const;

export const GATE_EVENT_BURST_LIMIT = 40;
export const GATE_EVENT_BURST_WINDOW_MS = 10_000;

export type GateEventStore = {
  record: (category: GateEventCategory) => Promise<void>;
};

export type GateEventDeps = {
  store?: GateEventStore;
  allowImpl?: (key: string, limit: number, windowMs: number) => boolean;
};

const EVENT_TO_CATEGORY: Record<GateEventName, GateEventCategory> = {
  shown: 'gate_shown',
  yes: 'gate_yes',
  no: 'gate_no',
  backed_out: 'backed_out',
};

export function isGateEventGate(value: unknown): value is GateEventGate {
  return typeof value === 'string' && (GATE_EVENT_GATES as readonly string[]).includes(value);
}

export function isGateEventName(value: unknown): value is GateEventName {
  return typeof value === 'string' && (GATE_EVENT_NAMES as readonly string[]).includes(value);
}

export function categoryForEvent(event: GateEventName): GateEventCategory {
  return EVENT_TO_CATEGORY[event];
}

export function isGateEventOrigin(origin: string | null): boolean {
  if (!origin) return false;
  return (GATE_EVENT_ORIGINS as readonly string[]).includes(origin);
}

export function parseGateEventBody(body: unknown): { gate: GateEventGate; event: GateEventName } | null {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  const record = body as Record<string, unknown>;
  const keys = Object.keys(record);
  if (keys.length !== 2 || !keys.includes('gate') || !keys.includes('event')) return null;
  if (!isGateEventGate(record.gate) || !isGateEventName(record.event)) return null;
  return { gate: record.gate, event: record.event };
}

export function gateEventCorsHeaders(origin: string | null, extra?: Record<string, string>): Headers {
  const headers = new Headers();
  headers.set('Vary', 'Origin');
  if (origin && isGateEventOrigin(origin)) {
    headers.set('Access-Control-Allow-Origin', origin);
  }
  if (extra) for (const [key, value] of Object.entries(extra)) headers.set(key, value);
  return headers;
}

function originAllowed(origin: string | null): boolean {
  if (!origin) return true;
  return isGateEventOrigin(origin);
}

function emptyResponse(origin: string | null, status: number, extra?: Record<string, string>): Response {
  return new Response(null, { status, headers: gateEventCorsHeaders(origin, extra) });
}

async function readBody(req: Request): Promise<unknown> {
  const text = await req.text();
  if (!text.trim()) return null;
  return JSON.parse(text) as unknown;
}

async function defaultStore(): Promise<GateEventStore> {
  const { admin } = await import('../supabaseAdmin');
  return {
    async record(category) {
      const { error } = await admin().rpc('record_gate_event', { p_category: category });
      if (error) throw new Error('record failed');
    },
  };
}

export async function handleGateEvent(req: Request, deps: GateEventDeps = {}): Promise<Response> {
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
  const body = parseGateEventBody(parsed);
  if (!body) return emptyResponse(origin, 400, { 'Cache-Control': 'no-store' });

  const allowImpl = deps.allowImpl || memoryAllow;
  if (!allowImpl('gate-event-burst', GATE_EVENT_BURST_LIMIT, GATE_EVENT_BURST_WINDOW_MS)) {
    return emptyResponse(origin, 204, { 'Cache-Control': 'no-store' });
  }

  try {
    const store = deps.store || await defaultStore();
    await store.record(categoryForEvent(body.event));
  } catch {
    return emptyResponse(origin, 503, { 'Cache-Control': 'no-store' });
  }
  return emptyResponse(origin, 204, { 'Cache-Control': 'no-store' });
}

export async function recordGateEventQuietly(
  gate: GateEventGate,
  event: GateEventName,
  store?: GateEventStore,
): Promise<void> {
  try {
    const db = store || await defaultStore();
    await db.record(categoryForEvent(event));
  } catch {
    // Counting must never block the gate itself.
  }
  void gate;
}
