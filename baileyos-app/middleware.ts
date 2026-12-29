import { NextResponse, type NextRequest } from 'next/server';
import { OASIS_COOKIE, SUITE_COOKIE, gateOutcome, redirectUrl } from '@/lib/gate/policy';
import { readSuiteSession } from '@/lib/gate/session';

export async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const early = gateOutcome({ pathname, hasSession: true, oasisMatches: true });
  if (early.action === 'allow' && !early.noindex) return NextResponse.next();

  const token = request.cookies.get(SUITE_COOKIE)?.value ?? '';
  const marker = request.cookies.get('baileyos_suite_signin')?.value ?? '';
  const session = token ? await readSuiteSession(token, marker) : null;
  const oasis = request.cookies.get(OASIS_COOKIE)?.value ?? '';
  const outcome = gateOutcome({
    pathname,
    hasSession: session !== null,
    oasisMatches: session !== null && oasis === session.subject,
  });

  if (outcome.action === 'unauthorized') {
    return NextResponse.json(
      { error: 'Sign-in required.' },
      { status: 401, headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } },
    );
  }

  if (outcome.action === 'redirect') {
    const absolute = redirectUrl({
      host: request.headers.get('x-forwarded-host') || request.headers.get('host'),
      proto: request.headers.get('x-forwarded-proto') || request.nextUrl.protocol.replace(':', ''),
      location: outcome.location,
    }) ?? new URL(outcome.location, request.nextUrl.origin).toString();
    const response = NextResponse.redirect(absolute);
    response.headers.set('X-Robots-Tag', 'noindex');
    response.headers.set('Cache-Control', 'no-store');
    if (token && !session) response.cookies.set(SUITE_COOKIE, '', { path: '/', maxAge: 0 });
    return response;
  }

  const response = NextResponse.next();
  if (outcome.noindex) {
    const path = pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;
    if (path !== '/gate') {
      response.headers.set('X-Robots-Tag', 'noindex');
    }
    response.headers.set('Cache-Control', 'private, no-store');
  }
  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|gif|webp|svg|ico)$).*)'],
};
