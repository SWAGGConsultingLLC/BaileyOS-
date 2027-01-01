/** Map project. OAuth sessions for 360° Brewing are issued here. */
export const SUITE_ISSUER = 'https://rxckxwdvhjszzuqsvxdk.supabase.co/auth/v1';
/** Built-in provider. It does not send a PKCE proof to LinkedIn. */
export { SUITE_LINKEDIN_PROVIDER } from './providers';
import {
  SUITE_LINKEDIN_PROVIDER,
  canonicalMemberProvider,
  isSuiteMemberProvider,
  isSuiteOauthProvider,
  type SuiteOauthProvider,
} from './providers';
/** Data Nest custom provider. It stays in code and is not used by the button. */
export const SUITE_PROVIDER = 'custom:app-oidc';
export const SUITE_SCOPES = 'openid profile email';

const USER_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const PROVIDER_SUB = /^[A-Za-z0-9._-]{1,255}$/;
/** Auth writes identity updated_at in the same sign-in as the session. Allow a short clock gap. */
export const SUITE_SIGNIN_WINDOW_MS = 120_000;
const SESSION_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export type SuiteConfig = { url: string; publishableKey: string };
export type SuiteIdentity = {
  provider?: unknown;
  identity_data?: unknown;
  updated_at?: unknown;
  last_sign_in_at?: unknown;
};
export type VerifiedSuiteUser = {
  id?: unknown;
  identities?: SuiteIdentity[] | null;
};
export type SuiteSessionEvidence = {
  /** True only after the server checked the signed marker against this token. */
  linkedInMarker?: boolean;
  suiteMarker?: boolean;
};

export type SuiteDecision =
  | { ok: true; subject: string; provider: SuiteOauthProvider; providerSub: string }
  | { ok: false; status: 401; error: string };

function issuerFor(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:') return null;
    return parsed.origin + '/auth/v1';
  } catch {
    return null;
  }
}

/** On when the map project URL and its publishable key are present. The Data Nest project is not accepted. */
export function suiteConfig(env: {
  suiteUrl?: string;
  suiteKey?: string;
} = {}): SuiteConfig | null {
  const url = (env.suiteUrl ?? process.env.NEXT_PUBLIC_SUPABASE_URL ?? '').trim().replace(/\/+$/, '');
  const publishableKey = (env.suiteKey ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '').trim();
  if (!url || !publishableKey) return null;
  if (issuerFor(url) !== SUITE_ISSUER) return null;
  return { url, publishableKey };
}

export function suiteEnabled(env?: { suiteUrl?: string; suiteKey?: string }): boolean {
  return suiteConfig(env) !== null;
}

export type SuiteCallback =
  | { kind: 'pending'; message: string }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; message: string };

function safeProviderText(value: string): string {
  const cleaned = value.replace(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, '').trim();
  return cleaned.slice(0, 160);
}

/**
 * Explains a /suite return without contacting Auth.
 * A code with a missing verifier means the return browser is not the one that started the link.
 */
export function suiteCallbackMessage(input: {
  search: string;
  exchangeError?: string | null;
  hasSession: boolean;
}): SuiteCallback {
  const query = new URLSearchParams(input.search.startsWith('?') ? input.search.slice(1) : input.search);
  const providerError = query.get('error_description') || query.get('error');
  if (providerError) {
    return {
      kind: 'error',
      message: `360° Brewing did not finish the sign-in. ${safeProviderText(providerError)}`,
    };
  }
  if (query.get('code') && input.exchangeError) {
    const mismatch = /does not match|bad_code_verifier|code challenge/i.test(input.exchangeError);
    const missing = /not found|verifier not/i.test(input.exchangeError);
    if (mismatch) {
      return {
        kind: 'error',
        message: 'The sign-in was started more than once, so the return could not be finished. Go back to the map and tap one sign-in button once.',
      };
    }
    if (missing) {
      return {
        kind: 'error',
        message: 'The return reached this page, but this browser does not have the sign-in check saved on the map. Some apps open their own browser. Open the map in Safari or Chrome, clear this site’s data if a previous try stuck, tap Continue, and stay in that same browser.',
      };
    }
    return {
      kind: 'error',
      message: 'The return reached this page, but the sign-in could not be finished. Go back to the map and tap one sign-in button once.',
    };
  }
  if (!input.hasSession) {
    return {
      kind: 'pending',
      message: '360° Brewing has not confirmed a sign-in on this map yet. A sign-in kept on the 360 website does not count here. Tap Continue on the map and choose a sign-in button.',
    };
  }
  return { kind: 'ready', message: '' };
}

