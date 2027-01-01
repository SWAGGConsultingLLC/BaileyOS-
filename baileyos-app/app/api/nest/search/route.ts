import { cookies } from 'next/headers';
import { SUITE_COOKIE } from '@/lib/gate/policy';
import { readSuiteSession } from '@/lib/gate/session';
import { filterByPrivacy } from '@/lib/queen-ant/nest/privacy';
import { searchNest } from '@/lib/queen-ant/nest/search';
import { isActiveSteward } from '@/lib/steward/decide';
import { readStewardGrant } from '@/lib/steward/store';
import { SUITE_SIGNIN_COOKIE } from '@/lib/suite/marker';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const PRIVATE = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' };

async function callerIsSteward(): Promise<boolean> {
  try {
    const jar = cookies();
    const token = jar.get(SUITE_COOKIE)?.value ?? '';
    const marker = jar.get(SUITE_SIGNIN_COOKIE)?.value ?? '';
    if (!token) return false;
    const session = await readSuiteSession(token, marker);
    if (!session) return false;
    const grant = await readStewardGrant(session.subject);
    return isActiveSteward(session.subject, grant);
  } catch {
    return false;
  }
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const steward = await callerIsSteward();
  try {
    const result = await searchNest({
      q: url.searchParams.get('q'),
      source: url.searchParams.get('source'),
      since: url.searchParams.get('since'),
      steward,
    });
    return Response.json({
      ...result,
      signals: filterByPrivacy(result.signals, steward),
    }, { headers: PRIVATE });
  } catch {
    return Response.json({ error: 'Nest search could not be read.' }, { status: 500, headers: PRIVATE });
  }
}
