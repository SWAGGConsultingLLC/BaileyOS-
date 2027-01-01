import { completeSuiteLogin } from '@/lib/steward/decide';
import { readStewardGrant, rememberSuiteSubject } from '@/lib/steward/store';
import { acceptSuiteSession } from '@/lib/suite/accept';
import { SUITE_SIGNIN_COOKIE, markerFromCookieHeader, signSuiteMarker } from '@/lib/suite/marker';
import { suiteConfig } from '@/lib/suite/verify';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function GET() {
  return Response.json({ enabled: suiteConfig() !== null });
}

export async function POST(req: Request) {
  const config = suiteConfig();
  if (!config) return Response.json({ error: 'Suite sign-in is not configured.' }, { status: 404 });
  const header = req.headers.get('authorization') || '';
  const token = header.replace(/^Bearer\s+/i, '').trim();
  if (!token) return Response.json({ error: 'Sign-in required.' }, { status: 401 });
  const decision = await acceptSuiteSession(token, config, markerFromCookieHeader(req.headers.get('cookie')));
  if (!decision.ok) return Response.json({ error: decision.error }, { status: decision.status });
  const authority = await completeSuiteLogin(decision.subject, decision.providerSub, {
    remember: (subject, providerSub) => rememberSuiteSubject(subject, providerSub, decision.provider),
    readGrant: readStewardGrant,
  });
  const res = Response.json({ subject: authority.subject, steward: authority.steward, recorded: authority.recorded });
  const marker = await signSuiteMarker(token, decision.subject, decision.provider);
  if (marker) {
    res.headers.append('Set-Cookie', `${SUITE_SIGNIN_COOKIE}=${marker}; Path=/; HttpOnly; SameSite=Lax; Max-Age=3600${process.env.NODE_ENV === 'production' ? '; Secure' : ''}`);
  }
  return res;
}
