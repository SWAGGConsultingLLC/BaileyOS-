import { admin } from '../supabaseAdmin';
import {
  MEMBER_COMING_SOON,
  MEMBER_EMPTY_INBOX,
  MEMBER_EMPTY_LIST,
  MEMBER_READ_FAILED,
  MEMBER_RETENTION_NOTE,
  canReadMessage,
  cardFromRow,
  cleanCardSave,
  cleanMessageBody,
  comingSoonHome,
  decideReport,
  decideSend,
  failedHome,
  isSubjectId,
  retentionCutoff,
  schemaMissing,
  threadForViewer,
  visibleMembersFor,
  type DmBlock,
  type DmMessage,
  type DmReport,
  type MemberCard,
  type MemberHome,
} from './rules';
import type { InboxItem } from './memory';

const CARD_COLUMNS = 'subject_id, display_name, profile_url, visible';
const MESSAGE_COLUMNS = 'id, sender_id, recipient_id, body, created_at';
const REPORT_COLUMNS = 'id, reporter_id, message_id, sender_id, recipient_id, body, created_at';

function db() {
  try {
    return admin();
  } catch {
    return null;
  }
}

function messageFromRow(row: {
  id?: unknown;
  sender_id?: unknown;
  recipient_id?: unknown;
  body?: unknown;
  created_at?: unknown;
}): DmMessage | null {
  if (typeof row.id !== 'number' || row.id < 1) return null;
  if (!isSubjectId(row.sender_id) || !isSubjectId(row.recipient_id)) return null;
  if (typeof row.body !== 'string' || !row.body.trim()) return null;
  if (typeof row.created_at !== 'string' || !row.created_at.trim()) return null;
  return {
    id: row.id,
    senderId: row.sender_id,
    recipientId: row.recipient_id,
    body: row.body,
    createdAt: row.created_at,
  };
}

function reportFromRow(row: {
  id?: unknown;
  reporter_id?: unknown;
  message_id?: unknown;
  sender_id?: unknown;
  recipient_id?: unknown;
  body?: unknown;
  created_at?: unknown;
}): DmReport | null {
  if (typeof row.id !== 'number' || row.id < 1) return null;
  if (typeof row.message_id !== 'number' || row.message_id < 1) return null;
  if (!isSubjectId(row.reporter_id) || !isSubjectId(row.sender_id) || !isSubjectId(row.recipient_id)) return null;
  if (typeof row.body !== 'string' || !row.body.trim()) return null;
  if (typeof row.created_at !== 'string' || !row.created_at.trim()) return null;
  return {
    id: row.id,
    reporterId: row.reporter_id,
    messageId: row.message_id,
    senderId: row.sender_id,
    recipientId: row.recipient_id,
    body: row.body,
    createdAt: row.created_at,
  };
}

async function tablesReady(): Promise<'ready' | 'missing' | 'failed'> {
  const client = db();
  if (!client) return 'missing';
  const cards = await client.from('suite_member_cards').select('subject_id').limit(1);
  if (cards.error) return schemaMissing(cards.error) ? 'missing' : 'failed';
  const messages = await client.from('suite_dm_messages').select('id').limit(1);
  if (messages.error) return schemaMissing(messages.error) ? 'missing' : 'failed';
  const blocks = await client.from('suite_dm_blocks').select('blocker_id').limit(1);
  if (blocks.error) return schemaMissing(blocks.error) ? 'missing' : 'failed';
  const reports = await client.from('suite_dm_reports').select('id').limit(1);
  if (reports.error) return schemaMissing(reports.error) ? 'missing' : 'failed';
  return 'ready';
}

async function purgeOld(now = Date.now()): Promise<void> {
  const client = db();
  if (!client) return;
  const cutoff = new Date(retentionCutoff(now)).toISOString();
  await client.from('suite_dm_messages').delete().lt('created_at', cutoff);
  await client.from('suite_dm_reports').delete().lt('created_at', cutoff);
}

async function readCard(subject: string): Promise<MemberCard | null> {
  const client = db();
  if (!client) return null;
  const row = await client.from('suite_member_cards').select(CARD_COLUMNS).eq('subject_id', subject).maybeSingle();
  if (row.error || !row.data) return null;
  return cardFromRow(row.data);
}

