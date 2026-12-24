/**
 * One roof for the suite.
 * Open paths stay reachable with no suite session.
 * Session paths require the LinkedIn suite sign-in.
 * Oasis paths require that sign-in and the 18+ step.
 * The 18+ step is a cookie on this host. It does not write an age row.
 */

export const SUITE_COOKIE = 'baileyos_suite';
export const OASIS_COOKIE = 'baileyos_oasis';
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
]);

const SESSION_PREFIXES = [
  '/data-nest',
  '/landing-stone',
  '/ui-view',
  '/steward',
  '/signal-ark',
  '/launch',
  '/oasis',
  '/api/data-nest',
  '/api/landing-stone',
  '/api/steward',
  '/api/signal-ark',
  '/api/gate/oasis',
];

const OASIS_PREFIXES = ['/mission-control', '/living-archive'];

export const LAUNCH_ROOMS = [
  { href: '/data-nest', title: 'Data Nest', detail: 'Live weather, road and safety alerts.' },
  { href: '/landing-stone', title: 'Landing Stone', detail: 'Continuity module for operation Red Robin.' },
  { href: '/landing-stone/workspace', title: 'Landing Stone workspace', detail: 'Shared handover brief, seats, witness log, and steward review.' },
  { href: '/landing-stone/cockpit', title: 'Steward cockpit', detail: 'The lights, and the steward view.' },
  { href: '/ui-view', title: '3D compass ui.view', detail: 'Pitched compass cockpit over Grand Junction, CO.' },
  { href: '/steward', title: 'Steward report', detail: 'The consensus report. Access still comes from the existing grant.' },
  { href: '/signal-ark', title: 'Signal Ark', detail: 'Signals inside the suite.' },
  { href: '/mission-control', title: 'Mission Control', detail: 'Command room for the active corridor. Opens after the 18+ step.' },
  { href: '/living-archive', title: 'Living Archive', detail: '28-day retention and closed-cycle records. Opens after the 18+ step.' },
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
