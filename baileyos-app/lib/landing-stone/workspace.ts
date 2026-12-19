import { corridorReport, type CorridorLog, type CorridorStep } from './corridor';
import type { SlotView } from './slots';

/** Public 81 Canon origin. Free, no sign-in, no logging. Never 81.grok.me. */
export const CANON_ORIGIN = 'https://os.swaggconsulting.com/canon';
export const WORKSPACE_SEAT_COUNT = 4;
export const WORKSPACE_LOCATION = 'Grand Junction, CO';
export const READ_ONLY_WRITE = 'This workspace is read-only. Review, Hold, and Stand Down are not written from this page.';

export type SeatSource = 'LIVE' | 'SAMPLE';

export type WorkspaceSeat = {
  seat: string;
  filled: boolean;
  provider: string | null;
  slotId: string | null;
  status: string;
  source: SeatSource;
  vote: string;
};

export type WitnessEntry = {
  sequence: number | null;
  record: string | null;
  previous: string | null;
  ruling: string | null;
  created: string | null;
};

export type WitnessLog = {
  source: SeatSource;
  mark: string;
  reason: string;
  entries: WitnessEntry[];
};

export type LandingState = {
  source: SeatSource;
  mark: string;
  reason: string;
  activated: false;
  consensus: 'PENDING';
  consensusNote: string;
};

export type StewardActName = 'review' | 'hold' | 'stand_down';

export type WorkspaceActDecision = {
  ok: false;
  status: 400 | 401 | 403 | 405;
  error: string;
};

const HEX64 = /^[0-9a-f]{64}$/;
const READ_FAILED = 'The ruling log could not be read.';
const SLOT_FAILED = 'The slot list could not be read.';

function seatLabel(index: number): string {
  return String(index + 1).padStart(2, '0');
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' ? value as Record<string, unknown> : null;
}

function hexOrNull(value: unknown): string | null {
  return typeof value === 'string' && HEX64.test(value) ? value : null;
}

function latestRuling(records: unknown[]): Record<string, unknown> | null {
  for (let i = records.length - 1; i >= 0; i -= 1) {
    const body = asRecord(records[i]);
    if (!body) continue;
    const queen = asRecord(body.queen);
    if (queen?.ruling === 'GENESIS') continue;
    return body;
  }
  return null;
}

function slug(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(' ')[0] || '';
}

/** Stored reviewer outcome only. Missing rows stay "no vote recorded". */
export function storedSeatVote(records: unknown[], provider: string | null): string {
  if (!provider) return 'no vote recorded';
  const latest = latestRuling(records);
  if (!latest) return 'no vote recorded';
  const wanted = slug(provider);
  const rows = Array.isArray(latest.verdicts) ? latest.verdicts : [];
  for (const row of rows) {
    const verdict = asRecord(row);
    if (!verdict || typeof verdict.reviewer !== 'string') continue;
    if (slug(verdict.reviewer) !== wanted && verdict.reviewer.toLowerCase() !== provider.toLowerCase()) continue;
    if (typeof verdict.outcome === 'string' && verdict.outcome.trim()) return verdict.outcome.trim();
    if (typeof verdict.verdict === 'string' && verdict.verdict.trim()) return verdict.verdict.trim();
  }
  return 'no vote recorded';
}

/**
 * Four seats. Provider tags come from the live slot list.
 * A failed read stays SAMPLE and vacant. Votes are never invented.
 */
export function workspaceSeats(input: {
  live: boolean;
  slots: Pick<SlotView, 'id' | 'name' | 'enabled' | 'status'>[];
  records?: unknown[];
}): WorkspaceSeat[] {
  const records = input.records || [];
  if (!input.live) {
    return Array.from({ length: WORKSPACE_SEAT_COUNT }, (_, index) => ({
      seat: seatLabel(index),
      filled: false,
      provider: null,
      slotId: null,
      status: 'SAMPLE · PENDING',
      source: 'SAMPLE' as const,
      vote: 'no vote recorded',
    }));
  }
  const enabled = input.slots.filter((slot) => slot.enabled);
  return Array.from({ length: WORKSPACE_SEAT_COUNT }, (_, index) => {
    const slot = enabled[index];
    if (!slot) {
      return {
        seat: seatLabel(index),
        filled: false,
        provider: null,
        slotId: null,
        status: 'vacant',
        source: 'LIVE' as const,
        vote: 'no vote recorded',
      };
    }
    return {
      seat: seatLabel(index),
      filled: true,
      provider: slot.name,
      slotId: slot.id,
      status: slot.status,
      source: 'LIVE' as const,
      vote: storedSeatVote(records, slot.name),
    };
  });
}

