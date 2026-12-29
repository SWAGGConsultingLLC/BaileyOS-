import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { WorkspaceView, type WorkspaceDeck } from '../../components/landing-stone/WorkspaceView.tsx';
import { gateOutcome } from '../gate/policy.ts';
import { CORRIDOR_NAMES } from './corridor.ts';
import { liveHandover } from './handover.ts';
import { loadSlotConfig, slotViews } from './slots.ts';
import {
  availableProviderTags,
  CANON_ORIGIN,
  decideWorkspaceAct,
  landingState,
  stewardPanelVisible,
  storedSeatVote,
  witnessLog,
  workspaceCorridor,
  workspaceSeats,
  WORKSPACE_SEAT_COUNT,
} from './workspace.ts';

const ROOT = new URL('../../', import.meta.url);

function files(): string {
  return [
    'lib/landing-stone/workspace.ts',
    'lib/landing-stone/workspace.test.ts',
    'lib/landing-stone/handover.ts',
    'components/landing-stone/HandoverBrief.tsx',
    'components/landing-stone/HandoverEditor.tsx',
    'components/landing-stone/WorkspaceView.tsx',
    'app/api/landing-stone/workspace/route.ts',
    'app/landing-stone/workspace/page.tsx',
    'app/landing-stone/workspace/layout.tsx',
    'app/landing-stone/workspace/workspace.css',
  ].map((file) => readFileSync(new URL(file, ROOT), 'utf8')).join('\n');
}

test('the workspace corridor keeps the locked eight-step order and the public Canon origin', () => {
  const report = workspaceCorridor({ configured: true, records: [] });
  assert.deepEqual(report.steps.map((step) => step.name), [...CORRIDOR_NAMES]);
  assert.equal(report.steps[0].href, CANON_ORIGIN);
  assert.equal(report.steps[0].href, 'https://os.swaggconsulting.com/canon');
  assert.equal(JSON.stringify(report).includes('81.grok.me'), false);
  assert.equal(report.steps[2].mark, 'LIVE · PENDING');
  for (const name of ['Type Check', 'Replay Validation', 'Witness Log', 'Independent Verification', 'Steward Review']) {
    assert.equal(report.steps.find((step) => step.name === name)?.mark, 'PENDING');
  }
});

test('four seats stay vacant on SAMPLE and fill only from live enabled slots', () => {
  const sample = workspaceSeats({ live: false, slots: [] });
  assert.equal(sample.length, WORKSPACE_SEAT_COUNT);
  assert.ok(sample.every((seat) => seat.source === 'SAMPLE' && seat.filled === false && seat.vote === 'no vote recorded'));
  assert.equal(JSON.stringify(sample).includes('Grok'), false);

  const views = slotViews(loadSlotConfig().slots, {});
  const live = workspaceSeats({ live: true, slots: views, records: [] });
  assert.equal(live.length, 4);
  assert.deepEqual(live.filter((seat) => seat.filled).map((seat) => seat.provider), ['Grok', 'Gemini', 'GitHub Models']);
  assert.equal(live[3].filled, false);
  assert.equal(live[3].status, 'vacant');
  assert.ok(live.every((seat) => seat.vote === 'no vote recorded'));
  const tags = availableProviderTags({ live: true, slots: views, seats: live });
  assert.deepEqual(tags.map((tag) => tag.name), ['Kimi', 'Claude']);
});

test('a stored reviewer outcome is shown and a missing vote is not invented', () => {
  const records = [{
    queen: { ruling: 'PENDING' },
    verdicts: [{ reviewer: 'gemini', outcome: 'approved' }],
  }];
  assert.equal(storedSeatVote(records, 'Gemini'), 'approved');
  assert.equal(storedSeatVote(records, 'Grok'), 'no vote recorded');
  assert.equal(storedSeatVote([], 'Gemini'), 'no vote recorded');
  const views = slotViews(loadSlotConfig().slots, { GEMINI_API_KEY: 'present' });
  const seats = workspaceSeats({ live: true, slots: views, records });
  assert.equal(seats.find((seat) => seat.provider === 'Gemini')?.vote, 'approved');
  assert.equal(seats.find((seat) => seat.provider === 'Grok')?.vote, 'no vote recorded');
});

