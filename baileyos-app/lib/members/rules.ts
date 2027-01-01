import { linkedInPresentation } from '../identity';
import { schemaMissing } from '../landing-stone/handover';

export const MEMBER_DM_MIGRATION = '20261229233000_suite_member_dms.sql';
export const MEMBER_RETENTION_DAYS = 28;
export const MEMBER_RETENTION_MS = MEMBER_RETENTION_DAYS * 24 * 60 * 60 * 1000;
export const MEMBER_COMING_SOON =
  'Member cards and messages are coming soon. Nothing from anyone else is shown.';
export const MEMBER_READ_FAILED =
  'Member cards and messages could not be read. Nothing from anyone else is shown.';
export const MEMBER_RETENTION_NOTE =
  'Messages older than 28 days are removed when someone opens or sends a message. There is no overnight job.';
export const MEMBER_EMPTY_LIST =
  'No members are showing yet. A member appears here only after they choose to be visible.';
export const MEMBER_EMPTY_INBOX =
  'No conversations yet. Open a visible member and send a private message.';
export const MESSAGE_MAX = 1000;
export const NAME_FALLBACK = 'Member';

const SUBJECT = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/;

export type MemberCard = {
  subjectId: string;
  displayName: string;
  profileUrl: string | null;
  visible: boolean;
};

export type PublicMemberCard = {
  subjectId: string;
  displayName: string;
  profileUrl: string | null;
};

export type DmMessage = {
  id: number;
  senderId: string;
  recipientId: string;
  body: string;
  createdAt: string;
};

export type DmBlock = {
  blockerId: string;
  blockedId: string;
};

export type DmReport = {
  id: number;
  reporterId: string;
  messageId: number;
  senderId: string;
  recipientId: string;
  body: string;
  createdAt: string;
};

export type MemberHome = {
  ready: boolean;
  note: string;
  retention: string;
  me: MemberCard | null;
  members: PublicMemberCard[];
};

export { schemaMissing };

export function isSubjectId(value: unknown): value is string {
  return typeof value === 'string' && SUBJECT.test(value);
}

export function retentionCutoff(now: number): number {
  return now - MEMBER_RETENTION_MS;
}

export function isExpiredMessage(createdAt: string, now: number): boolean {
  const ms = Date.parse(createdAt);
  if (!Number.isFinite(ms)) return true;
  return ms < retentionCutoff(now);
}

export function keepFreshMessages(messages: DmMessage[], now: number): DmMessage[] {
  return messages.filter(message => !isExpiredMessage(message.createdAt, now));
}

export function keepFreshReports(reports: DmReport[], now: number): DmReport[] {
  return reports.filter(report => !isExpiredMessage(report.createdAt, now));
}

/** Name from the signed-in Google, X, LinkedIn, or Facebook identity. Email, ids, and a typed nickname are not used. */
export function linkedInMemberName(identityData: unknown): string {
  const name = linkedInPresentation(identityData).name;
  return name || NAME_FALLBACK;
}

export function oauthMemberName(identityData: unknown): string {
  return linkedInMemberName(identityData);
}

export function cleanProfileUrl(value: unknown): { ok: true; url: string | null } | { ok: false; error: string } {
  if (value == null) return { ok: true, url: null };
  if (typeof value !== 'string') return { ok: false, error: 'Enter a LinkedIn profile link, or leave it blank.' };
  const trimmed = value.trim();
  if (!trimmed) return { ok: true, url: null };
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, error: 'Enter a LinkedIn profile link that starts with https://.' };
  }
  if (parsed.protocol !== 'https:') {
    return { ok: false, error: 'Enter a LinkedIn profile link that starts with https://.' };
  }
  const host = parsed.hostname.toLowerCase();
  if (host !== 'linkedin.com' && host !== 'www.linkedin.com') {
    return { ok: false, error: 'Use a LinkedIn profile link.' };
  }
  const path = parsed.pathname.replace(/\/+$/, '');
  if (!/^\/in\/[A-Za-z0-9._%-]{1,100}$/.test(path)) {
    return { ok: false, error: 'Use a LinkedIn profile link in the form https://www.linkedin.com/in/your-name.' };
  }
  return { ok: true, url: `https://www.linkedin.com${path}` };
}

export function cleanCardSave(input: unknown): {
  ok: true;
  visible: boolean;
  profileUrl: string | null;
} | { ok: false; error: string } {
  if (!input || typeof input !== 'object') return { ok: false, error: 'Save your member card.' };
  const body = input as Record<string, unknown>;
  const visible = body.visible === true;
  const cleaned = cleanProfileUrl(body.profileUrl ?? body.profile_url ?? null);
  if (!cleaned.ok) return cleaned;
  if (cleaned.url && body.confirmProfileUrl !== true && body.confirm_profile_url !== true) {
    return { ok: false, error: 'Confirm the LinkedIn profile link before it is shown.' };
  }
  return { ok: true, visible, profileUrl: cleaned.url };
}

