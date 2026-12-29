import { publicMemberHome } from '@/lib/members/memory';
import { readMemberHome, saveMemberCard } from '@/lib/members/store';
import { readSuiteMember } from '@/lib/members/session';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const NO_STORE = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' };

export async function GET(req: Request) {
  const member = await readSuiteMember(req);
  if (!member) return Response.json({ error: 'Sign-in required.' }, { status: 401, headers: NO_STORE });
  const home = await readMemberHome(member.subject, member.displayName);
  return Response.json(publicMemberHome(home), { headers: NO_STORE });
}

export async function POST(req: Request) {
  const member = await readSuiteMember(req);
  if (!member) return Response.json({ error: 'Sign-in required.' }, { status: 401, headers: NO_STORE });
  let body: unknown = {};
  try {
    body = await req.json();
  } catch {
    body = {};
  }
  const saved = await saveMemberCard(member.subject, member.displayName, body);
  if (!saved.ok) {
    return Response.json({ error: saved.error, stored: false }, { status: saved.status, headers: NO_STORE });
  }
  return Response.json({ stored: true, ...publicMemberHome(saved.home) }, { headers: NO_STORE });
}
