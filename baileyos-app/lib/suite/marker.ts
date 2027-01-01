import { isSuiteMemberProvider, isSuiteOauthProvider } from './providers';
import { sessionIdOf, unverifiedClaims } from './verify';

export const SUITE_SIGNIN_COOKIE = 'baileyos_suite_signin';

const MARKER = /^v1\.([0-9a-f-]{36})\.([0-9a-f-]{36})\.(linkedin_oidc|google|x|facebook|twitter)\.([0-9a-f]{64})$/i;

function secret(): string | null {
  const value = process.env.PLACEMENT_SECRET ?? '';
  return value.length >= 32 ? value : null;
}

function bytesToHex(bytes: ArrayBuffer): string {
  return [...new Uint8Array(bytes)].map(byte => byte.toString(16).padStart(2, '0')).join('');
}

async function hmacHex(message: string, key: string): Promise<string> {
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(key),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const signed = await crypto.subtle.sign('HMAC', cryptoKey, new TextEncoder().encode(message));
  return bytesToHex(signed);
}

function sameHex(left: string, right: string): boolean {
  if (left.length !== right.length) return false;
  let diff = 0;
  for (let i = 0; i < left.length; i += 1) diff |= left.charCodeAt(i) ^ right.charCodeAt(i);
  return diff === 0;
}

export function markerFromCookieHeader(header: string | null): string {
  if (!header) return '';
  for (const part of header.split(';')) {
    const trimmed = part.trim();
    if (trimmed.startsWith(SUITE_SIGNIN_COOKIE + '=')) return trimmed.slice(SUITE_SIGNIN_COOKIE.length + 1);
  }
  return '';
}

function markerProvider(provider: string | null | undefined): string {
  if (provider && (isSuiteOauthProvider(provider) || provider === 'twitter')) return provider;
  return 'linkedin_oidc';
}

/** Server-signed marker for one Auth session. The browser cannot mint this value. */
export async function signSuiteMarker(token: string, subject: string, provider?: string | null): Promise<string | null> {
  const key = secret();
  const claims = unverifiedClaims(token);
  const sessionId = claims ? sessionIdOf(claims) : null;
  if (!key || !sessionId || !subject) return null;
  const body = `v1.${sessionId}.${subject}.${markerProvider(provider)}`;
  return `${body}.${await hmacHex(body, key)}`;
}

/** Kept so older LinkedIn sessions still receive the same cookie shape. */
export async function signLinkedInMarker(token: string, subject: string): Promise<string | null> {
  return signSuiteMarker(token, subject, 'linkedin_oidc');
}

export async function suiteMarkerMatches(token: string, marker: string | null | undefined): Promise<boolean> {
  const key = secret();
  const claims = unverifiedClaims(token);
  const sessionId = claims ? sessionIdOf(claims) : null;
  const subject = typeof claims?.sub === 'string' ? claims.sub : '';
  if (!key || !marker || !sessionId || !subject) return false;
  const parsed = MARKER.exec(marker);
  if (!parsed) return false;
  if (parsed[1] !== sessionId || parsed[2] !== subject) return false;
  if (!isSuiteMemberProvider(parsed[3])) return false;
  const body = `v1.${sessionId}.${subject}.${parsed[3]}`;
  const expected = await hmacHex(body, key);
  return sameHex(expected, parsed[4].toLowerCase());
}

export async function linkedInMarkerMatches(token: string, marker: string | null | undefined): Promise<boolean> {
  return suiteMarkerMatches(token, marker);
}
