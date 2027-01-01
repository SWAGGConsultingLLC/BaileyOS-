import { NextResponse } from 'next/server';
import { SUITE_COOKIE } from '@/lib/gate/policy';
import { SUITE_SIGNIN_COOKIE, markerFromCookieHeader, signSuiteMarker } from '@/lib/suite/marker';
import { acceptSuiteSession } from '@/lib/suite/accept';
import { suiteConfig } from '@/lib/suite/verify';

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
  const config = suiteConfig();
  const markerCookie = markerFromCookieHeader(req.headers.get('cookie'));
  const decision = config && token && token.length <= 3500 ? await acceptSuiteSession(token, config, markerCookie) : null;
  if (!decision?.ok) return NextResponse.json({ error: 'Sign-in required.' }, { status: 401, headers: PRIVATE });
  const res = NextResponse.json({ ok: true }, { headers: PRIVATE });
  res.cookies.set(SUITE_COOKIE, token, cookieOptions());
  const marker = await signSuiteMarker(token, decision.subject, decision.provider);
  if (marker) res.cookies.set(SUITE_SIGNIN_COOKIE, marker, cookieOptions());
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true }, { headers: PRIVATE });
  res.cookies.set(SUITE_COOKIE, '', { path: '/', maxAge: 0 });
  res.cookies.set(SUITE_SIGNIN_COOKIE, '', { path: '/', maxAge: 0 });
  return res;
}