async function ensureCard(subject: string, displayName: string): Promise<MemberCard | null> {
  const existing = await readCard(subject);
  const client = db();
  if (!client) return existing;
  if (existing) {
    if (existing.displayName !== displayName) {
      await client.from('suite_member_cards').update({
        display_name: displayName,
        updated_at: new Date().toISOString(),
      }).eq('subject_id', subject);
      return { ...existing, displayName };
    }
    return existing;
  }
  const written = await client.from('suite_member_cards').insert({
    subject_id: subject,
    display_name: displayName,
    profile_url: null,
    visible: false,
  }).select(CARD_COLUMNS).maybeSingle();
  if (written.error || !written.data) return { subjectId: subject, displayName, profileUrl: null, visible: false };
  return cardFromRow(written.data);
}

async function readBlocks(): Promise<DmBlock[]> {
  const client = db();
  if (!client) return [];
  const listed = await client.from('suite_dm_blocks').select('blocker_id, blocked_id');
  if (listed.error) return [];
  return (listed.data ?? []).flatMap(row => {
    if (!isSubjectId(row.blocker_id) || !isSubjectId(row.blocked_id)) return [];
    return [{ blockerId: row.blocker_id, blockedId: row.blocked_id }];
  });
}

export async function readMemberHome(subject: string, displayName: string): Promise<MemberHome> {
  const ready = await tablesReady();
  if (ready === 'missing') return comingSoonHome();
  if (ready === 'failed') return failedHome();
  await purgeOld();
  const me = await ensureCard(subject, displayName);
  const client = db();
  if (!client) return comingSoonHome();
  const listed = await client.from('suite_member_cards').select(CARD_COLUMNS).eq('visible', true);
  if (listed.error) {
    if (schemaMissing(listed.error)) return comingSoonHome();
    return failedHome();
  }
  const cards = (listed.data ?? []).map(cardFromRow).filter((card): card is MemberCard => card !== null);
  const members = visibleMembersFor(subject, cards);
  return {
    ready: true,
    note: members.length === 0 ? MEMBER_EMPTY_LIST : 'Only members who chose to be visible are listed. Hidden cards stay private.',
    retention: MEMBER_RETENTION_NOTE,
    me,
    members,
  };
}

export async function saveMemberCard(subject: string, displayName: string, input: unknown): Promise<
  { ok: true; home: MemberHome } | { ok: false; status: number; error: string }
> {
  const ready = await tablesReady();
  if (ready === 'missing') return { ok: false, status: 409, error: MEMBER_COMING_SOON };
  if (ready === 'failed') return { ok: false, status: 500, error: 'The member card could not be saved.' };
  const cleaned = cleanCardSave(input);
  if (!cleaned.ok) return { ok: false, status: 400, error: cleaned.error };
  await purgeOld();
  await ensureCard(subject, displayName);
  const client = db();
  if (!client) return { ok: false, status: 409, error: MEMBER_COMING_SOON };
  const written = await client.from('suite_member_cards').update({
    display_name: displayName,
    profile_url: cleaned.profileUrl,
    visible: cleaned.visible,
    updated_at: new Date().toISOString(),
  }).eq('subject_id', subject);
  if (written.error) {
    if (schemaMissing(written.error)) return { ok: false, status: 409, error: MEMBER_COMING_SOON };
    return { ok: false, status: 500, error: 'The member card could not be saved.' };
  }
  return { ok: true, home: await readMemberHome(subject, displayName) };
}

