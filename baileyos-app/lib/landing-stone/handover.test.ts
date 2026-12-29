import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { HandoverBrief } from '../../components/landing-stone/HandoverBrief.tsx';
import { HandoverEditor } from '../../components/landing-stone/HandoverEditor.tsx';
import { gateOutcome } from '../gate/policy.ts';
import {
  HANDOVER_AWAITING,
  HANDOVER_MIGRATION,
  HANDOVER_PENDING_EMPTY,
  HANDOVER_PENDING_MISSING,
  assembleHandoverCopy,
  cleanHandoverDraft,
  copiedNotice,
  decideHandoverSave,
  formatHandoverMountain,
  hasBannedCopy,
  liveHandover,
  pendingHandover,
  schemaMissing,
} from './handover.ts';

const ROOT = new URL('../../', import.meta.url);

const LIVE_ROW = {
  version: 2,
  title: 'Landing Stone continuity heading',
  locked_state: 'Consensus stays PENDING until Steward Review.',
  open_decisions: 'Whether the next heading stays on continuity.',
  next_action: 'Steward reads the shared brief.',
  created_at: '2026-12-19T07:37:00.000Z',
};

function sources(): string {
  return [
    'lib/landing-stone/handover.ts',
    'lib/landing-stone/handoverStore.ts',
    'lib/landing-stone/handover.test.ts',
    'components/landing-stone/HandoverBrief.tsx',
    'components/landing-stone/HandoverEditor.tsx',
    'components/landing-stone/WorkspaceView.tsx',
    'app/api/landing-stone/workspace/route.ts',
    'app/landing-stone/workspace/page.tsx',
    `supabase/migrations/${HANDOVER_MIGRATION}`,
    'supabase/migrations/20261229183143_landing_stone_server_only_reads.sql',
  ].map((file) => readFileSync(new URL(file, ROOT), 'utf8')).join('\n');
}

test('a missing table or empty store stays PENDING and never invents a brief', () => {
  const missing = pendingHandover(false, HANDOVER_PENDING_MISSING);
  assert.equal(missing.status, 'PENDING');
  assert.equal(missing.stored, false);
  assert.equal(missing.title, null);
  assert.equal(missing.updatedAt, null);
  const empty = pendingHandover(true, HANDOVER_PENDING_EMPTY);
  assert.equal(empty.status, 'PENDING');
  assert.equal(empty.connected, true);
  assert.equal(liveHandover({ ...LIVE_ROW, title: '' }), null);
  assert.equal(schemaMissing({ code: 'PGRST205', message: "Could not find the table 'public.landing_stone_handovers' in the schema cache" }), true);
  assert.equal(schemaMissing({ code: '42P01', message: 'relation "landing_stone_handovers" does not exist' }), true);
  assert.equal(schemaMissing({ message: 'permission denied' }), false);
});

test('a stored row is LIVE and the timestamp is shown in Mountain Time and ISO', () => {
  const live = liveHandover(LIVE_ROW);
  assert.ok(live);
  assert.equal(live?.status, 'LIVE');
  assert.equal(live?.stored, true);
  assert.equal(live?.version, 2);
  assert.equal(live?.updatedAt, LIVE_ROW.created_at);
  assert.equal(formatHandoverMountain(LIVE_ROW.created_at), live?.updatedMountain);
  assert.match(live?.updatedMountain || '', /Dec 19, 2026/);
  assert.match(live?.updatedMountain || '', /MT|MST|MDT/);
});

test('copy text stays plain, honest, and free of banned marks', () => {
  const pending = pendingHandover(false, HANDOVER_PENDING_MISSING);
  const live = liveHandover(LIVE_ROW);
  assert.ok(live);
  for (const seat of ['full', 'gemini', 'kimi', 'grok'] as const) {
    const pendingCopy = assembleHandoverCopy(pending, seat);
    const liveCopy = assembleHandoverCopy(live!, seat);
    assert.match(pendingCopy, /Status: PENDING/);
    assert.match(pendingCopy, /No handover is stored yet|PENDING/);
    assert.match(pendingCopy, /Grand Junction, CO/);
    assert.match(liveCopy, /Status: LIVE/);
    assert.match(liveCopy, /Landing Stone continuity heading/);
    assert.match(liveCopy, /2026-12-19T07:37:00.000Z/);
    assert.equal(pendingCopy.includes('\u2014'), false);
    assert.equal(liveCopy.includes('\u2014'), false);
    assert.equal(hasBannedCopy(pendingCopy), false);
    assert.equal(hasBannedCopy(liveCopy), false);
    assert.equal(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(liveCopy), false);
    assert.equal(/bearer\s+|api[_-]?key|password|secret key/i.test(liveCopy), false);
  }
  assert.match(assembleHandoverCopy(live!, 'gemini'), /Copy for Gemini/);
  assert.match(assembleHandoverCopy(live!, 'kimi'), /Copy for Kimi/);
  assert.match(assembleHandoverCopy(live!, 'grok'), /Copy for Grok/);
  assert.equal(copiedNotice('full'), 'Copied full handover.');
  assert.equal(copiedNotice('gemini'), 'Copied for Gemini.');
});

