import { NextResponse } from 'next/server';
import { SUITE_COOKIE } from '@/lib/gate/policy';
import { readSuiteSession } from '@/lib/gate/session';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const PRIVATE = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' };

function bearer(req: Request): string {
  return (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '').trim();
}

export async function POST(req: Request) {
  const token = bearer(req);
  const session = await readSuiteSession(token);
  if (!session) return NextResponse.json({ error: 'Sign-in required.' }, { status: 401, headers: PRIVATE });
  const res = NextResponse.json({ ok: true }, { headers: PRIVATE });
  res.cookies.set(SUITE_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60,
  });
  return res;
}
