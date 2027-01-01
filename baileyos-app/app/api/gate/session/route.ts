import { NextResponse } from 'next/server';
import { SUITE_COOKIE } from '@/lib/gate/policy';
import { readSuiteSession } from '@/lib/gate/session';
import { SUITE_SIGNIN_COOKIE, markerFromCookieHeader, signLinkedInMarker } from '@/lib/suite/marker';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const PRIVATE = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' };

function bearer(req: Request): string {
  return (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '').trim();
}

function cookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60,
  };
}

export async function POST(req: Request) {
  const token = bearer(req);
  const session = await readSuiteSession(token, markerFromCookieHeader(req.headers.get('cookie')));
  if (!session) return NextResponse.json({ error: 'Sign-in required.' }, { status: 401, headers: PRIVATE });
  const res = NextResponse.json({ ok: true }, { headers: PRIVATE });
  res.cookies.set(SUITE_COOKIE, token, cookieOptions());
  const marker = await signLinkedInMarker(token, session.subject);
  if (marker) res.cookies.set(SUITE_SIGNIN_COOKIE, marker, cookieOptions());
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true }, { headers: PRIVATE });
  res.cookies.set(SUITE_COOKIE, '', { path: '/', maxAge: 0 });
  res.cookies.set(SUITE_SIGNIN_COOKIE, '', { path: '/', maxAge: 0 });
  return res;
}