test('LinkedIn sign-in alone cannot save a handover, and dirty drafts are refused', () => {
  assert.deepEqual(decideHandoverSave({ signedIn: false, steward: false }), { ok: false, status: 401, error: 'Sign-in required.' });
  assert.deepEqual(decideHandoverSave({ signedIn: true, steward: false }), { ok: false, status: 403, error: 'Steward only' });
  assert.deepEqual(decideHandoverSave({ signedIn: true, steward: true }), { ok: true });
  assert.equal(cleanHandoverDraft({}).ok, false);
  assert.equal(cleanHandoverDraft({
    title: 'Hold',
    lockedState: 'Locked',
    openDecisions: 'None',
    nextAction: 'Wait',
  }).ok, true);
  assert.equal(cleanHandoverDraft({
    title: 'Hold \u2014 wait',
    lockedState: 'Locked',
    openDecisions: 'None',
    nextAction: 'Wait',
  }).ok, false);
  assert.equal(cleanHandoverDraft({
    title: 'Need proof',
    lockedState: 'Locked',
    openDecisions: 'None',
    nextAction: 'Wait',
  }).ok, false);
  assert.equal(cleanHandoverDraft({
    title: 'Hold',
    lockedState: 'Locked',
    openDecisions: 'Write to hidden@example.com',
    nextAction: 'Wait',
  }).ok, false);
});

test('the panel shows copy buttons, hides the editor from non-stewards, and keeps PENDING honest', () => {
  const pending = pendingHandover(false, HANDOVER_PENDING_MISSING);
  const guest = renderToStaticMarkup(createElement(HandoverBrief, {
    handover: pending,
  }));
  const guestEditor = renderToStaticMarkup(createElement(HandoverEditor, {
    handover: pending,
    steward: false,
    saving: false,
    note: '',
    onSave: () => undefined,
  }));
  assert.match(guest, /Shared Handover Brief/);
  assert.match(guest, /PENDING/);
  assert.match(guest, /Copy Full Handover/);
  assert.match(guest, /Copy for Gemini/);
  assert.match(guest, /Copy for Kimi/);
  assert.match(guest, /Copy for Grok/);
  assert.match(guest, /Copy for one AI seat/);
  assert.match(guest, /min-h-12/);
  assert.match(guestEditor, /LinkedIn sign-in alone does not open the handover editor/);
  assert.equal(guest.includes('Save Handover'), false);
  assert.equal(guestEditor.includes('Save Handover'), false);
  assert.equal(guest.includes('Handover editor'), false);
  assert.equal(/\bproof\b|tamper-proof|\bSAFE\b|\u2014/.test(guest), false);
  assert.equal(/\bproof\b|tamper-proof|\bSAFE\b|\u2014/.test(guestEditor), false);

  const live = liveHandover(LIVE_ROW);
  const steward = renderToStaticMarkup(createElement(HandoverBrief, {
    handover: live,
  }));
  const stewardEditor = renderToStaticMarkup(createElement(HandoverEditor, {
    handover: live,
    steward: true,
    saving: false,
    note: HANDOVER_AWAITING,
    onSave: () => undefined,
  }));
  assert.match(steward, /LIVE/);
  assert.match(steward, /Landing Stone continuity heading/);
  assert.match(steward, /Locked state summary|Locked state/);
  assert.match(steward, /Open decisions/);
  assert.match(steward, /Next single action/);
  assert.match(stewardEditor, /Save Handover/);
  assert.match(stewardEditor, /Locked state summary/);
  assert.match(stewardEditor, /Open decisions/);
  assert.match(stewardEditor, /Next single action/);
  assert.match(stewardEditor, /awaiting Steward approval/);
  assert.equal(/\bproof\b|tamper-proof|\bSAFE\b|\u2014/.test(steward), false);
  assert.equal(/\bproof\b|tamper-proof|\bSAFE\b|\u2014/.test(stewardEditor), false);
});

