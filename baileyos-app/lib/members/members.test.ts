import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { NextRequest } from 'next/server';
import { middleware } from '../../middleware.ts';
import { gateKind, gateOutcome, pageForGatedApi, roomLabel } from '../gate/policy.ts';
import { createMemberMemory } from './memory.ts';
import {
  MEMBER_COMING_SOON,
  MEMBER_DM_MIGRATION,
  MEMBER_RETENTION_MS,
  MEMBER_RETENTION_NOTE,
  canReadMessage,
  cleanCardSave,
  cleanProfileUrl,
  comingSoonHome,
  decideSend,
  isExpiredMessage,
  linkedInMemberName,
  threadForViewer,
  visibleMembersFor,
} from './rules.ts';

const A = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';
const C = '33333333-3333-4333-8333-333333333333';
const app = new URL('../../', import.meta.url);

function named(name: string) {
  return { name };
}

test('a member card stays hidden until that member chooses to be visible', () => {
  const circle = createMemberMemory(true);
  circle.ensureCard(A, named('Ada Lovelace'));
  circle.ensureCard(B, named('Alan Turing'));
  const hidden = circle.home(A, named('Ada Lovelace'));
  assert.equal(hidden.ready, true);
  assert.equal(hidden.me?.visible, false);
  assert.equal(hidden.me?.displayName, 'Ada Lovelace');
  assert.deepEqual(hidden.members, []);
  const saved = circle.saveCard(B, named('Alan Turing'), {
    visible: true,
    profileUrl: 'https://www.linkedin.com/in/alan-turing',
    confirmProfileUrl: true,
  });
  assert.equal(saved.ok, true);
  const listed = circle.home(A, named('Ada Lovelace'));
  assert.equal(listed.members.length, 1);
  assert.equal(listed.members[0]?.displayName, 'Alan Turing');
  assert.equal(listed.members[0]?.profileUrl, 'https://www.linkedin.com/in/alan-turing');
  assert.equal(listed.members.some(card => card.subjectId === A), false);
});

test('the LinkedIn name is used and a profile link must be confirmed', () => {
  assert.equal(linkedInMemberName({ name: 'Ada Lovelace', email: 'ada@example.test' }), 'Ada Lovelace');
  assert.equal(linkedInMemberName({ name: 'ada@example.test' }), 'Member');
  assert.equal(cleanProfileUrl('https://www.linkedin.com/in/ada').ok, true);
  assert.equal(cleanProfileUrl('http://www.linkedin.com/in/ada').ok, false);
  assert.equal(cleanProfileUrl('https://example.test/in/ada').ok, false);
  assert.equal(cleanCardSave({ visible: true, profileUrl: 'https://www.linkedin.com/in/ada' }).ok, false);
  assert.equal(cleanCardSave({
    visible: true,
    profileUrl: 'https://www.linkedin.com/in/ada',
    confirmProfileUrl: true,
  }).ok, true);
});

test('member A cannot read a conversation between B and C', () => {
  const circle = createMemberMemory(true);
  for (const [id, name] of [[A, 'Ada'], [B, 'Bea'], [C, 'Cy']] as const) {
    circle.saveCard(id, named(name), { visible: true });
  }
  const sent = circle.send(B, C, 'Private note for Cy.');
  assert.equal(sent.ok, true);
  const stolen = circle.thread(A, C);
  assert.equal(stolen.ok, true);
  if (stolen.ok) {
    assert.equal(stolen.messages.length, 0);
    assert.equal(stolen.messages.some(message => message.body === 'Private note for Cy.'), false);
  }
  const inbox = circle.inbox(A);
  assert.equal(inbox.conversations.length, 0);
  const pair = circle.thread(B, C);
  assert.equal(pair.ok, true);
  if (pair.ok) assert.equal(pair.messages[0]?.body, 'Private note for Cy.');
  const all = circle.peekAllMessages();
  assert.equal(all.some(message => canReadMessage(A, message)), false);
  assert.deepEqual(threadForViewer(A, C, all), []);
  assert.equal(threadForViewer(B, C, all).length, 1);
});