export function cleanMessageBody(value: unknown): { ok: true; body: string } | { ok: false; error: string } {
  if (typeof value !== 'string') return { ok: false, error: 'Write a message.' };
  const trimmed = value.trim();
  if (!trimmed) return { ok: false, error: 'Write a message.' };
  if (trimmed.length > MESSAGE_MAX) return { ok: false, error: 'That message is too long.' };
  if (CONTROL.test(trimmed) || trimmed.includes('\u2014')) {
    return { ok: false, error: 'Use plain text in the message.' };
  }
  return { ok: true, body: trimmed };
}

export function cardFromRow(row: {
  subject_id?: unknown;
  display_name?: unknown;
  profile_url?: unknown;
  visible?: unknown;
}): MemberCard | null {
  if (!isSubjectId(row.subject_id)) return null;
  if (typeof row.display_name !== 'string' || !row.display_name.trim()) return null;
  const profile = row.profile_url == null || row.profile_url === ''
    ? { ok: true as const, url: null }
    : cleanProfileUrl(row.profile_url);
  return {
    subjectId: row.subject_id,
    displayName: row.display_name.trim().slice(0, 80),
    profileUrl: profile.ok ? profile.url : null,
    visible: row.visible === true,
  };
}

export function publicCard(card: MemberCard): PublicMemberCard {
  return {
    subjectId: card.subjectId,
    displayName: card.displayName,
    profileUrl: card.profileUrl,
  };
}

/** Hidden cards stay off the list. The viewer always sees their own card separately. */
export function visibleMembersFor(viewer: string, cards: MemberCard[]): PublicMemberCard[] {
  return cards
    .filter(card => card.visible && card.subjectId !== viewer)
    .map(publicCard)
    .sort((a, b) => a.displayName.localeCompare(b.displayName));
}

export function canReadMessage(viewer: string, message: Pick<DmMessage, 'senderId' | 'recipientId'>): boolean {
  return isSubjectId(viewer) && (message.senderId === viewer || message.recipientId === viewer);
}

export function threadForViewer(viewer: string, peer: string, messages: DmMessage[]): DmMessage[] {
  if (!isSubjectId(viewer) || !isSubjectId(peer) || viewer === peer) return [];
  return messages.filter(message =>
    canReadMessage(viewer, message)
    && (
      (message.senderId === viewer && message.recipientId === peer)
      || (message.senderId === peer && message.recipientId === viewer)
    ),
  );
}

export function blockedEitherWay(a: string, b: string, blocks: DmBlock[]): boolean {
  return blocks.some(block =>
    (block.blockerId === a && block.blockedId === b)
    || (block.blockerId === b && block.blockedId === a),
  );
}

export function decideSend(input: {
  sender: string;
  recipient: string;
  recipientCard: MemberCard | null;
  blocks: DmBlock[];
}): { ok: true } | { ok: false; status: 400 | 403 | 404; error: string } {
  if (!isSubjectId(input.sender) || !isSubjectId(input.recipient)) {
    return { ok: false, status: 400, error: 'Choose a member to message.' };
  }
  if (input.sender === input.recipient) {
    return { ok: false, status: 400, error: 'Choose another member.' };
  }
  if (!input.recipientCard || input.recipientCard.subjectId !== input.recipient || !input.recipientCard.visible) {
    return { ok: false, status: 404, error: 'That member is not in the list.' };
  }
  if (blockedEitherWay(input.sender, input.recipient, input.blocks)) {
    return { ok: false, status: 403, error: 'This conversation is closed.' };
  }
  return { ok: true };
}

export function decideReport(input: {
  reporter: string;
  message: DmMessage | null;
}): { ok: true; message: DmMessage } | { ok: false; status: 403 | 404; error: string } {
  if (!input.message || !canReadMessage(input.reporter, input.message)) {
    return { ok: false, status: 404, error: 'That message is not in your conversations.' };
  }
  return { ok: true, message: input.message };
}

export function reportSharesOnly(report: DmReport, conversation: DmMessage[]): boolean {
  const shared = conversation.filter(message => message.id === report.messageId);
  if (shared.length !== 1) return false;
  const message = shared[0];
  return report.body === message.body
    && report.senderId === message.senderId
    && report.recipientId === message.recipientId
    && conversation.every(item => item.id === report.messageId || item.body !== report.body || item.id === message.id);
}

export function comingSoonHome(): MemberHome {
  return {
    ready: false,
    note: MEMBER_COMING_SOON,
    retention: MEMBER_RETENTION_NOTE,
    me: null,
    members: [],
  };
}

export function failedHome(): MemberHome {
  return {
    ready: false,
    note: MEMBER_READ_FAILED,
    retention: MEMBER_RETENTION_NOTE,
    me: null,
    members: [],
  };
}
