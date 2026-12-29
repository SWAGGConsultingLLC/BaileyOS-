import { MEMBER_COMING_SOON } from '@/lib/members/rules';
import { readInbox, sendMemberMessage } from '@/lib/members/store';
import { readSuiteMember } from '@/lib/members/session';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const NO_STORE = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' };

export async function GET(req: Request) {
  const member = await readSuiteMember(req);
  if (!member) return Response.json({ error: 'Sign-in required.' }, { status: 401, headers: NO_STORE });
  const inbox = await readInbox(member.subject);
  return Response.json(inbox, { headers: NO_STORE });
}

export async function POST(req: Request) {
  const member = await readSuiteMember(req);
  if (!member) return Response.json({ error: 'Sign-in required.' }, { status: 401, headers: NO_STORE });
  let body: Record<string, unknown> = {};
  try {
    body = await req.json() as Record<string, unknown>;
  } catch {
    body = {};
  }
  const recipient = typeof body.recipientId === 'string' ? body.recipientId : '';
  const sent = await sendMemberMessage(member.subject, recipient, body.body);
  if (!sent.ok) {
    return Response.json({
      error: sent.error,
      stored: false,
      ready: sent.error !== MEMBER_COMING_SOON,
    }, { status: sent.status, headers: NO_STORE });
  }
  return Response.json({ stored: true, message: sent.message }, { headers: NO_STORE });
}