test('a block stops a new message from that sender', () => {
  const circle = createMemberMemory(true);
  circle.saveCard(A, named('Ada'), { visible: true });
  circle.saveCard(B, named('Bea'), { visible: true });
  assert.equal(circle.send(A, B, 'Hello Bea.').ok, true);
  assert.equal(circle.block(B, A).ok, true);
  const blocked = circle.send(A, B, 'Are you there?');
  assert.equal(blocked.ok, false);
  if (!blocked.ok) assert.equal(blocked.status, 403);
  const still = circle.thread(B, A);
  assert.equal(still.ok, true);
  if (still.ok) assert.equal(still.messages.length, 1);
  assert.equal(decideSend({
    sender: A,
    recipient: B,
    recipientCard: { subjectId: B, displayName: 'Bea', profileUrl: null, visible: true },
    blocks: [{ blockerId: B, blockedId: A }],
  }).ok, false);
});

test('a report shares only that one message with the Steward', () => {
  const circle = createMemberMemory(true);
  circle.saveCard(A, named('Ada'), { visible: true });
  circle.saveCard(B, named('Bea'), { visible: true });
  const first = circle.send(A, B, 'First private line.');
  const second = circle.send(B, A, 'Second private line.');
  assert.equal(first.ok && second.ok, true);
  if (!first.ok || !second.ok) return;
  const reported = circle.report(B, first.message.id);
  assert.equal(reported.ok, true);
  const outsider = circle.report(C, first.message.id);
  assert.equal(outsider.ok, false);
  const reports = circle.reportsForSteward();
  assert.equal(reports.length, 1);
  assert.equal(reports[0]?.body, 'First private line.');
  assert.equal(reports[0]?.messageId, first.message.id);
  assert.equal(reports.some(report => report.body === 'Second private line.'), false);
  const thread = circle.thread(A, B);
  assert.equal(thread.ok, true);
  if (thread.ok) assert.equal(thread.messages.length, 2);
});

test('messages older than 28 days are purged on read or write', () => {
  const now = Date.parse('2026-12-29T00:00:00.000Z');
  const circle = createMemberMemory(true);
  circle.saveCard(A, named('Ada'), { visible: true });
  circle.saveCard(B, named('Bea'), { visible: true });
  circle.seedMessage({
    id: 9,
    senderId: A,
    recipientId: B,
    body: 'Old note.',
    createdAt: new Date(now - MEMBER_RETENTION_MS - 1000).toISOString(),
  });
  circle.seedMessage({
    id: 10,
    senderId: B,
    recipientId: A,
    body: 'Fresh note.',
    createdAt: new Date(now - 1000).toISOString(),
  });
  assert.equal(isExpiredMessage(new Date(now - MEMBER_RETENTION_MS - 1000).toISOString(), now), true);
  const thread = circle.thread(A, B, now);
  assert.equal(thread.ok, true);
  if (thread.ok) {
    assert.equal(thread.messages.length, 1);
    assert.equal(thread.messages[0]?.body, 'Fresh note.');
  }
  const sent = circle.send(A, B, 'Another fresh note.', now);
  assert.equal(sent.ok, true);
  assert.equal(circle.peekAllMessages().some(message => message.body === 'Old note.'), false);
  assert.match(MEMBER_RETENTION_NOTE, /28 days/);
});

test('missing member tables fail closed to a coming soon state', () => {
  const circle = createMemberMemory(false);
  const home = circle.home(A, named('Ada'));
  assert.equal(home.ready, false);
  assert.equal(home.note, MEMBER_COMING_SOON);
  assert.deepEqual(home.members, []);
  assert.equal(home.me, null);
  assert.equal(circle.inbox(A).ready, false);
  assert.equal(circle.send(A, B, 'Hello').ok, false);
  assert.equal(comingSoonHome().note, MEMBER_COMING_SOON);
  const closed = createMemberMemory(true);
  closed.setReady(false);
  assert.equal(closed.home(A, named('Ada')).ready, false);
});

test('hidden members cannot be messaged, and a member cannot message themselves', () => {
  const circle = createMemberMemory(true);
  circle.saveCard(A, named('Ada'), { visible: true });
  circle.ensureCard(B, named('Bea'));
  const hidden = circle.send(A, B, 'Hello');
  assert.equal(hidden.ok, false);
  if (!hidden.ok) assert.equal(hidden.status, 404);
  const self = circle.send(A, A, 'Hello me');
  assert.equal(self.ok, false);
});

