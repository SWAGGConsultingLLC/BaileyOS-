/** Shared Landing Stone handover brief. No personal data. No invented rows. */

export const HANDOVER_MIGRATION = '20261219004500_landing_stone_handovers.sql';
export const HANDOVER_LOCATION = 'Grand Junction, CO';
export const HANDOVER_RETENTION =
  'Handover rows keep 28-day retention metadata. This store holds no name, email, or account id.';
export const HANDOVER_AWAITING =
  'The handover migration is awaiting Steward approval. Nothing was saved.';
export const HANDOVER_PENDING_EMPTY = 'No handover is stored yet.';
export const HANDOVER_PENDING_MISSING =
  'The handover table is not connected. Status stays PENDING.';
export const HANDOVER_READ_FAILED = 'The handover could not be read. Status stays PENDING.';

export const HANDOVER_TITLE_MAX = 160;
export const HANDOVER_LOCKED_MAX = 800;
export const HANDOVER_OPEN_MAX = 800;
export const HANDOVER_NEXT_MAX = 240;

export type HandoverStatus = 'LIVE' | 'PENDING';
export type HandoverSeat = 'full' | 'gemini' | 'kimi' | 'grok';

export type HandoverFields = {
  title: string;
  lockedState: string;
  openDecisions: string;
  nextAction: string;
};

export type HandoverView = {
  status: HandoverStatus;
  connected: boolean;
  stored: boolean;
  version: number | null;
  title: string | null;
  lockedState: string | null;
  openDecisions: string | null;
  nextAction: string | null;
  updatedAt: string | null;
  updatedMountain: string | null;
  reason: string;
  retention: string;
  migration: string;
};

export type HandoverDraftResult =
  | { ok: true; fields: HandoverFields }
  | { ok: false; error: string };

export type HandoverSaveDecision =
  | { ok: true }
  | { ok: false; status: 401 | 403; error: string };

const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const SECRET =
  /bearer\s+[a-z0-9._\-]+|\b(api[_-]?key|secret key|password|service_role)\b|sk-[a-z0-9]{8,}|eyJ[a-zA-Z0-9_-]{20,}/i;

/** True when the handover tables are not in this database yet. */
export function schemaMissing(error: { message?: string; code?: string } | null | undefined): boolean {
  const text = `${error?.code ?? ''} ${error?.message ?? ''}`;
  return /PGRST204|PGRST205|42P01|42703|schema cache|does not exist/i.test(text);
}

export function hasEmDash(value: string): boolean {
  return value.includes('\u2014');
}

export function hasBannedCopy(value: string): boolean {
  return /\bproof\b/i.test(value) || /tamper-proof/i.test(value) || /\bSAFE\b/.test(value);
}

export function hasSecretOrEmail(value: string): boolean {
  return EMAIL.test(value) || SECRET.test(value);
}

/** Replace banned punctuation in copied text. Stored rows are rejected instead. */
export function cleanCopiedText(value: string): string {
  return value.replace(/\u2014/g, ', ').replace(/\s+,/g, ',').trim();
}

export function formatHandoverMountain(iso: string): string | null {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Denver',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'short',
  }).format(date);
}

export function pendingHandover(connected: boolean, reason: string): HandoverView {
  return {
    status: 'PENDING',
    connected,
    stored: false,
    version: null,
    title: null,
    lockedState: null,
    openDecisions: null,
    nextAction: null,
    updatedAt: null,
    updatedMountain: null,
    reason,
    retention: HANDOVER_RETENTION,
    migration: HANDOVER_MIGRATION,
  };
}

export function liveHandover(row: {
  version: unknown;
  title: unknown;
  locked_state: unknown;
  open_decisions: unknown;
  next_action: unknown;
  created_at: unknown;
}): HandoverView | null {
  if (typeof row.version !== 'number' || row.version < 1) return null;
  if (typeof row.title !== 'string' || !row.title.trim()) return null;
  if (typeof row.locked_state !== 'string' || !row.locked_state.trim()) return null;
  if (typeof row.open_decisions !== 'string' || !row.open_decisions.trim()) return null;
  if (typeof row.next_action !== 'string' || !row.next_action.trim()) return null;
  if (typeof row.created_at !== 'string' || !row.created_at.trim()) return null;
  const mountain = formatHandoverMountain(row.created_at);
  if (!mountain) return null;
  return {
    status: 'LIVE',
    connected: true,
    stored: true,
    version: row.version,
    title: row.title.trim(),
    lockedState: row.locked_state.trim(),
    openDecisions: row.open_decisions.trim(),
    nextAction: row.next_action.trim(),
    updatedAt: row.created_at,
    updatedMountain: mountain,
    reason: 'Loaded from the stored handover.',
    retention: HANDOVER_RETENTION,
    migration: HANDOVER_MIGRATION,
  };
}

