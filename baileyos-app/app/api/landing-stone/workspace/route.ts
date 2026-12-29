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
import {
  cleanPrivateDraft,
  decidePrivateWrite,
  emptyPrivateSpace,
  PRIVATE_AWAITING,
} from '@/lib/landing-stone/privateSpace';
import { cleanNestPin, cleanNestPlace, emptyPrivateNest, NEST_AWAITING } from '@/lib/landing-stone/privateNest';
import { memberFrame } from '@/lib/landing-stone/memberFrame';
import { clearPrivateNestPlace, pinPrivateNestFeed, readPrivateNest, savePrivateNestPlace, unpinPrivateNestFeed } from '@/lib/landing-stone/privateNestStore';
import { readPrivateSpace, writePrivateItem } from '@/lib/landing-stone/privateSpaceStore';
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

async function viewerOf(req: Request): Promise<{ signedIn: boolean; steward: boolean; subject: string | null }> {
  const token = bearerOf(req) || cookieToken();
  if (!token) return { signedIn: false, steward: false, subject: null };
  const marker = (() => { try { return cookies().get('baileyos_suite_signin')?.value ?? ''; } catch { return ''; } })();
  const session = await readSuiteSession(token, marker);
  if (!session) return { signedIn: false, steward: false, subject: null };
  try {
    const grant = await readStewardGrant(session.subject);
    return { signedIn: true, steward: isActiveSteward(session.subject, grant), subject: session.subject };
  } catch {
    return { signedIn: true, steward: false, subject: session.subject };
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

async function stewardDeck() {
  const log = await listRulingBodies();
  const registry = liveSlots();
  const seats = workspaceSeats({ live: registry.live, slots: registry.slots, records: log.records });
  const landing = landingState(log);
  const witness = witnessLog(log);
  const corridor = workspaceCorridor(log);
  let handover = pendingHandover(false, HANDOVER_PENDING_MISSING);
  try {
    handover = await readCurrentHandover();
  } catch {
    handover = pendingHandover(false, HANDOVER_PENDING_MISSING);
  }
  return {
    space: 'steward' as const,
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
    steward: true,
    panel: {
      writable: false,
      acts: ['review', 'hold', 'stand_down'],
      note: 'AI prepares. Steward ABSCS81 decides. Review, Hold, and Stand Down are not written from this page.',
    },
    handoverEditor: {
      writable: true,
      note: 'Only the Steward grant for this exact account id can save the shared handover.',
    },
    note: 'Sign-in does not activate the Landing Stone, mark consensus, or authorize a live write.',
  };
}

export async function GET(req: Request) {
  const who = await viewerOf(req);
  if (!who.signedIn || !who.subject) {
    return Response.json({ error: 'Sign-in required.' }, { status: 401, headers: NO_STORE });
  }
  if (who.steward) {
    return Response.json(await stewardDeck(), { headers: NO_STORE });
  }
  let space = emptyPrivateSpace(false, PRIVATE_AWAITING);
  let nest = emptyPrivateNest(false, NEST_AWAITING);
  try {
    space = await readPrivateSpace(who.subject);
  } catch {
    space = emptyPrivateSpace(false, PRIVATE_AWAITING);
  }
  try {
    nest = await readPrivateNest(who.subject);
  } catch {
    nest = emptyPrivateNest(false, NEST_AWAITING);
  }
  const frame = memberFrame(nest.place);
  return Response.json({
    ...space,
    nest,
    frame,
    location: frame.label,
    steward: false,
    handover: null,
    witness: null,
    seats: [],
    corridor: [],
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
  if (body.action === 'save_private_nest_place') {
    const decision = decidePrivateWrite({ signedIn: who.signedIn, steward: who.steward });
    if (!decision.ok || !who.subject) {
      return Response.json({ error: decision.ok ? 'Sign-in required.' : decision.error, stored: false }, { status: decision.ok ? 401 : decision.status, headers: NO_STORE });
    }
    const cleaned = cleanNestPlace(body);
    if (!cleaned.ok) {
      return Response.json({ error: cleaned.error, stored: false }, { status: 400, headers: NO_STORE });
    }
    const written = await savePrivateNestPlace(who.subject, cleaned.place);
    if (!written.ok) {
      return Response.json({ error: written.error, stored: false }, { status: written.status, headers: NO_STORE });
    }
    return Response.json({ stored: true, nest: written.nest }, { headers: NO_STORE });
  }
  if (body.action === 'clear_private_nest_place') {
    const decision = decidePrivateWrite({ signedIn: who.signedIn, steward: who.steward });
    if (!decision.ok || !who.subject) {
      return Response.json({ error: decision.ok ? 'Sign-in required.' : decision.error, stored: false }, { status: decision.ok ? 401 : decision.status, headers: NO_STORE });
    }
    const written = await clearPrivateNestPlace(who.subject);
    if (!written.ok) {
      return Response.json({ error: written.error, stored: false }, { status: written.status, headers: NO_STORE });
    }
    return Response.json({ stored: true, nest: written.nest }, { headers: NO_STORE });
  }
  if (body.action === 'unpin_private_nest_feed') {
    const decision = decidePrivateWrite({ signedIn: who.signedIn, steward: who.steward });
    if (!decision.ok || !who.subject) {
      return Response.json({ error: decision.ok ? 'Sign-in required.' : decision.error, stored: false }, { status: decision.ok ? 401 : decision.status, headers: NO_STORE });
    }
    const pinId = Number(body.pinId);
    if (!Number.isInteger(pinId) || pinId < 1) {
      return Response.json({ error: 'Choose a pin to remove.', stored: false }, { status: 400, headers: NO_STORE });
    }
    const written = await unpinPrivateNestFeed(who.subject, pinId);
    if (!written.ok) {
      return Response.json({ error: written.error, stored: false }, { status: written.status, headers: NO_STORE });
    }
    return Response.json({ stored: true, nest: written.nest }, { headers: NO_STORE });
  }
  if (body.action === 'pin_private_nest_feed') {
    const decision = decidePrivateWrite({ signedIn: who.signedIn, steward: who.steward });
    if (!decision.ok || !who.subject) {
      return Response.json({ error: decision.ok ? 'Sign-in required.' : decision.error, stored: false }, { status: decision.ok ? 401 : decision.status, headers: NO_STORE });
    }
    const cleaned = cleanNestPin(body);
    if (!cleaned.ok) {
      return Response.json({ error: cleaned.error, stored: false }, { status: 400, headers: NO_STORE });
    }
    const written = await pinPrivateNestFeed(who.subject, cleaned.pin);
    if (!written.ok) {
      return Response.json({ error: written.error, stored: false }, { status: written.status, headers: NO_STORE });
    }
    return Response.json({ stored: true, nest: written.nest }, { headers: NO_STORE });
  }
  if (body.action === 'save_private_item') {
    const decision = decidePrivateWrite({ signedIn: who.signedIn, steward: who.steward });
    if (!decision.ok || !who.subject) {
      return Response.json({ error: decision.ok ? 'Sign-in required.' : decision.error, stored: false }, { status: decision.ok ? 401 : decision.status, headers: NO_STORE });
    }
    const cleaned = cleanPrivateDraft(body);
    if (!cleaned.ok) {
      return Response.json({ error: cleaned.error, stored: false }, { status: 400, headers: NO_STORE });
    }
    const written = await writePrivateItem(who.subject, cleaned.fields);
    if (!written.ok) {
      return Response.json({ error: written.error, stored: false }, { status: written.status, headers: NO_STORE });
    }
    return Response.json({ stored: true, space: written.space }, { headers: NO_STORE });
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
