import { cookies } from 'next/headers';
import { SUITE_COOKIE, humanNextPath } from '@/lib/gate/policy';
import { decideSeatAsk } from '@/lib/gate/seat';
import { askForSeat, readSeatAccess } from '@/lib/gate/seatStore';
import { readSuiteSession } from '@/lib/gate/session';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const PRIVATE = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' };

function bearer(req: Request): string {
  return (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '').trim();
}

async function sessionOf(req: Request) {
  const token = bearer(req) || cookies().get(SUITE_COOKIE)?.value || '';
  const marker = cookies().get('baileyos_suite_signin')?.value ?? '';
  if (!token) return null;
  return readSuiteSession(token, marker);
}

export async function GET(req: Request) {
  const session = await sessionOf(req);
  if (!session) return Response.json({ error: 'Sign-in required.' }, { status: 401, headers: PRIVATE });
  const access = await readSeatAccess(session.subject);
  return Response.json({
    ready: access.ready,
    seated: access.seated,
    status: access.status,
  }, { headers: PRIVATE });
}

export async function POST(req: Request) {
  const session = await sessionOf(req);
  const access = session ? await readSeatAccess(session.subject) : { ready: false, seated: false, steward: false, status: null };
  const decision = decideSeatAsk({ signedIn: session !== null, access });
  if (!decision.ok) {
    return Response.json({ error: decision.error, stored: false }, { status: decision.status, headers: PRIVATE });
  }
  if (decision.already) {
    return Response.json({ stored: false, seated: true, status: access.status }, { headers: PRIVATE });
  }
  let room: string | null = null;
  try {
    const body = await req.json();
    if (body && typeof body === 'object' && 'room' in body) room = humanNextPath((body as { room?: unknown }).room);
  } catch {
    room = null;
  }
  const written = await askForSeat(session!.subject, room);
  if (!written.ok) {
    return Response.json({ error: written.error, stored: false }, { status: written.status, headers: PRIVATE });
  }
  return Response.json({
    stored: true,
    seated: written.status === 'approved',
    status: written.status,
    note: 'Your request is with the Steward.',
  }, { headers: PRIVATE });
}
