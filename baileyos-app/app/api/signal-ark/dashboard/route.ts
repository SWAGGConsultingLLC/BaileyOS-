import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { SUITE_COOKIE } from '@/lib/gate/policy';
import { linkedInPresentation } from '@/lib/identity';
import {
  DASHBOARD_NOT_CONNECTED,
  dashboardAccess,
  notStewardMessage,
  parseDashboardAction,
} from '@/lib/signal-ark/dashboard';
import {
  clearBeneficiaries,
  deleteBeneficiary,
  insertBeneficiaries,
  listBeneficiaries,
  updateBeneficiary,
} from '@/lib/signal-ark/dashboardStore';
import { readStewardGrant } from '@/lib/steward/store';
import { fetchSuiteUser } from '@/lib/suite/hosted';
import { readSuiteSession } from '@/lib/gate/session';
import { suiteConfig } from '@/lib/suite/verify';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const PRIVATE = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' };

type DashboardSession = { subject: string; name: string | null; steward: boolean };

async function readDashboardSession(): Promise<DashboardSession | null> {
  const token = cookies().get(SUITE_COOKIE)?.value ?? '';
  const marker = cookies().get('baileyos_suite_signin')?.value ?? '';
  if (!token) return null;
  const session = await readSuiteSession(token, marker);
  if (!session) return null;
  const grant = await readStewardGrant(session.subject).catch(() => null);
  const access = dashboardAccess(session.subject, grant);
  const config = suiteConfig();
  const user = config ? await fetchSuiteUser(token, config) : null;
  const identity = user?.identities?.find(item => item.provider === 'linkedin_oidc');
  const name = linkedInPresentation(identity?.identity_data ?? null).name;
  return { subject: session.subject, name, steward: access.kind === 'steward' };
}

function signedOut() {
  return NextResponse.json({ signedIn: false, steward: false }, { status: 401, headers: PRIVATE });
}

function notSteward(name: string | null) {
  return NextResponse.json({
    signedIn: true,
    steward: false,
    name,
    message: notStewardMessage(name),
  }, { headers: PRIVATE });
}

export async function GET() {
  try {
    const session = await readDashboardSession();
    if (!session) return signedOut();
    if (!session.steward) return notSteward(session.name);
    const listed = await listBeneficiaries();
    return NextResponse.json({
      signedIn: true,
      steward: true,
      name: session.name,
      connected: listed.connected,
      notice: listed.connected ? null : DASHBOARD_NOT_CONNECTED,
      beneficiaries: listed.rows,
    }, { headers: PRIVATE });
  } catch {
    return NextResponse.json({ error: 'The dashboard could not be read.' }, { status: 500, headers: PRIVATE });
  }
}

export async function POST(req: Request) {
  try {
    const session = await readDashboardSession();
    if (!session) return signedOut();
    if (!session.steward) {
      return NextResponse.json({
        signedIn: true,
        steward: false,
        name: session.name,
        message: notStewardMessage(session.name),
      }, { status: 403, headers: PRIVATE });
    }
    const action = parseDashboardAction(await req.json().catch(() => null));
    if (!action) return NextResponse.json({ error: 'The beneficiary change was not accepted.' }, { status: 400, headers: PRIVATE });
    if (action.action === 'create') {
      const rows = await insertBeneficiaries([action.row]);
      return NextResponse.json({ saved: true, row: rows[0] ?? null }, { headers: PRIVATE });
    }
    if (action.action === 'import') {
      const rows = await insertBeneficiaries(action.rows);
      return NextResponse.json({ saved: true, count: rows.length, rows }, { headers: PRIVATE });
    }
    if (action.action === 'update') {
      const row = await updateBeneficiary(action.id, action.state, action.history);
      if (!row) return NextResponse.json({ error: 'That signal could not be updated.' }, { status: 404, headers: PRIVATE });
      return NextResponse.json({ saved: true, row }, { headers: PRIVATE });
    }
    if (action.action === 'delete') {
      await deleteBeneficiary(action.id);
      return NextResponse.json({ saved: true }, { headers: PRIVATE });
    }
    await clearBeneficiaries();
    return NextResponse.json({ saved: true }, { headers: PRIVATE });
  } catch (error) {
    const missing = error instanceof Error && error.message === 'missing';
    return NextResponse.json(
      { error: missing ? DASHBOARD_NOT_CONNECTED : 'The beneficiary change could not be saved.' },
      { status: missing ? 409 : 500, headers: PRIVATE },
    );
  }
}
