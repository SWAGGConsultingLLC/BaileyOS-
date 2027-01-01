/**
 * Signed Age Gate cookie. The plain value "open" is never accepted.
 * HMAC uses the existing server secret PLACEMENT_SECRET.
 * The token carries kind, subject, issued time, and expiry.
 */

export const AGE_GATE_TOKEN_TTL_SEC = 28 * 24 * 60 * 60;

export type AgeGateKind = 'visitor' | 'steward';

export type AgeGateToken = {
  kind: AgeGateKind;
  subject: string;
  issuedAt: number;
  expiresAt: number;
};

const TOKEN = /^v1\.(visitor|steward)\.([0-9a-f-]{36}|-)\.(\d{10,12})\.(\d{10,12})\.([0-9a-f]{64})$/i;
const SUBJECT = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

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

function bodyOf(kind: AgeGateKind, subject: string, issuedAt: number, expiresAt: number): string {
  return `v1.${kind}.${subject}.${issuedAt}.${expiresAt}`;
}

export async function signAgeGateToken(input: {
  kind: AgeGateKind;
  subject?: string | null;
  now?: number;
  ttlSec?: number;
}): Promise<string | null> {
  const key = secret();
  if (!key) return null;
  const issuedAt = Math.floor((input.now ?? Date.now()) / 1000);
  const expiresAt = issuedAt + (input.ttlSec ?? AGE_GATE_TOKEN_TTL_SEC);
  const subject = input.kind === 'steward' ? (input.subject ?? '') : '-';
  if (input.kind === 'steward' && !SUBJECT.test(subject)) return null;
  const body = bodyOf(input.kind, subject, issuedAt, expiresAt);
  return `${body}.${await hmacHex(body, key)}`;
}

export async function readAgeGateToken(
  value: string | undefined | null,
  now = Date.now(),
): Promise<AgeGateToken | null> {
  const key = secret();
  if (!key || !value || value === 'open') return null;
  const parsed = TOKEN.exec(value);
  if (!parsed) return null;
  const kind = parsed[1].toLowerCase() as AgeGateKind;
  const subject = parsed[2];
  const issuedAt = Number(parsed[3]);
  const expiresAt = Number(parsed[4]);
  if (!Number.isFinite(issuedAt) || !Number.isFinite(expiresAt)) return null;
  if (expiresAt <= issuedAt) return null;
  if (Math.floor(now / 1000) >= expiresAt) return null;
  if (kind === 'steward' && !SUBJECT.test(subject)) return null;
  if (kind === 'visitor' && subject !== '-') return null;
  const body = bodyOf(kind, subject, issuedAt, expiresAt);
  const expected = await hmacHex(body, key);
  if (!sameHex(expected, parsed[5].toLowerCase())) return null;
  return { kind, subject, issuedAt, expiresAt };
}
