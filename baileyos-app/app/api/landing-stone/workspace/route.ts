import { cookies } from 'next/headers';
import { listRulingBodies } from '@/lib/data-nest/rulings';
import { SUITE_COOKIE } from '@/lib/gate/policy';
import { readSuiteSession } from '@/lib/gate/session';
import {
  cleanHandoverDraft,
  decideHandoverSave,
  pendingHandover,
  HANDOVER_PENDING_MISSING,
} from '@/lib/landing-stone/handover';
import { readCurrentHandover, writeHandover } from '@/lib/landing-stone/handoverStore';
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
  const marker = (() => { try { return cookies().get('baileyos_suite_signin')?.value ?? ''; } catch { return ''; } })();
  const session = await readSuiteSession(token, marker);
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
  let handover = pendingHandover(false, HANDOVER_PENDING_MISSING);
  try {
    handover = await readCurrentHandover();
  } catch {
    handover = pendingHandover(false, HANDOVER_PENDING_MISSING);
  }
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
    handover,
    steward,
    panel: steward
      ? {
        writable: false,
        acts: ['review', 'hold', 'stand_down'],
        note: 'AI prepares. Steward ABSCS81 decides. Review, Hold, and Stand Down are not written from this page.',
      }
      : null,
    handoverEditor: steward
      ? {
        writable: true,
        note: 'Only the Steward grant for this exact account id can save the shared handover.',
      }
      : null,
    note: 'Sign-in does not activate the Landing Stone, mark consensus, or authorize a live write.',
  }, { headers: NO_STORE });
}

export async function POST(req: Request) {
  const who = await viewerOf(req);
  let body: Record<string, unknown> = {};
  try {
    const parsed = await req.json();
    if (parsed && typeof parsed === 'object') body = parsed as Record<string, unknown>;
  } catch {
    body = {};
  }
  if (body.action === 'save_handover') {
    const decision = decideHandoverSave({ signedIn: who.signedIn, steward: who.steward });
    if (!decision.ok) {
      return Response.json({ error: decision.error, stored: false }, { status: decision.status, headers: NO_STORE });
    }
    const cleaned = cleanHandoverDraft(body);
    if (!cleaned.ok) {
      return Response.json({ error: cleaned.error, stored: false }, { status: 400, headers: NO_STORE });
    }
    const written = await writeHandover(cleaned.fields);
    if (!written.ok) {
      return Response.json({ error: written.error, stored: false }, { status: written.status, headers: NO_STORE });
    }
    return Response.json({ stored: true, handover: written.handover }, { headers: NO_STORE });
  }
  const act = typeof body.act === 'string' ? body.act : '';
  const decision = decideWorkspaceAct({ signedIn: who.signedIn, steward: who.steward, act });
  return Response.json({ error: decision.error, stored: false }, { status: decision.status, headers: NO_STORE });
}
