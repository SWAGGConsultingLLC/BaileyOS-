import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { AGE_GATE_COOKIE } from '@/lib/restored-pages/agePass';
import { overrideCookieOptions, serverOverrideHardVetoes, stewardOverrideAccess } from '@/lib/age-gate/stewardOverride';
import { signAgeGateToken } from '@/lib/age-gate/token';
import { SUITE_COOKIE, safeNextPath } from '@/lib/gate/policy';
import { readSuiteSession } from '@/lib/gate/session';
import { readStewardGrant } from '@/lib/steward/store';
import { admin } from '@/lib/supabaseAdmin';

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

async function recordOverrideAct(subject: string): Promise<boolean> {
  try {
    const { error } = await admin().from('age_gate_override_acts').insert({
      subject_id: subject,
      reason_code: 'steward-override',
    });
    return !error;
  } catch {
    return false;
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

  let nextPath: string | null = null;
  let claim: Record<string, unknown> = {};
  try {
    const body = await req.json() as Record<string, unknown>;
    nextPath = safeNextPath(body?.next);
    claim = body ?? {};
  } catch {
    return NextResponse.json({ error: 'Steward override only.' }, { status: 403, headers: PRIVATE });
  }

  if (serverOverrideHardVetoes(claim).length > 0) {
    return NextResponse.json({ error: 'Hard veto. The gate holds.' }, { status: 403, headers: PRIVATE });
  }

  const recorded = await recordOverrideAct(access.subject);
  if (!recorded) {
    return NextResponse.json({ error: 'Override could not be recorded.' }, { status: 403, headers: PRIVATE });
  }

  const token = await signAgeGateToken({ kind: 'steward', subject: access.subject });
  if (!token) {
    return NextResponse.json({ error: 'Override could not be recorded.' }, { status: 403, headers: PRIVATE });
  }

  const res = NextResponse.json({ ok: true, next: nextPath }, { headers: PRIVATE });
  res.cookies.set(AGE_GATE_COOKIE, token, overrideCookieOptions());
  return res;
}