test('empty logs stay PENDING and a failed read stays SAMPLE', () => {
  const empty = landingState({ configured: true, records: [] });
  assert.equal(empty.mark, 'LIVE · PENDING');
  assert.equal(empty.consensus, 'PENDING');
  assert.equal(empty.activated, false);
  const failed = landingState({ configured: false, records: [], error: 'The ruling log could not be read.' });
  assert.equal(failed.mark, 'SAMPLE · PENDING');
  assert.equal(failed.source, 'SAMPLE');
  const witnessEmpty = witnessLog({ configured: true, records: [] });
  assert.equal(witnessEmpty.mark, 'PENDING');
  assert.equal(witnessEmpty.entries.length, 0);
  const witnessFailed = witnessLog({ configured: false, records: [] });
  assert.equal(witnessFailed.mark, 'SAMPLE · PENDING');
});

test('the witness log keeps hashes and drops personal fields', () => {
  const log = witnessLog({
    configured: true,
    records: [{
      sequence_number: 2,
      record_sha256: 'ab'.repeat(32),
      prev_record_sha256: 'cd'.repeat(32),
      created_at: '2026-12-19T00:00:00Z',
      queen: { ruling: 'PENDING' },
      email: 'hidden@example.com',
      user_id: '11111111-1111-4111-8111-111111111111',
    }],
  });
  assert.equal(log.entries.length, 1);
  assert.equal(log.entries[0].record, 'ab'.repeat(32));
  const text = JSON.stringify(log);
  assert.equal(text.includes('hidden@example.com'), false);
  assert.equal(text.includes('11111111-1111-4111-8111-111111111111'), false);
  assert.equal(text.includes('user_id'), false);
});

test('LinkedIn sign-in alone does not open the steward panel or authorize a write', () => {
  assert.equal(stewardPanelVisible(true, false), false);
  assert.equal(stewardPanelVisible(false, true), false);
  assert.equal(stewardPanelVisible(true, true), true);
  assert.equal(decideWorkspaceAct({ signedIn: false, steward: false, act: 'review' }).status, 401);
  assert.equal(decideWorkspaceAct({ signedIn: true, steward: false, act: 'hold' }).status, 403);
  const steward = decideWorkspaceAct({ signedIn: true, steward: true, act: 'stand_down' });
  assert.equal(steward.ok, false);
  assert.equal(steward.status, 405);
  assert.match(steward.error, /read-only/);
});

test('signed-out workspace paths stay behind the LinkedIn gate', () => {
  const page = gateOutcome({ pathname: '/landing-stone/workspace', hasSession: false, oasisMatches: false });
  assert.equal(page.action, 'redirect');
  if (page.action === 'redirect') assert.match(page.location, /^\/gate\?next=/);
  assert.deepEqual(gateOutcome({ pathname: '/api/landing-stone/workspace', hasSession: false, oasisMatches: false }), {
    action: 'unauthorized',
    noindex: true,
  });
  assert.equal(gateOutcome({ pathname: '/landing-stone/workspace', hasSession: true, oasisMatches: false }).action, 'allow');
  assert.equal(gateOutcome({ pathname: '/gate', hasSession: false, oasisMatches: false }).action, 'allow');
  assert.equal(gateOutcome({ pathname: '/brewing', hasSession: false, oasisMatches: false }).action, 'allow');
  assert.equal(gateOutcome({ pathname: '/brew/q/002', hasSession: false, oasisMatches: false }).action, 'allow');
  assert.equal(gateOutcome({ pathname: '/canon', hasSession: false, oasisMatches: false }).action, 'allow');
});