function cleanField(value: unknown, max: number, label: string): { ok: true; value: string } | { ok: false; error: string } {
  if (typeof value !== 'string') return { ok: false, error: `Enter the ${label}.` };
  const trimmed = value.trim();
  if (!trimmed) return { ok: false, error: `Enter the ${label}.` };
  if (trimmed.length > max) return { ok: false, error: `The ${label} is too long.` };
  if (hasEmDash(trimmed)) return { ok: false, error: 'Use a comma, a period, or a colon in place of an em dash.' };
  if (hasBannedCopy(trimmed)) return { ok: false, error: 'Use evidence, tamper-evident, or NO ACTIVE VETO in place of a banned word.' };
  if (hasSecretOrEmail(trimmed)) return { ok: false, error: 'Leave out secrets, tokens, and email addresses.' };
  return { ok: true, value: trimmed };
}

export function cleanHandoverDraft(input: unknown): HandoverDraftResult {
  if (!input || typeof input !== 'object') {
    return { ok: false, error: 'Enter the title, locked state, open decisions, and next single action.' };
  }
  const body = input as Record<string, unknown>;
  const title = cleanField(body.title, HANDOVER_TITLE_MAX, 'title');
  if (!title.ok) return title;
  const lockedState = cleanField(body.lockedState ?? body.locked_state, HANDOVER_LOCKED_MAX, 'locked state summary');
  if (!lockedState.ok) return lockedState;
  const openDecisions = cleanField(body.openDecisions ?? body.open_decisions, HANDOVER_OPEN_MAX, 'open decisions');
  if (!openDecisions.ok) return openDecisions;
  const nextAction = cleanField(body.nextAction ?? body.next_action, HANDOVER_NEXT_MAX, 'next single action');
  if (!nextAction.ok) return nextAction;
  return {
    ok: true,
    fields: {
      title: title.value,
      lockedState: lockedState.value,
      openDecisions: openDecisions.value,
      nextAction: nextAction.value,
    },
  };
}

/** LinkedIn sign-in alone never grants a handover write. Email is not an input. */
export function decideHandoverSave(input: { signedIn: boolean; steward: boolean }): HandoverSaveDecision {
  if (!input.signedIn) return { ok: false, status: 401, error: 'Sign-in required.' };
  if (!input.steward) return { ok: false, status: 403, error: 'Steward only' };
  return { ok: true };
}

function seatLead(seat: HandoverSeat): string {
  if (seat === 'gemini') return 'Copy for Gemini. Read this shared Landing Stone handover before you answer.';
  if (seat === 'kimi') return 'Copy for Kimi. Read this shared Landing Stone handover before you answer.';
  if (seat === 'grok') return 'Copy for Grok. Read this shared Landing Stone handover before you answer.';
  return 'Shared Landing Stone handover for every AI seat.';
}

/** Plain-text brief for AI seats. Missing rows stay PENDING. Nothing is invented. */
export function assembleHandoverCopy(view: HandoverView, seat: HandoverSeat = 'full'): string {
  const lines = [
    seatLead(seat),
    `Location: ${HANDOVER_LOCATION}`,
    `Status: ${view.status}`,
    view.updatedMountain && view.updatedAt
      ? `Updated: ${view.updatedMountain} / ${view.updatedAt}`
      : 'Updated: not stored',
    view.version ? `Version: ${view.version}` : 'Version: none',
    '',
    view.stored && view.title ? `Title: ${view.title}` : 'Title: PENDING. No handover is stored yet.',
    view.stored && view.lockedState ? `Locked state: ${view.lockedState}` : 'Locked state: PENDING.',
    view.stored && view.openDecisions ? `Open decisions: ${view.openDecisions}` : 'Open decisions: PENDING.',
    view.stored && view.nextAction ? `Next single action: ${view.nextAction}` : 'Next single action: PENDING.',
    '',
    view.reason,
    'AI prepares. Steward ABSCS81 decides.',
    'This brief stores no name, email, or account id.',
  ];
  return cleanCopiedText(lines.join('\n'));
}

export function copiedNotice(seat: HandoverSeat): string {
  if (seat === 'gemini') return 'Copied for Gemini.';
  if (seat === 'kimi') return 'Copied for Kimi.';
  if (seat === 'grok') return 'Copied for Grok.';
  return 'Copied full handover.';
}