/** A PKCE code that landed on the map root belongs on /suite. An email link uses the hash instead. */
export function suiteReturnTarget(href: string): string | null {
  let url: URL;
  try { url = new URL(href); } catch { return null; }
  if (url.pathname === '/suite') return null;
  if (!url.searchParams.get('code')) return null;
  if (url.hash.includes('access_token')) return null;
  return `/suite${url.search}`;
}

const OAUTH_RETURNS = new Set(['/suite', '/data-nest']);

/** Accept an allowed OAuth authorize URL on this project that returns to /suite or /data-nest. */
export function suiteAuthorizeHref(candidate: string, config: SuiteConfig): string | null {
  try {
    const target = new URL(candidate);
    const allowed = new URL(config.url);
    if (target.origin !== allowed.origin) return null;
    if (target.pathname !== '/auth/v1/authorize') return null;
    const provider = target.searchParams.get('provider');
    if (!provider || (!isSuiteOauthProvider(provider) && provider !== 'twitter')) return null;
    const redirectTo = target.searchParams.get('redirect_to');
    if (!redirectTo) return null;
    const back = new URL(redirectTo);
    if (!OAUTH_RETURNS.has(back.pathname)) return null;
    return target.toString();
  } catch {
    return null;
  }
}

/** A disabled provider should be explained as not ready, not as a failure. */
export function linkedInProviderUnavailable(status: number, body: string): boolean {
  if (/not enabled|unsupported provider|provider is not enabled/i.test(body)) return true;
  return status === 400 || status === 404 || status === 422;
}

export async function oauthProviderState(
  config: SuiteConfig,
  provider: string,
  fetchImpl: typeof fetch = fetch,
): Promise<'ready' | 'soon'> {
  const endpoint = new URL(config.url + '/auth/v1/authorize');
  endpoint.searchParams.set('provider', provider);
  endpoint.searchParams.set('redirect_to', 'https://360degreebrewing.swaggconsulting.com/data-nest');
  try {
    const res = await fetchImpl(endpoint.toString(), { method: 'GET', redirect: 'manual' });
    if (res.type === 'opaqueredirect' || (res.status >= 300 && res.status < 400)) return 'ready';
    const body = await res.text().catch(() => '');
    if (linkedInProviderUnavailable(res.status, body)) return 'soon';
    return res.ok ? 'ready' : 'soon';
  } catch {
    return 'soon';
  }
}

export async function linkedInProviderState(config: SuiteConfig, fetchImpl: typeof fetch = fetch): Promise<'ready' | 'soon'> {
  return oauthProviderState(config, SUITE_LINKEDIN_PROVIDER, fetchImpl);
}

