import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { AGE_GATE_COOKIE, AGE_GATE_OPEN } from '@/lib/restored-pages/agePass';
import { overrideCookieOptions, stewardOverrideAccess } from '@/lib/age-gate/stewardOverride';
import { SUITE_COOKIE, safeNextPath } from '@/lib/gate/policy';
import { readSuiteSession } from '@/lib/gate/session';
import { readStewardGrant } from '@/lib/steward/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const PRIVATE = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' };

async function sessionOf() {
  const token = cookies().get(SUITE_COOKIE)?.value ?? '';
  const marker = cookies().get('baileyos_suite_signin')?.value ?? '';
  if (!token) return null;
  return readSuiteSession(token, marker);
}

async function accessOf() {
  const session = await sessionOf();
  if (!session) return stewardOverrideAccess(null, null);
  try {
    const grant = await readStewardGrant(session.subject);
    return stewardOverrideAccess(session.subject, grant);
  } catch {
    return { ok: false as const, status: 403 as const, error: 'Steward override only.' };
  }
}

export async function GET() {
  const access = await accessOf();
  return NextResponse.json({ steward: access.ok }, { headers: PRIVATE });
}

export async function POST(req: Request) {
  const access = await accessOf();
  if (!access.ok) {
    return NextResponse.json({ error: access.error }, { status: 403, headers: PRIVATE });
  }

  let loggedAuthority = false;
  let nextPath: string | null = null;
  try {
    const body = await req.json() as { loggedAuthority?: unknown; next?: unknown };
    loggedAuthority = body?.loggedAuthority === true;
    nextPath = safeNextPath(body?.next);
  } catch {
    loggedAuthority = false;
  }
  if (!loggedAuthority) {
    return NextResponse.json({ error: 'Steward override only.' }, { status: 403, headers: PRIVATE });
  }

  const res = NextResponse.json({ ok: true, next: nextPath }, { headers: PRIVATE });
  res.cookies.set(AGE_GATE_COOKIE, AGE_GATE_OPEN, overrideCookieOptions());
  return res;
}