export async function readInbox(subject: string): Promise<{
  ready: boolean;
  note: string;
  retention: string;
  conversations: InboxItem[];
}> {
  const ready = await tablesReady();
  if (ready === 'missing') {
    return { ready: false, note: MEMBER_COMING_SOON, retention: MEMBER_RETENTION_NOTE, conversations: [] };
  }
  if (ready === 'failed') {
    return { ready: false, note: MEMBER_READ_FAILED, retention: MEMBER_RETENTION_NOTE, conversations: [] };
  }
  await purgeOld();
  const client = db();
  if (!client) {
    return { ready: false, note: MEMBER_COMING_SOON, retention: MEMBER_RETENTION_NOTE, conversations: [] };
  }
  const sent = await client.from('suite_dm_messages').select(MESSAGE_COLUMNS).eq('sender_id', subject);
  const received = await client.from('suite_dm_messages').select(MESSAGE_COLUMNS).eq('recipient_id', subject);
  if (sent.error || received.error) {
    const error = sent.error || received.error;
    if (schemaMissing(error)) {
      return { ready: false, note: MEMBER_COMING_SOON, retention: MEMBER_RETENTION_NOTE, conversations: [] };
    }
    return { ready: false, note: MEMBER_READ_FAILED, retention: MEMBER_RETENTION_NOTE, conversations: [] };
  }
  const mine = [...(sent.data ?? []), ...(received.data ?? [])]
    .map(messageFromRow)
    .filter((message): message is DmMessage => message !== null && canReadMessage(subject, message));
  const latest = new Map<string, DmMessage>();
  for (const message of mine) {
    const peer = message.senderId === subject ? message.recipientId : message.senderId;
    const current = latest.get(peer);
    if (!current || current.createdAt < message.createdAt) latest.set(peer, message);
  }
  const conversations: InboxItem[] = [];
  for (const [peerId, message] of latest) {
    const card = await readCard(peerId);
    conversations.push({
      peerId,
      displayName: card?.displayName || 'Member',
      lastBody: message.body,
      lastAt: message.createdAt,
    });
  }
  conversations.sort((a, b) => b.lastAt.localeCompare(a.lastAt));
  return {
    ready: true,
    note: conversations.length === 0 ? MEMBER_EMPTY_INBOX : 'Only you and the other person can read a conversation.',
    retention: MEMBER_RETENTION_NOTE,
    conversations,
  };
}

export async function readThread(subject: string, peer: string): Promise<
  { ok: true; messages: DmMessage[]; peerName: string; retention: string } | { ok: false; status: number; error: string }
> {
  const ready = await tablesReady();
  if (ready === 'missing') return { ok: false, status: 409, error: MEMBER_COMING_SOON };
  if (ready === 'failed') return { ok: false, status: 500, error: MEMBER_READ_FAILED };
  if (!isSubjectId(peer) || subject === peer) return { ok: false, status: 400, error: 'Choose a member to message.' };
  await purgeOld();
  const client = db();
  if (!client) return { ok: false, status: 409, error: MEMBER_COMING_SOON };
  const outbound = await client.from('suite_dm_messages').select(MESSAGE_COLUMNS).eq('sender_id', subject).eq('recipient_id', peer);
  const inbound = await client.from('suite_dm_messages').select(MESSAGE_COLUMNS).eq('sender_id', peer).eq('recipient_id', subject);
  if (outbound.error || inbound.error) {
    const error = outbound.error || inbound.error;
    if (schemaMissing(error)) return { ok: false, status: 409, error: MEMBER_COMING_SOON };
    return { ok: false, status: 500, error: MEMBER_READ_FAILED };
  }
  const messages = threadForViewer(subject, peer, [...(outbound.data ?? []), ...(inbound.data ?? [])]
    .map(messageFromRow)
    .filter((message): message is DmMessage => message !== null));
  const peerCard = await readCard(peer);
  if (messages.length === 0 && (!peerCard || !peerCard.visible)) {
    return { ok: false, status: 404, error: 'That member is not in the list.' };
  }
  return {
    ok: true,
    messages: messages.sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    peerName: peerCard?.displayName || 'Member',
    retention: MEMBER_RETENTION_NOTE,
  };
}

export async function sendMemberMessage(sender: string, recipient: string, body: unknown): Promise<
  { ok: true; message: DmMessage } | { ok: false; status: number; error: string }
> {
  const ready = await tablesReady();
  if (ready === 'missing') return { ok: false, status: 409, error: MEMBER_COMING_SOON };
  if (ready === 'failed') return { ok: false, status: 500, error: 'The message could not be sent.' };
  const cleaned = cleanMessageBody(body);
  if (!cleaned.ok) return { ok: false, status: 400, error: cleaned.error };
  await purgeOld();
  const decision = decideSend({
    sender,
    recipient,
    recipientCard: await readCard(recipient),
    blocks: await readBlocks(),
  });
  if (!decision.ok) return decision;
  const client = db();
  if (!client) return { ok: false, status: 409, error: MEMBER_COMING_SOON };
  const written = await client.from('suite_dm_messages').insert({
    sender_id: sender,
    recipient_id: recipient,
    body: cleaned.body,
  }).select(MESSAGE_COLUMNS).maybeSingle();
  if (written.error) {
    if (schemaMissing(written.error)) return { ok: false, status: 409, error: MEMBER_COMING_SOON };
    return { ok: false, status: 500, error: 'The message could not be sent.' };
  }
  const message = written.data ? messageFromRow(written.data) : null;
  if (!message || !canReadMessage(sender, message)) {
    return { ok: false, status: 500, error: 'The message could not be sent.' };
  }
  return { ok: true, message };
}

