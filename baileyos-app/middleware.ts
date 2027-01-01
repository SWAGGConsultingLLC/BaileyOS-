import { NextResponse, type NextRequest } from 'next/server';
import { AGE_GATE_COOKIE, OASIS_COOKIE, SUITE_COOKIE, gateKind, gateOutcome, humanNextPath, pageForGatedApi, prefersHtmlDocument, redirectUrl } from '@/lib/gate/policy';
import { ageGateCookieOpen } from '@/lib/restored-pages/agePass';
import { isRestoredPage } from '@/lib/restored-pages/catalog';
import { readSeatAccess } from '@/lib/gate/seatStore';
import { readSuiteSession } from '@/lib/gate/session';
import { AI_CRAWLER_DENY, isAiCrawler, withAiRobotsTag } from '@/lib/seo/aiCrawlers';

function applyAiRobotsTag(response: NextResponse): NextResponse {
  response.headers.set('X-Robots-Tag', withAiRobotsTag(response.headers.get('X-Robots-Tag')));
  return response;
}

function redirectTo(request: NextRequest, location: string, token: string, session: { subject: string } | null): NextResponse {
  const absolute = redirectUrl({
    host: request.headers.get('x-forwarded-host') || request.headers.get('host'),
    proto: request.headers.get('x-forwarded-proto') || request.nextUrl.protocol.replace(':', ''),
    location,
  }) ?? new URL(location, request.nextUrl.origin).toString();
  const response = NextResponse.redirect(absolute);
  response.headers.set('X-Robots-Tag', 'noindex');
  response.headers.set('Cache-Control', 'no-store');
  if (token && !session) response.cookies.set(SUITE_COOKIE, '', { path: '/', maxAge: 0 });
  return applyAiRobotsTag(response);
}

export async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  if (isAiCrawler(request.headers.get('user-agent')) && pathname !== '/robots.txt') {
    return applyAiRobotsTag(new NextResponse(AI_CRAWLER_DENY, {
      status: 403,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-store',
      },
    }));
  }

  const early = gateOutcome({ pathname, hasSession: true, oasisMatches: true });
  if (early.action === 'allow' && !early.noindex) return applyAiRobotsTag(NextResponse.next());

  const token = request.cookies.get(SUITE_COOKIE)?.value ?? '';
  const marker = request.cookies.get('baileyos_suite_signin')?.value ?? '';
  const session = token ? await readSuiteSession(token, marker) : null;
  const oasis = request.cookies.get(OASIS_COOKIE)?.value ?? '';
  const restored = isRestoredPage(pathname);
  const ageOpen = await ageGateCookieOpen(request.cookies.get(AGE_GATE_COOKIE)?.value);
  const outcome = gateOutcome({
    pathname,
    hasSession: session !== null,
    oasisMatches: session !== null && oasis === session.subject,
  });

  if (restored) {
    const browserGet = (request.method === 'GET' || request.method === 'HEAD')
      && prefersHtmlDocument(request.headers.get('accept'));
    if (!session && !browserGet) {
      return applyAiRobotsTag(NextResponse.json(
        { error: 'Sign-in required.' },
        { status: 401, headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } },
      ));
    }
    if (!ageOpen && browserGet) {
      const shell = NextResponse.next();
      shell.headers.set('X-Robots-Tag', 'noindex');
      shell.headers.set('Cache-Control', 'private, no-store');
      return applyAiRobotsTag(shell);
    }
  }

  const browserGet = (request.method === 'GET' || request.method === 'HEAD')
    && prefersHtmlDocument(request.headers.get('accept'));
  const browserApiPage = outcome.action === 'unauthorized' && browserGet
    ? pageForGatedApi(pathname)
    : null;

  if (outcome.action === 'unauthorized' && !browserApiPage) {
    return applyAiRobotsTag(NextResponse.json(
      { error: 'Sign-in required.' },
      { status: 401, headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } },
    ));
  }

  if (outcome.action === 'redirect' || browserApiPage) {
    const location = browserApiPage
      ? `/gate?next=${encodeURIComponent(browserApiPage)}`
      : outcome.action === 'redirect'
        ? outcome.location
        : '/gate';
    return redirectTo(request, location, token, session);
  }

  const seatAskPath = pathname === '/api/gate/seat' || pathname.startsWith('/api/gate/seat/');
  if (session && gateKind(pathname) !== 'open' && pathname !== '/gate' && !seatAskPath && !restored) {
    const access = await readSeatAccess(session.subject);
    if (access.ready && !access.seated) {
      const next = humanNextPath(pageForGatedApi(pathname) ?? pathname) ?? '/launch';
      if (browserGet || !pathname.startsWith('/api/')) {
        return redirectTo(request, `/gate?next=${encodeURIComponent(next)}`, token, session);
      }
      return applyAiRobotsTag(NextResponse.json(
        { error: 'A seat is required.' },
        { status: 403, headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } },
      ));
    }
  }

  const response = NextResponse.next();
  if (outcome.noindex) {
    const path = pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;
    if (path !== '/gate') {
      response.headers.set('X-Robots-Tag', 'noindex');
    }
    response.headers.set('Cache-Control', 'private, no-store');
  }
  return applyAiRobotsTag(response);
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|gif|webp|svg|ico)$).*)'],
};
