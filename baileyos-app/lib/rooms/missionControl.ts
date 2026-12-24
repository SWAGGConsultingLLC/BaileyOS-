/**
 * Mission Control is the operational command room.
 * Static framing lists the corridor and working routes.
 * LIVE marks appear only after a successful corridor read.
 */

import { CORRIDOR_NAMES } from '../landing-stone/corridor';

export type FormationPosture = 'STATIC FRAMING' | 'LIVE' | 'PENDING';

export type FormationStep = {
  id: string;
  name: (typeof CORRIDOR_NAMES)[number];
  mark: string;
  href?: string;
  reason?: string;
  posture: FormationPosture;
};

export const COMMAND_ROOMS = [
  {
    href: '/landing-stone/workspace',
    title: 'Landing Stone workspace',
    detail: 'Shared handover brief, seats, witness log, and steward review.',
  },
  {
    href: '/launch',
    title: 'Suite launch',
    detail: 'Return to the signed-in room list.',
  },
  {
    href: '/suite',
    title: 'Suite return',
    detail: '360° Brewing sign-in return. This room does not grant steward access.',
  },
  {
    href: '/data-nest',
    title: 'Data Nest',
    detail: 'Live weather, road and safety alerts.',
  },
  {
    href: '/living-archive',
    title: 'Living Archive',
    detail: '28-day retention and closed-cycle records.',
  },
] as const;

const STEP_IDS = [
  'canon',
  'signal-ark',
  'landing-stone',
  'type-check',
  'replay-validation',
  'witness-log',
  'independent-verification',
  'steward-review',
] as const;

const STEP_HREFS: Partial<Record<(typeof STEP_IDS)[number], string>> = {
  canon: '/canon',
  'signal-ark': '/signal-ark',
  'landing-stone': '/landing-stone/workspace',
  'type-check': '/landing-stone/type-check',
  'witness-log': '/landing-stone/workspace',
  'steward-review': '/landing-stone/workspace',
};

export const PENDING_FORMATION: FormationStep[] = CORRIDOR_NAMES.map((name, index) => {
  const id = STEP_IDS[index];
  const linked = id === 'canon' || id === 'signal-ark';
  return {
    id,
    name,
    mark: linked ? 'linked' : 'PENDING',
    href: STEP_HREFS[id],
    reason: linked
      ? 'Working route. This command room does not read a live status for this step yet.'
      : id === 'steward-review'
        ? 'AI prepares, Steward ABSCS81 decides.'
        : 'No live mark is wired for this step on this page yet.',
    posture: linked ? 'STATIC FRAMING' : 'PENDING',
  };
});

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object') return null;
  return value as Record<string, unknown>;
}

function postureForMark(mark: string): FormationPosture {
  if (mark.includes('LIVE')) return 'LIVE';
  if (mark === 'linked') return 'STATIC FRAMING';
  return 'PENDING';
}

/** Accept a corridor payload only when every step name matches the confirmed order. */
export function formationFromCorridorPayload(payload: unknown): FormationStep[] | null {
  const root = asRecord(payload);
  if (!root || !Array.isArray(root.steps) || root.steps.length !== CORRIDOR_NAMES.length) return null;

  const steps: FormationStep[] = [];
  for (let index = 0; index < CORRIDOR_NAMES.length; index += 1) {
    const raw = asRecord(root.steps[index]);
    if (!raw) return null;
    if (raw.name !== CORRIDOR_NAMES[index]) return null;
    if (typeof raw.mark !== 'string' || raw.mark.length < 1 || raw.mark.length > 80) return null;
    const id = typeof raw.id === 'string' && raw.id.length > 0 ? raw.id : STEP_IDS[index];
    const href = STEP_HREFS[STEP_IDS[index]] || (typeof raw.href === 'string' ? raw.href : undefined);
    const reason = typeof raw.reason === 'string' && raw.reason.length > 0 ? raw.reason : undefined;
    steps.push({
      id,
      name: CORRIDOR_NAMES[index],
      mark: raw.mark,
      href,
      reason,
      posture: postureForMark(raw.mark),
    });
  }
  return steps;
}

export function liveVerifiedPieces(steps: FormationStep[]): FormationStep[] {
  return steps.filter((step) => step.posture === 'LIVE');
}

export function pendingPieces(steps: FormationStep[]): FormationStep[] {
  return steps.filter((step) => step.posture === 'PENDING' || step.mark.includes('PENDING'));
}
