import { cookies } from 'next/headers';
import { listRulingBodies } from '@/lib/data-nest/rulings';
import { SUITE_COOKIE } from '@/lib/gate/policy';
import { readSuiteSession } from '@/lib/gate/session';
import { loadSlotConfig, slotViews } from '@/lib/landing-stone/slots';
import {
  availableProviderTags,
  CANON_ORIGIN,
  decideWorkspaceAct,
  landingState,
  stewardPanelVisible,
  witnessLog,
  workspaceCorridor,
  workspaceSeats,
  WORKSPACE_LOCATION,
} from '@/lib/landing-stone/workspace';
import { isActiveSteward } from '@/lib/steward/decide';
import { readStewardGrant } from '@/lib/steward/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const NO_STORE = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' };

function bearerOf(req: Request): string {
  return (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '').trim();
}

function cookieToken(): string {
  try {
    return cookies().get(SUITE_COOKIE)?.value ?? '';
  } catch {
    return '';
  }
}

async function viewerOf(req: Request): Promise<{ signedIn: boolean; steward: boolean }> {
  const token = bearerOf(req) || cookieToken();
  if (!token) return { signedIn: false, steward: false };
  const session = await readSuiteSession(token);
  if (!session) return { signedIn: false, steward: false };
  try {
    const grant = await readStewardGrant(session.subject);
    return { signedIn: true, steward: isActiveSteward(session.subject, grant) };
  } catch {
    return { signedIn: true, steward: false };
  }
}

function liveSlots(): { live: boolean; slots: ReturnType<typeof slotViews> } {
  try {
    const config = loadSlotConfig();
    return { live: true, slots: slotViews(config.slots, process.env) };
  } catch {
    return { live: false, slots: [] };
  }
}

export async function GET(req: Request) {
  const who = await viewerOf(req);
  if (!who.signedIn) {
    return Response.json({ error: 'Sign-in required.' }, { status: 401, headers: NO_STORE });
  }
  const log = await listRulingBodies();
  const registry = liveSlots();
  const seats = workspaceSeats({ live: registry.live, slots: registry.slots, records: log.records });
  const landing = landingState(log);
  const witness = witnessLog(log);
  const corridor = workspaceCorridor(log);
  const steward = stewardPanelVisible(who.signedIn, who.steward);
  return Response.json({
    location: WORKSPACE_LOCATION,
    canon: {
      href: CANON_ORIGIN,
      price: '$0.00',
      signIn: false,
      logging: false,
    },
    corridor: corridor.steps,
    landing,
    seats,
    availableTags: availableProviderTags({ live: registry.live, slots: registry.slots, seats }),
    witness,
    steward,
    panel: steward
      ? {
        writable: false,
        acts: ['review', 'hold', 'stand_down'],
        note: 'AI prepares. Steward ABSCS81 decides. This panel does not write.',
      }
      : null,
    note: 'Sign-in does not activate the Landing Stone, mark consensus, or authorize a live write.',
  }, { headers: NO_STORE });
}

export async function POST(req: Request) {
  const who = await viewerOf(req);
  let act = '';
  try {
    const body = await req.json() as { act?: unknown };
    act = typeof body.act === 'string' ? body.act : '';
  } catch {
    act = '';
  }
  const decision = decideWorkspaceAct({ signedIn: who.signedIn, steward: who.steward, act });
  return Response.json({ error: decision.error, stored: false }, { status: decision.status, headers: NO_STORE });
}
