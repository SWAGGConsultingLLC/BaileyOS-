import { hasBannedCopy, hasEmDash, hasSecretOrEmail, schemaMissing } from './handover';

export const PRIVATE_SPACE_MIGRATION = '20261229225000_landing_stone_private_items.sql';
export const PRIVATE_EMPTY =
  'Nothing is here yet. This is your private Landing Stone space. Other members cannot see it.';
export const PRIVATE_AWAITING =
  'Your private space is not open yet. Nothing from anyone else is shown.';
export const PRIVATE_READ_FAILED =
  'Your private space could not be read. Nothing from anyone else is shown.';

export const PRIVATE_TITLE_MAX = 160;
export const PRIVATE_BODY_MAX = 800;

export type PrivateItem = {
  id: number;
  title: string;
  body: string;
  updatedAt: string;
};

export type PrivateSpaceView = {
  space: 'private';
  ready: boolean;
  empty: boolean;
  items: PrivateItem[];
  note: string;
};

export type PrivateDraft = { title: string; body: string };

const SUBJECT = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export { schemaMissing };

export function emptyPrivateSpace(ready: boolean, note: string): PrivateSpaceView {
  return { space: 'private', ready, empty: true, items: [], note };
}

export function livePrivateSpace(items: PrivateItem[]): PrivateSpaceView {
  return {
    space: 'private',
    ready: true,
    empty: items.length === 0,
    items,
    note: items.length === 0 ? PRIVATE_EMPTY : 'This is your private Landing Stone space. Only you can see these notes.',
  };
}

/** A member may read or write only rows for this exact signed-in subject. */
export function ownsPrivateItem(subject: string, rowSubject: unknown): boolean {
  return SUBJECT.test(subject) && rowSubject === subject;
}

export function decidePrivateWrite(input: { signedIn: boolean; steward: boolean }): {
  ok: true;
} | {
  ok: false;
  status: 401 | 403;
  error: string;
} {
  if (!input.signedIn) return { ok: false, status: 401, error: 'Sign-in required.' };
  if (input.steward) return { ok: false, status: 403, error: 'The Steward keeps the shared workspace.' };
  return { ok: true };
}

function cleanField(value: unknown, max: number, label: string): { ok: true; value: string } | { ok: false; error: string } {
  if (typeof value !== 'string') return { ok: false, error: `Enter the ${label}.` };
  const trimmed = value.trim();
  if (!trimmed) return { ok: false, error: `Enter the ${label}.` };
  if (trimmed.length > max) return { ok: false, error: `The ${label} is too long.` };
  if (hasEmDash(trimmed)) return { ok: false, error: 'Use a comma, a period, or a colon in place of an em dash.' };
  if (hasBannedCopy(trimmed)) return { ok: false, error: 'Use plain words in place of a banned word.' };
  if (hasSecretOrEmail(trimmed)) return { ok: false, error: 'Leave out secrets, tokens, and email addresses.' };
  return { ok: true, value: trimmed };
}

export function cleanPrivateDraft(input: unknown): { ok: true; fields: PrivateDraft } | { ok: false; error: string } {
  if (!input || typeof input !== 'object') return { ok: false, error: 'Enter a title and a note.' };
  const body = input as Record<string, unknown>;
  const title = cleanField(body.title, PRIVATE_TITLE_MAX, 'title');
  if (!title.ok) return title;
  const note = cleanField(body.body ?? body.note, PRIVATE_BODY_MAX, 'note');
  if (!note.ok) return note;
  return { ok: true, fields: { title: title.value, body: note.value } };
}

export function itemFromRow(row: {
  id?: unknown;
  subject_id?: unknown;
  title?: unknown;
  body?: unknown;
  updated_at?: unknown;
}, subject: string): PrivateItem | null {
  if (!ownsPrivateItem(subject, row.subject_id)) return null;
  if (typeof row.id !== 'number' || row.id < 1) return null;
  if (typeof row.title !== 'string' || !row.title.trim()) return null;
  if (typeof row.body !== 'string' || !row.body.trim()) return null;
  if (typeof row.updated_at !== 'string' || !row.updated_at.trim()) return null;
  return { id: row.id, title: row.title.trim(), body: row.body.trim(), updatedAt: row.updated_at };
}
