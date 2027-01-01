/**
 * One roof for the suite.
 * Open paths stay reachable with no suite session.
 * Session paths require a Google, X, LinkedIn, or Facebook suite sign-in.
 * Oasis paths require that sign-in and the 18+ step.
 * The 18+ step is a cookie on this host. It does not write an age row.
 */

import { isRestoredPage } from '../restored-pages/catalog';

export const SUITE_COOKIE = 'baileyos_suite';
export const OASIS_COOKIE = 'baileyos_oasis';
export { AGE_GATE_COOKIE } from '../restored-pages/agePass';
export const GATE_NEXT_KEY = 'baileyos_gate_next';
export const LAUNCH_PATH = '/launch';

export type GateKind = 'open' | 'session' | 'oasis';

export type GateOutcome =
  | { action: 'allow'; noindex: boolean }
  | { action: 'redirect'; location: string; noindex: true }
  | { action: 'unauthorized'; noindex: true };

const OPEN_EXACT = new Set([
  '/',
  '/gate',
  '/brewing',
  '/api/place',
  '/api/placements',
  '/api/link',
  '/api/oracle',
  '/api/retention',
  '/api/suite',
  '/api/gate/session',
  '/api/gate/event',
  '/api/age-gate/override',
  '/api/nest/search',
  '/data-nest',
]);

const SESSION_PREFIXES = [
  '/data-nest/verify',
  '/landing-stone',
  '/ui-view',
  '/steward',
  '/signal-ark/steward',
  '/launch',
  '/oasis',
  '/members',
  '/messages',
  '/api/data-nest',
  '/api/landing-stone',
  '/api/steward',
  '/api/signal-ark/steward',
  '/api/members',
  '/api/messages',
  '/api/gate/oasis',
  '/api/gate/seat',
  '/api/living-archive',
];

const OASIS_PREFIXES = ['/mission-control', '/living-archive'];

export const LAUNCH_ROOMS = [
  { href: '/data-nest', title: 'Data Nest', detail: 'Live weather, road and safety alerts.' },
  { href: '/landing-stone', title: 'Landing Stone', detail: 'Continuity module for operation Red Robin.' },
  { href: '/landing-stone/workspace', title: 'Landing Stone workspace', detail: 'Shared handover brief, seats, witness log, and steward review.' },
  { href: '/landing-stone/cockpit', title: 'Steward cockpit', detail: 'The lights, and the steward view.' },
  { href: '/ui-view', title: '3D compass ui.view', detail: 'Pitched compass cockpit framed on your saved place.' },
  { href: '/steward', title: 'Steward report', detail: 'The consensus report. Access still comes from the existing grant.' },
  { href: '/signal-ark', title: 'Signal Ark', detail: 'Signals inside the suite.' },
  { href: '/mission-control', title: 'Mission Control', detail: 'Command room for the active corridor. Opens after the 18+ step.' },
  { href: '/living-archive', title: 'Living Archive', detail: 'Fish game, 28-day retention, and closed-cycle records. Opens after the 18+ step.' },
  { href: '/members', title: 'Members', detail: 'Member cards and optional profile links. Hidden until you choose to be visible.' },
  { href: '/messages', title: 'Messages', detail: 'Private messages with another visible member. Kept for 28 days.' },
] as const;

export function normalizePath(pathname: string): string {
  if (!pathname.startsWith('/')) return '/';
  if (pathname.length > 1 && pathname.endsWith('/')) return pathname.slice(0, -1);
  return pathname;
}

function startsWithPath(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(prefix + '/');
}

/** Public ARK log paths stay open. Mission Control itself does not. */
function isPublicArkLog(pathname: string): boolean {
  return startsWithPath(pathname, '/ark') || startsWithPath(pathname, '/mission-control/ark-dashboard');
}

export function gateKind(pathname: string): GateKind {
  const path = normalizePath(pathname);
  if (OPEN_EXACT.has(path) || isPublicArkLog(path)) return 'open';
  if (startsWithPath(path, '/canon')) return 'open';
  if (startsWithPath(path, '/suite')) return 'open';
  if (startsWithPath(path, '/brew')) return 'open';
  if (startsWithPath(path, '/api/brew')) return 'open';
  if (startsWithPath(path, '/api/suite')) return 'open';
  if (startsWithPath(path, '/api/retention')) return 'open';
  if (startsWithPath(path, '/api/canon')) return 'open';
  if (isRestoredPage(path)) return 'session';
  if (OASIS_PREFIXES.some(prefix => startsWithPath(path, prefix))) return 'oasis';
  if (SESSION_PREFIXES.some(prefix => startsWithPath(path, prefix))) return 'session';
  return 'open';
}

export function gateOutcome(input: { pathname: string; hasSession: boolean; oasisMatches: boolean }): GateOutcome {
  const path = normalizePath(input.pathname);
  const kind = gateKind(path);
  if (kind === 'open') return { action: 'allow', noindex: path === '/gate' };
  const api = path.startsWith('/api/');
  if (!input.hasSession) {
    if (api) return { action: 'unauthorized', noindex: true };
    return { action: 'redirect', location: `/gate?next=${encodeURIComponent(path)}`, noindex: true };
  }
  if (kind === 'oasis' && !input.oasisMatches) {
    if (api) return { action: 'unauthorized', noindex: true };
    return { action: 'redirect', location: `/oasis?next=${encodeURIComponent(path)}`, noindex: true };
  }
  return { action: 'allow', noindex: true };
}

/**
 * Absolute redirect on the host that received the request.
 * A bad host returns null so the caller can fall back to the platform URL.
 */
