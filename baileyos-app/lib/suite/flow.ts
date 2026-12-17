/**
 * Keeps the LinkedIn sign-in that was actually tapped tied to its own saved check.
 *
 * Every prepared sign-in link saves one PKCE check (verifier) in this browser, and a
 * newer prepared link makes the older link's check "not the latest". The return page
 * used to exchange the code with the latest check, so a link prepared earlier than
 * another map/data-nest load failed with "started more than once". We record the
 * flow id of the tapped link and hand it back at the return. Storage keys are unchanged.
 */
export const SUITE_FLOW_KEY = 'bailey-suite-pkce-flow';
const FLOW_ID = /^[a-zA-Z0-9_-]{8,64}$/;
const MAX_AGE_MS = 30 * 60 * 1000;

type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

const flowByHref = new Map<string, string>();

export function registerSuiteFlow(href: string, flowId: unknown): void {
  if (typeof flowId === 'string' && FLOW_ID.test(flowId)) flowByHref.set(href, flowId);
}

/** Called when the LinkedIn link is tapped. Saves which prepared flow this link belongs to. */
export function rememberTappedSuiteFlow(href: string, storage: StorageLike | null = defaultStorage(), now = Date.now()): void {
  const flowId = flowByHref.get(href);
  if (!storage) return;
  try {
    if (!flowId) { storage.removeItem(SUITE_FLOW_KEY); return; }
    storage.setItem(SUITE_FLOW_KEY, JSON.stringify({ flowId, at: now }));
  } catch { /* storage blocked: the return falls back to the newest saved check */ }
}

export function takeTappedSuiteFlow(storage: StorageLike | null = defaultStorage(), now = Date.now()): string | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(SUITE_FLOW_KEY);
    storage.removeItem(SUITE_FLOW_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { flowId?: unknown; at?: unknown };
    if (typeof parsed.flowId !== 'string' || !FLOW_ID.test(parsed.flowId)) return null;
    if (typeof parsed.at !== 'number' || now - parsed.at > MAX_AGE_MS || parsed.at > now + 60_000) return null;
    return parsed.flowId;
  } catch { return null; }
}

function defaultStorage(): StorageLike | null {
  try { return typeof window === 'undefined' ? null : window.localStorage; } catch { return null; }
}

type Exchange<T> = (code: string, options?: { flowId?: string }) => Promise<T & { error?: { name?: string } | null }>;

/**
 * Exchanges the code with the check that belongs to the tapped link. If that exact check is
 * missing, nothing was sent to the server (the code is not used up), so the newest check is tried once.
 */
export async function exchangeTappedSuiteCode<T>(exchange: Exchange<T>, code: string, storage: StorageLike | null = defaultStorage(), now = Date.now()) {
  const flowId = takeTappedSuiteFlow(storage, now);
  if (!flowId) return exchange(code);
  const first = await exchange(code, { flowId });
  if (first.error?.name === 'AuthPKCECodeVerifierMissingError') return exchange(code);
  return first;
}

type SessionClient = { auth: { getSession: () => Promise<unknown> } } | null | undefined;

/** Resolves once each client has finished starting up, including clearing a session it could not refresh. Never rejects. */
export async function settleSessions(clients: SessionClient[]): Promise<void> {
  await Promise.allSettled(clients.map(item => item ? item.auth.getSession() : Promise.resolve()));
}
