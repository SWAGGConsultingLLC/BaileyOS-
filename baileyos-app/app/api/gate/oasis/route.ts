import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { LAUNCH_PATH, OASIS_COOKIE, SUITE_COOKIE, redirectUrl, safeNextPath } from '@/lib/gate/policy';
import { recordGateEventQuietly } from '@/lib/gate/event';
import { readSuiteSession } from '@/lib/gate/session';

function requestOrigin(req: Request): string {
  const absolute = redirectUrl({
    host: req.headers.get('x-forwarded-host') || req.headers.get('host'),
    proto: req.headers.get('x-forwarded-proto') || new URL(req.url).protocol.replace(':', ''),
    location: '/',
  });
  return absolute ? new URL(absolute).origin : new URL(req.url).origin;
}

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const form = await req.formData().catch(() => null);
  const next = safeNextPath(form?.get('next')) ?? LAUNCH_PATH;
  const token = cookies().get(SUITE_COOKIE)?.value ?? '';
  const marker = cookies().get('baileyos_suite_signin')?.value ?? '';
  const session = await readSuiteSession(token, marker);
  const origin = requestOrigin(req);
  if (!session) return NextResponse.redirect(new URL('/gate', origin), 303);
  if (form?.get('confirm') === 'no') {
    await recordGateEventQuietly('vercel_oasis', 'backed_out');
    return NextResponse.redirect(new URL(LAUNCH_PATH, origin), 303);
  }
  if (form?.get('confirm') !== '18') {
    const again = new URL('/oasis', origin);
    again.searchParams.set('next', next);
    return NextResponse.redirect(again, 303);
  }
  await recordGateEventQuietly('vercel_oasis', 'yes');
  const res = NextResponse.redirect(new URL(next, origin), 303);
  res.cookies.set(OASIS_COOKIE, session.subject, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60,
  });
  res.headers.set('Cache-Control', 'no-store');
  res.headers.set('X-Robots-Tag', 'noindex');
  return res;
}