test('member rooms stay gated, noindex, and signed-out browsers go to /gate', async () => {
  for (const path of ['/members', '/messages', '/messages/' + B]) {
    assert.equal(gateKind(path), 'session', path);
    const signedOut = gateOutcome({ pathname: path, hasSession: false, oasisMatches: false });
    assert.equal(signedOut.action, 'redirect', path);
    if (signedOut.action === 'redirect') assert.match(signedOut.location, /^\/gate\?next=/);
  }
  assert.equal(gateOutcome({ pathname: '/api/members', hasSession: false, oasisMatches: false }).action, 'unauthorized');
  assert.equal(gateOutcome({ pathname: '/api/messages', hasSession: false, oasisMatches: false }).action, 'unauthorized');
  assert.equal(pageForGatedApi('/api/members'), '/members');
  assert.equal(pageForGatedApi('/api/messages'), '/messages');
  assert.equal(pageForGatedApi('/api/messages/' + B), '/messages');
  assert.equal(roomLabel('/members'), 'Members');
  assert.equal(roomLabel('/messages'), 'Messages');

  const browser = await middleware(new NextRequest('https://baileyos-app.vercel.app/members', {
    headers: { 'user-agent': 'Mozilla/5.0', accept: 'text/html' },
  }));
  assert.equal(browser.status, 307);
  assert.match(browser.headers.get('location') || '', /\/gate\?next=%2Fmembers$/);

  const json = await middleware(new NextRequest('https://baileyos-app.vercel.app/api/members', {
    headers: { 'user-agent': 'Mozilla/5.0', accept: 'application/json' },
  }));
  assert.equal(json.status, 401);
  assert.deepEqual(await json.json(), { error: 'Sign-in required.' });
});

test('member sources reuse LinkedIn suite identity and stay free of banned copy', () => {
  const files = [
    'lib/members/rules.ts',
    'lib/members/memory.ts',
    'lib/members/store.ts',
    'lib/members/session.ts',
    'app/api/members/route.ts',
    'app/api/messages/route.ts',
    'app/api/messages/[peer]/route.ts',
    'app/api/steward/dm-reports/route.ts',
    'app/members/page.tsx',
    'app/messages/page.tsx',
    'app/messages/[peer]/page.tsx',
    'components/members/MemberDirectory.tsx',
    'components/members/MessageInbox.tsx',
    'components/members/MessageThread.tsx',
    'components/steward/DmReports.tsx',
    `supabase/migrations/${MEMBER_DM_MIGRATION}`,
  ].map(file => readFileSync(new URL(file, app), 'utf8')).join('\n');
  const session = readFileSync(new URL('lib/members/session.ts', app), 'utf8');
  const store = readFileSync(new URL('lib/members/store.ts', app), 'utf8');
  const sql = readFileSync(new URL(`supabase/migrations/${MEMBER_DM_MIGRATION}`, app), 'utf8');
  const inbox = readFileSync(new URL('components/members/MessageInbox.tsx', app), 'utf8');
  const thread = readFileSync(new URL('components/members/MessageThread.tsx', app), 'utf8');
  assert.match(session, /acceptSuiteSession/);
  assert.match(session, /suiteMemberIdentity|acceptSuiteSession/);
  assert.match(store, /suite_member_cards/);
  assert.match(store, /suite_dm_messages/);
  assert.match(store, /\.eq\('sender_id', subject\)/);
  assert.match(store, /\.eq\('recipient_id', subject\)/);
  assert.match(store, /purgeOld/);
  assert.match(sql, /NOT APPLIED/);
  assert.match(sql, /force row level security/);
  assert.match(sql, /sender_id = auth.uid\(\) or recipient_id = auth.uid\(\)/);
  assert.equal(sql.includes('age_verifications'), false);
  assert.equal(sql.includes('age_assertions'), false);
  assert.equal(sql.includes('steward_grants'), false);
  assert.match(inbox, /28 days/);
  assert.match(thread, /28 days/);
  assert.match(thread, /Report this message/);
  assert.match(thread, /Block this member/);
  assert.equal(files.includes('gemini'), false);
  assert.equal(files.includes('openai'), false);
  assert.equal(/\bproof\b/i.test(files), false);
  assert.equal(/tamper-proof/i.test(files), false);
  assert.equal(/\bSAFE\b/.test(files), false);
  assert.equal(/[\u2014\u2013]/.test(files), false);
  assert.equal(visibleMembersFor(A, [
    { subjectId: A, displayName: 'Ada', profileUrl: null, visible: true },
    { subjectId: B, displayName: 'Bea', profileUrl: null, visible: false },
  ]).length, 0);
});