test('workspace sources keep review acts read-only and avoid banned copy', () => {
  const text = files();
  const route = readFileSync(new URL('app/api/landing-stone/workspace/route.ts', ROOT), 'utf8');
  const page = readFileSync(new URL('app/landing-stone/workspace/page.tsx', ROOT), 'utf8');
  const view = readFileSync(new URL('components/landing-stone/WorkspaceView.tsx', ROOT), 'utf8');
  const panel = readFileSync(new URL('components/landing-stone/HandoverBrief.tsx', ROOT), 'utf8');
  const editor = readFileSync(new URL('components/landing-stone/HandoverEditor.tsx', ROOT), 'utf8');
  assert.match(route, /listRulingBodies/);
  assert.match(route, /loadSlotConfig/);
  assert.match(route, /readStewardGrant/);
  assert.match(route, /isActiveSteward/);
  assert.match(route, /Sign-in required/);
  assert.match(route, /readCurrentHandover/);
  assert.match(route, /readPrivateSpace/);
  assert.match(route, /save_handover/);
  assert.match(route, /save_private_item/);
  assert.equal(route.includes('appendSequenced'), false);
  assert.equal(route.includes('appendLinkage'), false);
  assert.equal(/\.(insert|update|delete|upsert)\(/.test(route), false);
  assert.equal(route.includes('.rpc('), false);
  assert.equal(route.includes('_consensus'), false);
  assert.equal(route.includes('age_verifications'), false);
  assert.equal(route.includes('age_assertions'), false);
  assert.equal(text.includes('\u2014'), false);
  assert.equal(page.toLowerCase().includes('proof'), false);
  assert.equal(view.toLowerCase().includes('proof'), false);
  assert.equal(panel.toLowerCase().includes('proof'), false);
  assert.equal(editor.toLowerCase().includes('proof'), false);
  assert.equal(page.includes('tamper-proof'), false);
  assert.equal(view.includes('tamper-proof'), false);
  assert.equal(/\bSAFE\b/.test(page), false);
  assert.equal(/\bSAFE\b/.test(view), false);
  assert.equal(/\bSAFE\b/.test(panel), false);
  assert.equal(/\bSAFE\b/.test(editor), false);
  assert.match(view, /Grand Junction, CO/);
  assert.match(view, /min-h-12/);
  assert.match(view, /NO ACTIVE VETO/);
  assert.match(view, /Steward ABSCS81 decides/);
  assert.match(view, /https:\/\/os\.swaggconsulting\.com\/canon/);
  assert.match(view, /HandoverBrief/);
  assert.match(page, /WorkspaceView/);
  assert.match(page, /save_handover/);
  assert.match(page, /\/api\/landing-stone\/workspace/);
  assert.match(panel, /Copy Full Handover/);
  assert.match(panel, /Copy for Gemini/);
  assert.match(panel, /Copy for Kimi/);
  assert.match(panel, /Copy for Grok/);
  assert.match(panel, /Copy for one AI seat/);
  assert.match(editor, /Save Handover/);
  assert.equal(page.includes('81.grok.me'), false);
  assert.equal(view.includes('81.grok.me'), false);
  assert.equal(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(page), false);
  assert.equal(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(view), false);
});

const LIVE_BRIEF = liveHandover({
  version: 1,
  title: 'Shared Handover Brief #1: Operation Red Robin Landing Stone (Dec 23, 2026)',
  locked_state: 'Location: Grand Junction, CO.',
  open_decisions: 'Global indexing stays paused.',
  next_action: 'Review the draft PR once CI finishes.',
  created_at: '2026-12-24T00:03:50.000Z',
});

function sampleDeck(steward: boolean): WorkspaceDeck {
  const views = slotViews(loadSlotConfig().slots, {});
  const seats = workspaceSeats({ live: true, slots: views, records: [] });
  return {
    location: 'Grand Junction, CO',
    corridor: workspaceCorridor({ configured: true, records: [] }).steps,
    landing: landingState({ configured: true, records: [] }),
    seats,
    availableTags: availableProviderTags({ live: true, slots: views, seats }),
    witness: witnessLog({ configured: true, records: [] }),
    steward,
    panel: steward
      ? {
        writable: false,
        acts: ['review', 'hold', 'stand_down'],
        note: 'AI prepares. Steward ABSCS81 decides. Review, Hold, and Stand Down are not written from this page.',
      }
      : null,
    handover: LIVE_BRIEF || undefined,
    handoverEditor: steward ? { writable: true, note: 'Only the Steward grant for this exact account id can save the shared handover.' } : null,
    note: 'Sign-in does not activate the Landing Stone, mark consensus, or authorize a live write.',
  };
}

function renderWorkspace(steward: boolean): string {
  return renderToStaticMarkup(createElement(WorkspaceView, {
    deck: sampleDeck(steward),
    note: 'Sign-in does not activate the Landing Stone, mark consensus, or authorize a live write.',
    handoverNote: '',
    savingHandover: false,
    onStewardAct: () => undefined,
    onSaveHandover: () => undefined,
  }));
}

test('the workspace opens with three lead blocks and six folded sections', () => {
  const html = renderWorkspace(true);
  assert.match(html, /Shared workspace/);
  assert.match(html, /Current status/);
  assert.match(html, /Landing Stone/);
  assert.match(html, /Consensus/);
  assert.match(html, /Witness Log/);
  assert.match(html, /Next single action/);
  assert.match(html, /Review the draft PR once CI finishes/);
  assert.match(html, /Shared Handover Brief/);
  assert.match(html, /Copy Full Handover/);
  assert.match(html, /Copy for one AI seat/);
  const folds = html.match(/<details class="fold"/g) || [];
  assert.equal(folds.length, 6);
  assert.equal(html.includes('<details class="fold" open'), false);
  assert.match(html, /The path/);
  assert.match(html, /81st fold corridor/);
  assert.match(html, /AI seats/);
  assert.match(html, /Steward Review/);
  assert.match(html, /Other rooms/);
  assert.match(html, /More status detail/);
  assert.match(html, /81 Canon/);
  assert.match(html, /Signal Ark/);
  assert.match(html, /Steward cockpit/);
  assert.match(html, /Steward report/);
  assert.match(html, /Grand Junction, CO/);
  assert.equal(html.includes('\u2014'), false);
  assert.equal(/\bproof\b|tamper-proof|\bSAFE\b/.test(html), false);
});

test('Steward-only controls render only for the Steward', () => {
  const guest = renderToStaticMarkup(createElement(WorkspaceView, {
    deck: {
      space: 'private',
      steward: false,
      location: 'Grand Junction, CO',
      items: [],
      empty: true,
      note: 'Nothing is here yet. This is your private Landing Stone space. Other members cannot see it.',
      nest: {
        ready: false,
        empty: true,
        place: null,
        pins: [],
        note: 'Your Data Nest is empty. Save your own place to see live weather, roads, and quakes for that area. Other members cannot see your nest.',
      },
    },
    note: 'This is your private Landing Stone space.',
    handoverNote: '',
    savingHandover: false,
    onStewardAct: () => undefined,
    onSaveHandover: () => undefined,
  }));
  assert.match(guest, /Your private space/);
  assert.match(guest, /Nothing is here yet/);
  assert.match(guest, /Your Data Nest/);
  assert.match(guest, /Save my place/);
  assert.match(guest, /City or area/);
  assert.match(guest, /28 days/);
  assert.equal(guest.includes('Save Grand Junction, CO'), false);
  assert.match(guest, /Other members cannot see it/);
  assert.equal(guest.includes('Shared workspace'), false);
  assert.equal(guest.includes('Shared Handover Brief'), false);
  assert.equal(guest.includes('Witness Log'), false);
  assert.equal(guest.includes('Save Handover'), false);
  assert.equal(guest.includes('>Review</button>'), false);
  assert.equal(guest.includes('>Hold</button>'), false);
  assert.equal(guest.includes('>Stand Down</button>'), false);
  assert.equal(guest.includes('Locked state summary'), false);
  assert.equal(guest.includes('NO ACTIVE VETO'), false);

  const steward = renderWorkspace(true);
  assert.match(steward, /Save Handover/);
  assert.match(steward, />Review</);
  assert.match(steward, />Hold</);
  assert.match(steward, />Stand Down</);
  assert.match(steward, /Locked state summary/);
  assert.match(steward, /NO ACTIVE VETO/);
  assert.match(steward, /Edit the handover brief/);
  assert.equal(steward.includes('LinkedIn sign-in alone does not open this panel'), false);
  assert.equal(steward.includes('LinkedIn sign-in alone does not open the handover editor'), false);
});