export async function blockMember(blocker: string, blocked: string): Promise<
  { ok: true } | { ok: false; status: number; error: string }
> {
  const ready = await tablesReady();
  if (ready === 'missing') return { ok: false, status: 409, error: MEMBER_COMING_SOON };
  if (ready === 'failed') return { ok: false, status: 500, error: 'The block could not be saved.' };
  if (!isSubjectId(blocked) || blocker === blocked) return { ok: false, status: 400, error: 'Choose a member to block.' };
  await purgeOld();
  const client = db();
  if (!client) return { ok: false, status: 409, error: MEMBER_COMING_SOON };
  const written = await client.from('suite_dm_blocks').upsert(
    { blocker_id: blocker, blocked_id: blocked },
    { onConflict: 'blocker_id,blocked_id' },
  );
  if (written.error) {
    if (schemaMissing(written.error)) return { ok: false, status: 409, error: MEMBER_COMING_SOON };
    return { ok: false, status: 500, error: 'The block could not be saved.' };
  }
  return { ok: true };
}

export async function reportMemberMessage(reporter: string, messageId: number): Promise<
  { ok: true } | { ok: false; status: number; error: string }
> {
  const ready = await tablesReady();
  if (ready === 'missing') return { ok: false, status: 409, error: MEMBER_COMING_SOON };
  if (ready === 'failed') return { ok: false, status: 500, error: 'The report could not be saved.' };
  if (!Number.isInteger(messageId) || messageId < 1) return { ok: false, status: 400, error: 'Choose a message to report.' };
  await purgeOld();
  const client = db();
  if (!client) return { ok: false, status: 409, error: MEMBER_COMING_SOON };
  const row = await client.from('suite_dm_messages').select(MESSAGE_COLUMNS).eq('id', messageId).maybeSingle();
  if (row.error) {
    if (schemaMissing(row.error)) return { ok: false, status: 409, error: MEMBER_COMING_SOON };
    return { ok: false, status: 500, error: 'The report could not be saved.' };
  }
  const message = row.data ? messageFromRow(row.data) : null;
  const decision = decideReport({ reporter, message });
  if (!decision.ok) return decision;
  const written = await client.from('suite_dm_reports').insert({
    reporter_id: reporter,
    message_id: decision.message.id,
    sender_id: decision.message.senderId,
    recipient_id: decision.message.recipientId,
    body: decision.message.body,
  });
  if (written.error) {
    if (schemaMissing(written.error)) return { ok: false, status: 409, error: MEMBER_COMING_SOON };
    return { ok: false, status: 500, error: 'The report could not be saved.' };
  }
  return { ok: true };
}

export async function readStewardReports(): Promise<{ ready: boolean; note: string; reports: Array<DmReport & { reporterName: string; senderName: string }> }> {
  const ready = await tablesReady();
  if (ready === 'missing') return { ready: false, note: MEMBER_COMING_SOON, reports: [] };
  if (ready === 'failed') return { ready: false, note: MEMBER_READ_FAILED, reports: [] };
  await purgeOld();
  const client = db();
  if (!client) return { ready: false, note: MEMBER_COMING_SOON, reports: [] };
  const listed = await client.from('suite_dm_reports').select(REPORT_COLUMNS).order('created_at', { ascending: false });
  if (listed.error) {
    if (schemaMissing(listed.error)) return { ready: false, note: MEMBER_COMING_SOON, reports: [] };
    return { ready: false, note: MEMBER_READ_FAILED, reports: [] };
  }
  const reports = [];
  for (const row of listed.data ?? []) {
    const report = reportFromRow(row);
    if (!report) continue;
    const reporter = await readCard(report.reporterId);
    const sender = await readCard(report.senderId);
    reports.push({
      ...report,
      reporterName: reporter?.displayName || 'Member',
      senderName: sender?.displayName || 'Member',
    });
  }
  return {
    ready: true,
    note: reports.length === 0 ? 'No reported messages are waiting.' : 'Each report shares only the one reported message.',
    reports,
  };
}