test('handover sources stay gated, unapplied, and free of banned copy', () => {
  const text = sources();
  const route = readFileSync(new URL('app/api/landing-stone/workspace/route.ts', ROOT), 'utf8');
  const store = readFileSync(new URL('lib/landing-stone/handoverStore.ts', ROOT), 'utf8');
  const sql = readFileSync(new URL(`supabase/migrations/${HANDOVER_MIGRATION}`, ROOT), 'utf8');
  const serverOnly = readFileSync(new URL('supabase/migrations/20261229183143_landing_stone_server_only_reads.sql', ROOT), 'utf8');
  const page = readFileSync(new URL('app/landing-stone/workspace/page.tsx', ROOT), 'utf8');
  const view = readFileSync(new URL('components/landing-stone/WorkspaceView.tsx', ROOT), 'utf8');
  assert.match(route, /readStewardGrant/);
  assert.match(route, /isActiveSteward/);
  assert.match(route, /decideHandoverSave/);
  assert.match(route, /readCurrentHandover/);
  assert.match(route, /readPrivateSpace/);
  assert.match(route, /save_handover/);
  assert.match(store, /schemaMissing/);
  assert.match(store, /landing_stone_handovers/);
  assert.match(store, /admin\(/);
  assert.equal(route.includes('email ==='), false);
  assert.equal(store.includes('email ==='), false);
  assert.equal(route.includes('_consensus'), false);
  assert.equal(route.includes('age_verifications'), false);
  assert.equal(route.includes('age_assertions'), false);
  assert.match(sql, /NOT APPLIED/);
  assert.match(sql, /28 days/);
  assert.match(sql, /grant select on table public\.landing_stone_handovers to authenticated/);
  assert.match(sql, /grant select on table public\.landing_stone_handover_current to authenticated/);
  assert.match(sql, /create policy landing_stone_handovers_authenticated_read/);
  assert.match(sql, /create policy landing_stone_handover_current_authenticated_read/);
  assert.match(sql, /grant select, insert, delete on table public\.landing_stone_handovers to service_role/);
  assert.match(sql, /grant select, insert, update on table public\.landing_stone_handover_current to service_role/);
  assert.match(serverOnly, /drop policy if exists landing_stone_handovers_authenticated_read on public\.landing_stone_handovers/);
  assert.match(serverOnly, /drop policy if exists landing_stone_handover_current_authenticated_read on public\.landing_stone_handover_current/);
  assert.match(serverOnly, /revoke select on table public\.landing_stone_handovers from authenticated/);
  assert.match(serverOnly, /revoke select on table public\.landing_stone_handover_current from authenticated/);
  assert.doesNotMatch(serverOnly, /^grant select on table public\.landing_stone_handovers to authenticated;$/m);
  assert.doesNotMatch(serverOnly, /^grant select on table public\.landing_stone_handover_current to authenticated;$/m);
  assert.doesNotMatch(serverOnly, /revoke .*service_role/);
  assert.doesNotMatch(serverOnly, /create policy/);
  assert.doesNotMatch(sql, /email|subject_id|age_verifications|age_assertions/);
  assert.doesNotMatch(serverOnly, /email|subject_id|age_verifications|age_assertions/);
  assert.match(view, /HandoverBrief/);
  assert.match(page, /save_handover/);
  assert.equal(text.includes('\u2014'), false);
  const ui = [
    readFileSync(new URL('components/landing-stone/HandoverBrief.tsx', ROOT), 'utf8'),
    readFileSync(new URL('components/landing-stone/HandoverEditor.tsx', ROOT), 'utf8'),
    view,
    page,
    sql,
    serverOnly,
  ].join('\n');
  assert.equal(/\bproof\b/i.test(ui), false);
  assert.equal(/tamper-proof/i.test(ui), false);
  assert.equal(/\bSAFE\b/.test(ui), false);
  assert.equal(gateOutcome({ pathname: '/landing-stone/workspace', hasSession: false, oasisMatches: false }).action, 'redirect');
  assert.equal(gateOutcome({ pathname: '/gate', hasSession: false, oasisMatches: false }).action, 'allow');
  assert.equal(gateOutcome({ pathname: '/brewing', hasSession: false, oasisMatches: false }).action, 'allow');
  assert.equal(gateOutcome({ pathname: '/brew/q/002', hasSession: false, oasisMatches: false }).action, 'allow');
  assert.equal(gateOutcome({ pathname: '/steward', hasSession: true, oasisMatches: false }).action, 'allow');
  assert.equal(gateOutcome({ pathname: '/signal-ark', hasSession: true, oasisMatches: false }).action, 'allow');
});
