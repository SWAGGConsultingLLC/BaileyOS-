import { blockMember, readThread, reportMemberMessage, sendMemberMessage } from '@/lib/members/store';
import { readSuiteMember } from '@/lib/members/session';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const NO_STORE = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' };

export async function GET(req: Request, { params }: { params: { peer: string } }) {
  const member = await readSuiteMember(req);
  if (!member) return Response.json({ error: 'Sign-in required.' }, { status: 401, headers: NO_STORE });
  const thread = await readThread(member.subject, params.peer);
  if (!thread.ok) return Response.json({ error: thread.error }, { status: thread.status, headers: NO_STORE });
  return Response.json({
    peerId: params.peer,
    peerName: thread.peerName,
    retention: thread.retention,
    messages: thread.messages,
  }, { headers: NO_STORE });
}

export async function POST(req: Request, { params }: { params: { peer: string } }) {
  const member = await readSuiteMember(req);
  if (!member) return Response.json({ error: 'Sign-in required.' }, { status: 401, headers: NO_STORE });
  let body: Record<string, unknown> = {};
  try {
    body = await req.json() as Record<string, unknown>;
  } catch {
    body = {};
  }
  if (body.action === 'block') {
    const blocked = await blockMember(member.subject, params.peer);
    if (!blocked.ok) return Response.json({ error: blocked.error, stored: false }, { status: blocked.status, headers: NO_STORE });
    return Response.json({ stored: true, blocked: true }, { headers: NO_STORE });
  }
  if (body.action === 'report') {
    const messageId = typeof body.messageId === 'number' ? body.messageId : Number(body.messageId);
    const reported = await reportMemberMessage(member.subject, messageId);
    if (!reported.ok) return Response.json({ error: reported.error, stored: false }, { status: reported.status, headers: NO_STORE });
    return Response.json({ stored: true, reported: true }, { headers: NO_STORE });
  }
  const sent = await sendMemberMessage(member.subject, params.peer, body.body);
  if (!sent.ok) return Response.json({ error: sent.error, stored: false }, { status: sent.status, headers: NO_STORE });
  const thread = await readThread(member.subject, params.peer);
  if (!thread.ok) return Response.json({ stored: true, message: sent.message }, { headers: NO_STORE });
  return Response.json({
    stored: true,
    peerId: params.peer,
    peerName: thread.peerName,
    retention: thread.retention,
    messages: thread.messages,
  }, { headers: NO_STORE });
}
