import { readQuestionCatalog, writeQuestionCatalog } from '@/lib/brew/catalog';
import { stewardReportAccess } from '@/lib/steward/report';
import { readStewardGrant } from '@/lib/steward/store';
import { acceptSuiteSession } from '@/lib/suite/accept';
import { markerFromCookieHeader } from '@/lib/suite/marker';
import { suiteConfig } from '@/lib/suite/verify';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const NO_STORE = { 'Cache-Control': 'no-store' };

async function steward(req: Request): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  const config = suiteConfig();
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '').trim();
  if (!config || !token) return { ok: false, status: 401, error: 'Sign in required.' };
  const decision = await acceptSuiteSession(token, config, markerFromCookieHeader(req.headers.get('cookie')));
  if (!decision.ok) return { ok: false, status: 401, error: 'Sign in required.' };
  try {
    const grant = await readStewardGrant(decision.subject);
    const access = stewardReportAccess(decision.subject, grant);
    if (!access.ok) return { ok: false, status: access.status, error: access.error };
    return { ok: true };
  } catch {
    return { ok: false, status: 500, error: 'The questions could not be read.' };
  }
}

export async function GET(req: Request) {
  const who = await steward(req);
  if (!who.ok) return Response.json({ error: who.error }, { status: who.status, headers: NO_STORE });
  try {
    return Response.json(await readQuestionCatalog(), { headers: NO_STORE });
  } catch {
    return Response.json({ error: 'The questions could not be read.' }, { status: 500, headers: NO_STORE });
  }
}

export async function POST(req: Request) {
  const who = await steward(req);
  if (!who.ok) return Response.json({ error: who.error }, { status: who.status, headers: NO_STORE });
  const body = await req.json().catch(() => null);
  try {
    const written = await writeQuestionCatalog(body);
    if (!written.ok) return Response.json({ error: written.error }, { status: written.status, headers: NO_STORE });
    return Response.json({ ...written.catalog, saved: true }, { headers: NO_STORE });
  } catch {
    return Response.json({ error: 'The question could not be saved.' }, { status: 500, headers: NO_STORE });
  }
}
