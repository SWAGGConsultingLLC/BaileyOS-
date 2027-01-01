import { readCanonVisitReport } from '@/lib/canon/visit';
import { stewardReportAccess } from '@/lib/steward/report';
import { readStewardGrant } from '@/lib/steward/store';
import { acceptSuiteSession } from '@/lib/suite/accept';
import { markerFromCookieHeader } from '@/lib/suite/marker';
import { suiteConfig } from '@/lib/suite/verify';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const PRIVATE = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' };

export async function GET(req: Request) {
  const config = suiteConfig();
  if (!config) return Response.json({ error: 'Sign in required.' }, { status: 401, headers: PRIVATE });
  const header = req.headers.get('authorization') || '';
  const token = header.replace(/^Bearer\s+/i, '').trim();
  if (!token) return Response.json({ error: 'Sign in required.' }, { status: 401, headers: PRIVATE });
  const decision = await acceptSuiteSession(token, config, markerFromCookieHeader(req.headers.get('cookie')));
  if (!decision.ok) return Response.json({ error: 'Sign in required.' }, { status: 401, headers: PRIVATE });
  let grant;
  try {
    grant = await readStewardGrant(decision.subject);
  } catch {
    return Response.json({ error: 'The report could not be read.' }, { status: 500, headers: PRIVATE });
  }
  const access = stewardReportAccess(decision.subject, grant);
  if (!access.ok) return Response.json({ error: access.error }, { status: access.status, headers: PRIVATE });
  try {
    const report = await readCanonVisitReport();
    return Response.json(report, { headers: PRIVATE });
  } catch {
    return Response.json({ error: 'The report could not be read.' }, { status: 500, headers: PRIVATE });
  }
}
