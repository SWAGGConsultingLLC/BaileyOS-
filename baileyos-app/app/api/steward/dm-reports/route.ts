import { isActiveSteward } from '@/lib/steward/decide';
import { readStewardGrant } from '@/lib/steward/store';
import { readStewardReports } from '@/lib/members/store';
import { readSuiteMember } from '@/lib/members/session';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const NO_STORE = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' };

export async function GET(req: Request) {
  const member = await readSuiteMember(req);
  if (!member) return Response.json({ error: 'Sign-in required.' }, { status: 401, headers: NO_STORE });
  let grant;
  try {
    grant = await readStewardGrant(member.subject);
  } catch {
    return Response.json({ error: 'The reports could not be read.' }, { status: 500, headers: NO_STORE });
  }
  if (!isActiveSteward(member.subject, grant)) {
    return Response.json({ error: 'Steward only' }, { status: 403, headers: NO_STORE });
  }
  const reports = await readStewardReports();
  return Response.json(reports, { headers: NO_STORE });
}