/** Reads claims without checking the signature. Authorization still requires the Auth server result. */
export function unverifiedClaims(token: string): Record<string, unknown> | null {
  const parts = token.split('.');
  if (parts.length !== 3 || !parts[1]) return null;
  try {
    const json = Buffer.from(parts[1].replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8');
    const value = JSON.parse(json);
    return value && typeof value === 'object' ? value as Record<string, unknown> : null;
  } catch {
    return null;
  }
}

function identitySub(identity: SuiteIdentity | undefined): string | null {
  const data = identity?.identity_data;
  if (!data || typeof data !== 'object') return null;
  const sub = (data as { sub?: unknown; id?: unknown }).sub ?? (data as { id?: unknown }).id;
  if (typeof sub === 'number' && Number.isFinite(sub)) {
    const asText = String(sub);
    return PROVIDER_SUB.test(asText) ? asText : null;
  }
  return typeof sub === 'string' && PROVIDER_SUB.test(sub) ? sub : null;
}

function memberIdentities(user: VerifiedSuiteUser): Array<{ provider: SuiteOauthProvider; sub: string; raw: string }> {
  const identities = Array.isArray(user.identities) ? user.identities : [];
  return identities.flatMap(item => {
    if (typeof item?.provider !== 'string' || !isSuiteMemberProvider(item.provider)) return [];
    const provider = canonicalMemberProvider(item.provider);
    const sub = identitySub(item);
    if (!provider || !sub) return [];
    return [{ provider, sub, raw: item.provider }];
  });
}

function identityProviders(user: VerifiedSuiteUser): string[] {
  const identities = Array.isArray(user.identities) ? user.identities : [];
  return identities.flatMap(item => typeof item?.provider === 'string' ? [item.provider] : []);
}

/** Auth records oauth, password, or otp on this session. It does not name LinkedIn, Google, X, or Facebook. */
function sessionUsedOAuth(claims: Record<string, unknown>): boolean {
  const amr = claims.amr;
  if (!Array.isArray(amr) || amr.length === 0) return false;
  return amr.some(entry => {
    if (entry === 'oauth') return true;
    return Boolean(entry && typeof entry === 'object' && (entry as { method?: unknown }).method === 'oauth');
  });
}

function otherOauthIdentity(user: VerifiedSuiteUser): boolean {
  return identityProviders(user).some(provider => !isSuiteMemberProvider(provider) && provider !== 'email');
}

function timeMs(value: unknown): number | null {
  if (typeof value !== 'string' || !value) return null;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : null;
}

/** OAuth time for this session. Refresh keeps this AMR time and the same session id. */
export function sessionOAuthAtMs(claims: Record<string, unknown>): number | null {
  const amr = claims.amr;
  if (!Array.isArray(amr)) return null;
  const times = amr.flatMap(entry => {
    if (!entry || typeof entry !== 'object') return [];
    const row = entry as { method?: unknown; timestamp?: unknown };
    return row.method === 'oauth' && typeof row.timestamp === 'number' ? [row.timestamp * 1000] : [];
  });
  if (times.length === 0) return null;
  return Math.min(...times);
}

export function sessionIdOf(claims: Record<string, unknown>): string | null {
  return typeof claims.session_id === 'string' && SESSION_ID.test(claims.session_id) ? claims.session_id : null;
}

/**
 * Which identity Auth updated for this OAuth session.
 * last_sign_in_at is ignored: on this project it stays at identity creation.
 * A tie inside the window is refused.
 */
export function sessionOauthProvider(claims: Record<string, unknown>, user: VerifiedSuiteUser): string | null {
  const signedInAt = sessionOAuthAtMs(claims);
  if (signedInAt === null) return null;
  const identities = Array.isArray(user.identities) ? user.identities : [];
  const matched = identities.flatMap(item => {
    if (typeof item?.provider !== 'string') return [];
    const updated = timeMs(item.updated_at);
    if (updated === null || Math.abs(updated - signedInAt) > SUITE_SIGNIN_WINDOW_MS) return [];
    return [item.provider];
  });
  if (matched.length === 1) return matched[0];
  return null;
}

function markerAccepted(evidence?: SuiteSessionEvidence): boolean {
  return evidence?.suiteMarker === true || evidence?.linkedInMarker === true;
}

function sessionMemberIdentity(
  claims: Record<string, unknown>,
  user: VerifiedSuiteUser,
  evidence?: SuiteSessionEvidence,
): { provider: SuiteOauthProvider; sub: string } | null {
  const members = memberIdentities(user);
  if (members.length === 0) return null;
  const matched = sessionOauthProvider(claims, user);
  if (matched) {
    const found = members.find(item => item.raw === matched || item.provider === canonicalMemberProvider(matched));
    return found ? { provider: found.provider, sub: found.sub } : null;
  }
  if (markerAccepted(evidence) && sessionIdOf(claims)) {
    return { provider: members[0].provider, sub: members[0].sub };
  }
  if (!otherOauthIdentity(user)) {
    return { provider: members[0].provider, sub: members[0].sub };
  }
  return null;
}

/**
 * The subject is the map auth user id returned by this project's Auth server.
 * The provider subject is that server's Google, X, LinkedIn, or Facebook identity sub.
 * This session must be an OAuth sign-in that the server can tie to one of those four.
 * Email, user_metadata, and app_metadata are ignored.
 */
export function decideSuiteSubject(token: string, verifiedUser: VerifiedSuiteUser | null, evidence?: SuiteSessionEvidence): SuiteDecision {
  const claims = unverifiedClaims(token);
  if (!claims || claims.iss !== SUITE_ISSUER || claims.aud !== 'authenticated' || claims.role === 'service_role') {
    return { ok: false, status: 401, error: 'Sign-in required.' };
  }
  if (!verifiedUser || typeof verifiedUser.id !== 'string' || !USER_ID.test(verifiedUser.id) || claims.sub !== verifiedUser.id) {
    return { ok: false, status: 401, error: 'Sign-in required.' };
  }
  if (!sessionUsedOAuth(claims)) return { ok: false, status: 401, error: 'Sign-in required.' };
  const member = sessionMemberIdentity(claims, verifiedUser, evidence);
  if (!member) return { ok: false, status: 401, error: 'Sign-in required.' };
  return { ok: true, subject: verifiedUser.id, provider: member.provider, providerSub: member.sub };
}

/** First allowed identity on this Auth user, used for a display name. */
export function suiteMemberIdentity(user: VerifiedSuiteUser | null | undefined): SuiteIdentity | null {
  const identities = Array.isArray(user?.identities) ? user.identities : [];
  return identities.find(item => typeof item?.provider === 'string' && isSuiteMemberProvider(item.provider)) ?? null;
}
