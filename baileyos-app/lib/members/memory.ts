import {
  MEMBER_COMING_SOON,
  MEMBER_EMPTY_INBOX,
  MEMBER_EMPTY_LIST,
  MEMBER_RETENTION_NOTE,
  canReadMessage,
  cardFromRow,
  cleanCardSave,
  cleanMessageBody,
  comingSoonHome,
  decideReport,
  decideSend,
  isSubjectId,
  keepFreshMessages,
  keepFreshReports,
  linkedInMemberName,
  publicCard,
  threadForViewer,
  visibleMembersFor,
  type DmBlock,
  type DmMessage,
  type DmReport,
  type MemberCard,
  type MemberHome,
} from './rules';

type MemoryState = {
  ready: boolean;
  cards: MemberCard[];
  messages: DmMessage[];
  blocks: DmBlock[];
  reports: DmReport[];
  nextMessageId: number;
  nextReportId: number;
};

export type InboxItem = {
  peerId: string;
  displayName: string;
  lastBody: string;
  lastAt: string;
};

function emptyState(ready: boolean): MemoryState {
  return {
    ready,
    cards: [],
    messages: [],
    blocks: [],
    reports: [],
    nextMessageId: 1,
    nextReportId: 1,
  };
}

/** In-memory stand-in used by tests. Production uses the Supabase store. */
export function createMemberMemory(ready = true) {
  const state = emptyState(ready);

  function purge(now: number) {
    state.messages = keepFreshMessages(state.messages, now);
    state.reports = keepFreshReports(state.reports, now);
  }

  function cardOf(subject: string): MemberCard | null {
    return state.cards.find(card => card.subjectId === subject) ?? null;
  }

  function nameOf(subject: string): string {
    return cardOf(subject)?.displayName || 'Member';
  }

  return {
    setReady(ready: boolean) {
      state.ready = ready;
    },
    ensureCard(subject: string, identityData: unknown): MemberCard | null {
      if (!state.ready || !isSubjectId(subject)) return null;
      const existing = cardOf(subject);
      const displayName = linkedInMemberName(identityData);
      if (existing) {
        existing.displayName = displayName;
        return existing;
      }
      const card: MemberCard = { subjectId: subject, displayName, profileUrl: null, visible: false };
      state.cards.push(card);
      return card;
    },
    saveCard(subject: string, identityData: unknown, input: unknown): { ok: true; me: MemberCard } | { ok: false; status: number; error: string } {
      if (!state.ready) return { ok: false, status: 409, error: MEMBER_COMING_SOON };
      const cleaned = cleanCardSave(input);
      if (!cleaned.ok) return { ok: false, status: 400, error: cleaned.error };
      const card = this.ensureCard(subject, identityData);
      if (!card) return { ok: false, status: 409, error: MEMBER_COMING_SOON };
      card.visible = cleaned.visible;
      card.profileUrl = cleaned.profileUrl;
      return { ok: true, me: { ...card } };
    },
    home(subject: string, identityData: unknown, now = Date.now()): MemberHome {
      if (!state.ready) return comingSoonHome();
      purge(now);
      const me = this.ensureCard(subject, identityData);
      const members = visibleMembersFor(subject, state.cards);
      return {
        ready: true,
        note: members.length === 0 ? MEMBER_EMPTY_LIST : 'Only members who chose to be visible are listed. Hidden cards stay private.',
        retention: MEMBER_RETENTION_NOTE,
        me,
        members,
      };
    },
    send(sender: string, recipient: string, body: unknown, now = Date.now()): { ok: true; message: DmMessage } | { ok: false; status: number; error: string } {
      if (!state.ready) return { ok: false, status: 409, error: MEMBER_COMING_SOON };
      purge(now);
      const cleaned = cleanMessageBody(body);
      if (!cleaned.ok) return { ok: false, status: 400, error: cleaned.error };
      const decision = decideSend({
        sender,
        recipient,
        recipientCard: cardOf(recipient),
        blocks: state.blocks,
      });
      if (!decision.ok) return decision;
      const message: DmMessage = {
        id: state.nextMessageId++,
        senderId: sender,
        recipientId: recipient,
        body: cleaned.body,
        createdAt: new Date(now).toISOString(),
      };
      state.messages.push(message);
      return { ok: true, message };
    },
    thread(viewer: string, peer: string, now = Date.now()): { ok: true; messages: DmMessage[]; peerName: string } | { ok: false; status: number; error: string } {
      if (!state.ready) return { ok: false, status: 409, error: MEMBER_COMING_SOON };
      if (!isSubjectId(peer) || viewer === peer) return { ok: false, status: 400, error: 'Choose a member to message.' };
      purge(now);
      const messages = threadForViewer(viewer, peer, state.messages);
      const peerCard = cardOf(peer);
      if (messages.length === 0 && (!peerCard || !peerCard.visible)) {
        return { ok: false, status: 404, error: 'That member is not in the list.' };
      }
      return { ok: true, messages, peerName: nameOf(peer) };
    },
    inbox(viewer: string, now = Date.now()): { ready: boolean; note: string; retention: string; conversations: InboxItem[] } {
      if (!state.ready) {
        return { ready: false, note: MEMBER_COMING_SOON, retention: MEMBER_RETENTION_NOTE, conversations: [] };
      }
      purge(now);
      const mine = state.messages.filter(message => canReadMessage(viewer, message));
      const latest = new Map<string, DmMessage>();
      for (const message of mine) {
        const peer = message.senderId === viewer ? message.recipientId : message.senderId;
        const current = latest.get(peer);
        if (!current || current.createdAt < message.createdAt) latest.set(peer, message);
      }
      const conversations = [...latest.entries()]
        .map(([peerId, message]) => ({
          peerId,
          displayName: nameOf(peerId),
          lastBody: message.body,
          lastAt: message.createdAt,
        }))
        .sort((a, b) => b.lastAt.localeCompare(a.lastAt));
      return {
        ready: true,
        note: conversations.length === 0 ? MEMBER_EMPTY_INBOX : 'Only you and the other person can read a conversation.',
        retention: MEMBER_RETENTION_NOTE,
        conversations,
      };
    },
    block(blocker: string, blocked: string): { ok: true } | { ok: false; status: number; error: string } {
      if (!state.ready) return { ok: false, status: 409, error: MEMBER_COMING_SOON };
      if (!isSubjectId(blocked) || blocker === blocked) return { ok: false, status: 400, error: 'Choose a member to block.' };
      if (!state.blocks.some(block => block.blockerId === blocker && block.blockedId === blocked)) {
        state.blocks.push({ blockerId: blocker, blockedId: blocked });
      }
      return { ok: true };
    },
    report(reporter: string, messageId: number, now = Date.now()): { ok: true; report: DmReport } | { ok: false; status: number; error: string } {
      if (!state.ready) return { ok: false, status: 409, error: MEMBER_COMING_SOON };
      purge(now);
      const message = state.messages.find(item => item.id === messageId) ?? null;
      const decision = decideReport({ reporter, message });
      if (!decision.ok) return decision;
      const report: DmReport = {
        id: state.nextReportId++,
        reporterId: reporter,
        messageId: decision.message.id,
        senderId: decision.message.senderId,
        recipientId: decision.message.recipientId,
        body: decision.message.body,
        createdAt: new Date(now).toISOString(),
      };
      state.reports.push(report);
      return { ok: true, report };
    },
    reportsForSteward(now = Date.now()): DmReport[] {
      if (!state.ready) return [];
      purge(now);
      return state.reports.map(report => ({ ...report }));
    },
    /** Direct peek used only to show that a third member cannot see another pair. */
    peekAllMessages(): DmMessage[] {
      return state.messages.map(message => ({ ...message }));
    },
    seedMessage(message: DmMessage) {
      state.messages.push(message);
      state.nextMessageId = Math.max(state.nextMessageId, message.id + 1);
    },
    seedCard(row: { subject_id: string; display_name: string; profile_url?: string | null; visible: boolean }) {
      const card = cardFromRow(row);
      if (card) state.cards.push(card);
    },
  };
}

export function publicMemberHome(home: MemberHome) {
  return {
    ready: home.ready,
    note: home.note,
    retention: home.retention,
    me: home.me ? { ...publicCard(home.me), visible: home.me.visible } : null,
    members: home.members,
  };
}