/** Registry names that are not seated. Tags stay swappable and are not hard-wired. */
export function availableProviderTags(input: {
  live: boolean;
  slots: Pick<SlotView, 'id' | 'name' | 'enabled'>[];
  seats: WorkspaceSeat[];
}): { id: string; name: string; enabled: boolean }[] {
  if (!input.live) return [];
  const seated = new Set(input.seats.map((seat) => seat.slotId).filter((id): id is string => Boolean(id)));
  return input.slots
    .filter((slot) => !seated.has(slot.id))
    .map((slot) => ({ id: slot.id, name: slot.name, enabled: slot.enabled }));
}

export function landingState(log: CorridorLog): LandingState {
  if (!log.configured || log.error) {
    return {
      source: 'SAMPLE',
      mark: 'SAMPLE · PENDING',
      reason: log.error || READ_FAILED,
      activated: false,
      consensus: 'PENDING',
      consensusNote: 'Sign-in does not activate the Landing Stone or mark consensus.',
    };
  }
  if (log.records.length === 0) {
    return {
      source: 'LIVE',
      mark: 'LIVE · PENDING',
      reason: 'no ruling records yet',
      activated: false,
      consensus: 'PENDING',
      consensusNote: 'No stored ruling. Consensus stays PENDING.',
    };
  }
  const count = log.records.length;
  return {
    source: 'LIVE',
    mark: 'LIVE · PENDING',
    reason: count === 1 ? '1 ruling record stored' : `${count} ruling records stored`,
    activated: false,
    consensus: 'PENDING',
    consensusNote: 'Stored records are evidence for review. Consensus stays PENDING until Steward Review.',
  };
}

export function witnessLog(log: CorridorLog): WitnessLog {
  if (!log.configured || log.error) {
    return {
      source: 'SAMPLE',
      mark: 'SAMPLE · PENDING',
      reason: log.error || READ_FAILED,
      entries: [],
    };
  }
  const entries: WitnessEntry[] = [];
  for (const row of log.records) {
    const body = asRecord(row);
    if (!body) continue;
    const queen = asRecord(body.queen);
    entries.push({
      sequence: typeof body.sequence_number === 'number' ? body.sequence_number : null,
      record: hexOrNull(body.record_sha256),
      previous: hexOrNull(body.prev_record_sha256),
      ruling: typeof queen?.ruling === 'string' ? queen.ruling : null,
      created: typeof body.created_at === 'string' ? body.created_at : null,
    });
  }
  if (entries.length === 0) {
    return {
      source: 'LIVE',
      mark: 'PENDING',
      reason: 'no ruling records yet',
      entries: [],
    };
  }
  return {
    source: 'LIVE',
    mark: 'LIVE · PENDING',
    reason: entries.length === 1 ? '1 tamper-evident decision record' : `${entries.length} tamper-evident decision records`,
    entries,
  };
}

export function workspaceCorridor(log: CorridorLog): { steps: CorridorStep[] } {
  const report = corridorReport(log);
  const steps = report.steps.map((step) => {
    if (step.id !== 'canon') return step;
    return { ...step, href: CANON_ORIGIN };
  });
  return { steps };
}

/** LinkedIn sign-in alone never grants the panel. Email is not an input. */
export function stewardPanelVisible(signedIn: boolean, steward: boolean): boolean {
  return signedIn === true && steward === true;
}

/** Steward acts on this page never write. A missing grant stays closed. */
export function decideWorkspaceAct(input: {
  signedIn: boolean;
  steward: boolean;
  act: string;
}): WorkspaceActDecision {
  if (!input.signedIn) return { ok: false, status: 401, error: 'Sign-in required.' };
  if (!input.steward) return { ok: false, status: 403, error: 'Steward only' };
  if (input.act === 'review' || input.act === 'hold' || input.act === 'stand_down') {
    return { ok: false, status: 405, error: READ_ONLY_WRITE };
  }
  return { ok: false, status: 400, error: 'Unknown steward act.' };
}

export function slotReadFailed(): { live: false; slots: []; reason: string } {
  return { live: false, slots: [], reason: SLOT_FAILED };
}
