import { cookies } from 'next/headers';
import { SUITE_COOKIE } from '@/lib/gate/policy';
import { decideSeatReview } from '@/lib/gate/seat';
import { listPendingSeats, readSeatAccess, reviewSeat } from '@/lib/gate/seatStore';
import { readSuiteSession } from '@/lib/gate/session';
import { isActiveSteward } from '@/lib/steward/decide';
import { readStewardGrant } from '@/lib/steward/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const PRIVATE = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' };

function bearer(req: Request): string {
  return (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '').trim();
}

async function viewer(req: Request): Promise<{ signedIn: boolean; steward: boolean }> {
  const token = bearer(req) || cookies().get(SUITE_COOKIE)?.value || '';
  const marker = cookies().get('baileyos_suite_signin')?.value ?? '';
  if (!token) return { signedIn: false, steward: false };
  const session = await readSuiteSession(token, marker);
  if (!session) return { signedIn: false, steward: false };
  try {
    const grant = await readStewardGrant(session.subject);
    return { signedIn: true, steward: isActiveSteward(session.subject, grant) };
  } catch {
    const access = await readSeatAccess(session.subject);
    return { signedIn: true, steward: access.steward };
  }
}

export async function GET(req: Request) {
  const who = await viewer(req);
  if (!who.signedIn) return Response.json({ error: 'Sign-in required.' }, { status: 401, headers: PRIVATE });
  if (!who.steward) return Response.json({ error: 'Steward only' }, { status: 403, headers: PRIVATE });
  try {
    const pending = await listPendingSeats();
    return Response.json({
      pending: pending.map(row => ({ subjectId: row.subjectId, roomPath: row.roomPath, status: row.status })),
    }, { headers: PRIVATE });
  } catch {
    return Response.json({ error: 'The requests could not be read.' }, { status: 500, headers: PRIVATE });
  }
}

export async function POST(req: Request) {
  const who = await viewer(req);
  let body: Record<string, unknown> = {};
  try {
    const parsed = await req.json();
    if (parsed && typeof parsed === 'object') body = parsed as Record<string, unknown>;
  } catch {
    body = {};
  }
  const decision = decideSeatReview({
    signedIn: who.signedIn,
    steward: who.steward,
    subjectId: body.subjectId,
    act: body.act,
  });
  if (!decision.ok) {
    return Response.json({ error: decision.error, stored: false }, { status: decision.status, headers: PRIVATE });
  }
  const written = await reviewSeat(decision.subjectId, decision.act);
  if (!written.ok) {
    return Response.json({ error: written.error, stored: false }, { status: written.status, headers: PRIVATE });
  }
  return Response.json({ stored: true, status: written.status, stewardGranted: false }, { headers: PRIVATE });
}