export function redirectUrl(input: { host: string | null; proto: string | null; location: string }): string | null {
  const host = (input.host || '').split(',')[0].trim();
  const proto = (input.proto || 'https').split(',')[0].trim().toLowerCase();
  if (!host || /[\s/\\@]/.test(host) || host.length > 253) return null;
  const scheme = proto === 'http' ? 'http' : 'https';
  try {
    return new URL(input.location, `${scheme}://${host}`).toString();
  } catch {
    return null;
  }
}

/**
 * True when a person opened the URL in a browser.
 * Programmatic clients send no Accept, a wildcard Accept, or JSON, and stay on the JSON lock.
 */
export function prefersHtmlDocument(accept: string | null | undefined): boolean {
  if (!accept || !accept.trim()) return false;
  const entries = accept.split(',').map(part => {
    const [rawType, ...params] = part.trim().split(';');
    const type = rawType.trim().toLowerCase();
    let q = 1;
    for (const param of params) {
      const [key, value] = param.trim().split('=');
      if (key.trim().toLowerCase() === 'q') {
        const n = Number(value);
        if (Number.isFinite(n)) q = n;
      }
    }
    return { type, q };
  }).filter(entry => entry.type);
  const html = Math.max(
    0,
    ...entries.filter(entry => entry.type === 'text/html' || entry.type === 'application/xhtml+xml').map(entry => entry.q),
  );
  if (html <= 0) return false;
  const json = Math.max(
    0,
    ...entries.filter(entry => entry.type === 'application/json' || entry.type === 'text/json').map(entry => entry.q),
  );
  return html > json;
}

/**
 * After a browser hits a locked Landing Stone API, send the person to the matching page.
 * Unknown Landing Stone API paths fall back to the Landing Stone home.
 */
export function landingStonePageForApi(pathname: string): string | null {
  const path = normalizePath(pathname);
  if (!startsWithPath(path, '/api/landing-stone')) return null;
  if (startsWithPath(path, '/api/landing-stone/workspace')) return '/landing-stone/workspace';
  if (startsWithPath(path, '/api/landing-stone/cockpit')) return '/landing-stone/cockpit';
  return '/landing-stone';
}

/** Human page to open after a browser hits a gated API. Open APIs return null. */
export function pageForGatedApi(pathname: string): string | null {
  const path = normalizePath(pathname);
  if (!path.startsWith('/api/')) return null;
  if (gateKind(path) === 'open') return null;
  const landing = landingStonePageForApi(path);
  if (landing) return landing;
  if (startsWithPath(path, '/api/signal-ark/steward')) return '/signal-ark/steward';
  if (startsWithPath(path, '/api/signal-ark')) return '/signal-ark';
  if (startsWithPath(path, '/api/steward')) return '/steward';
  if (startsWithPath(path, '/api/data-nest')) return '/data-nest';
  if (startsWithPath(path, '/api/gate/oasis')) return '/oasis';
  if (startsWithPath(path, '/api/living-archive')) return '/living-archive';
  if (startsWithPath(path, '/api/gate/seat')) return '/launch';
  if (startsWithPath(path, '/api/members')) return '/members';
  if (startsWithPath(path, '/api/messages')) return '/messages';
  return LAUNCH_PATH;
}

/** Room name for the shared access page. */
export function roomLabel(pathname: string): string {
  const path = normalizePath(pathname);
  if (isRestoredPage(path)) return 'BaileyOS docs';
  if (startsWithPath(path, '/landing-stone')) return 'Landing Stone';
  if (startsWithPath(path, '/signal-ark')) return 'Signal Ark';
  if (startsWithPath(path, '/mission-control')) return 'Mission Control';
  if (startsWithPath(path, '/living-archive')) return 'Living Archive';
  if (startsWithPath(path, '/data-nest')) return 'Data Nest';
  if (startsWithPath(path, '/ui-view')) return '3D compass';
  if (startsWithPath(path, '/steward')) return 'Steward report';
  if (startsWithPath(path, '/oasis')) return 'Mission Control and Living Archive';
  if (startsWithPath(path, '/launch')) return 'BaileyOS';
  if (startsWithPath(path, '/members')) return 'Members';
  if (startsWithPath(path, '/messages')) return 'Messages';
  if (startsWithPath(path, '/moon')) return 'Moon calendar';
  return 'this room';
}

/** True for the public moon calendar and its day pages. */
export function isMoonPath(pathname: string): boolean {
  return startsWithPath(normalizePath(pathname), '/moon');
}

/** Same-origin path only. Query, hash, and scheme are dropped so this cannot be an open redirect. */
export function safeNextPath(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  if (value.length < 1 || value.length > 200) return null;
  if (!value.startsWith('/') || value.startsWith('//')) return null;
  if (/[\u0000-\u0020\\%]/.test(value)) return null;
  if (value.includes('://') || value.includes('..')) return null;
  const path = normalizePath(value.split('?')[0].split('#')[0]);
  if (path === '/gate') return null;
  return path;
}

/** Same-origin next path, with a gated API rewritten to the matching room page. */
export function humanNextPath(value: unknown): string | null {
  const path = safeNextPath(value);
  if (!path) return null;
  return pageForGatedApi(path) ?? path;
}

/**
 * Same-site moon return path only.
 * Query, hash, scheme, and non-moon destinations are rejected so this cannot be an open redirect.
 */
export function moonReturnPath(value: unknown): string | null {
  const path = humanNextPath(value);
  if (!path || !isMoonPath(path)) return null;
  return path;
}
