import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { EMPTY_FISH_PROGRESS, FISH_CANDIDATE_BADGES } from './fishGame.ts';
import {
  handleFishGameMiss,
  handleFishGameRound,
  handleFishGameStart,
  handleFishProgressPost,
} from './fishProgressApi.ts';
import type { FishProgressStore } from './fishProgressStore.ts';
import {
  fastRoundMs,
  candidateBadgesForClear,
  intelligenceBadgesForClear,
  minRoundMs,
  startFishSession,
  verifyFishRound,
  type FishGameSession,
  type FishRejectLog,
} from './fishVerify.ts';
import type { FishProgress } from './fishGame.ts';

const ROOT = new URL('../../', import.meta.url);
const SUBJECT = '11111111-1111-1111-1111-111111111111';
const OTHER = '22222222-2222-2222-2222-222222222222';

function memoryStore(): FishProgressStore & {
  progress: Map<string, FishProgress>;
  sessions: Map<string, FishGameSession>;
  rejects: FishRejectLog[];
} {
  const progress = new Map<string, FishProgress>();
  const sessions = new Map<string, FishGameSession>();
  const rejects: FishRejectLog[] = [];
  return {
    progress,
    sessions,
    rejects,
    async readProgress(subjectId) {
      return progress.get(subjectId) ?? { ...EMPTY_FISH_PROGRESS };
    },
    async writeProgress(subjectId, next) {
      progress.set(subjectId, next);
    },
    async closeActiveSessions(subjectId) {
      for (const session of sessions.values()) {
        if (session.subjectId === subjectId && session.status === 'active') {
          sessions.set(session.id, { ...session, status: 'closed' });
        }
      }
    },
    async insertSession(session) {
      sessions.set(session.id, session);
    },
    async readSession(sessionId) {
      return sessions.get(sessionId) ?? null;
    },
    async updateSession(session) {
      sessions.set(session.id, session);
    },
    async countGamesReachingRound(subjectId, round) {
      let n = 0;
      for (const session of sessions.values()) {
        if (session.subjectId === subjectId && session.expectedRound >= round + 1) n += 1;
      }
      return n;
    },
    async logReject(entry) {
      rejects.push(entry);
    },
  };
}

test('a verified round awards server score and keeps the four original badge ids', () => {
  const started = 1_000_000;
  const session = startFishSession({
    id: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
    subjectId: SUBJECT,
    bestRound: 0,
    badges: [],
    nowMs: started,
    random: () => 0,
  });
  assert.deepEqual(session.sequence, [0]);
  const tooSoon = verifyFishRound({
    session,
    subjectId: SUBJECT,
    round: 1,
    taps: [0],
    nowMs: started + 10,
    progress: EMPTY_FISH_PROGRESS,
    random: () => 0,
  });
  assert.equal(tooSoon.ok, false);
  if (!tooSoon.ok) assert.equal(tooSoon.reason, 'too_fast');

  const ok = verifyFishRound({
    session,
    subjectId: SUBJECT,
    round: 1,
    taps: [0],
    nowMs: started + minRoundMs(1) + 20,
    progress: EMPTY_FISH_PROGRESS,
    random: () => 0,
  });
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.equal(ok.progress.score, 10);
    assert.equal(ok.progress.bestRound, 1);
    assert.deepEqual(ok.progress.badges, []);
    assert.equal(ok.session.expectedRound, 2);
  }
});

test('replays, wrong taps, and another player session are rejected', () => {
  const started = 2_000_000;
  let session = startFishSession({
    id: 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
    subjectId: SUBJECT,
    bestRound: 4,
    badges: ['first_sync'],
    nowMs: started,
    random: () => 0,
  });
  const first = verifyFishRound({
    session,
    subjectId: SUBJECT,
    round: 1,
    taps: session.sequence,
    nowMs: started + minRoundMs(1) + 5,
    progress: { score: 160, bestRound: 4, badges: ['first_sync'], updatedAt: null },
    random: () => 0,
  });
  assert.equal(first.ok, true);
  if (!first.ok) return;
  session = first.session;
  const replay = verifyFishRound({
    session,
    subjectId: SUBJECT,
    round: 1,
    taps: [0],
    nowMs: started + minRoundMs(1) + 50,
    progress: first.progress,
  });
  assert.equal(replay.ok, false);
  if (!replay.ok) assert.equal(replay.reason, 'replay');

  const mismatch = verifyFishRound({
    session,
    subjectId: SUBJECT,
    round: 2,
    taps: [1, 1],
    nowMs: session.issuedAtMs + minRoundMs(2) + 5,
    progress: first.progress,
  });
  assert.equal(mismatch.ok, false);
  if (!mismatch.ok) assert.equal(mismatch.reason, 'mismatch');

  const stolen = verifyFishRound({
    session,
    subjectId: OTHER,
    round: 2,
    taps: session.sequence,
    nowMs: session.issuedAtMs + minRoundMs(2) + 5,
    progress: first.progress,
  });
  assert.equal(stolen.ok, false);
  if (!stolen.ok) assert.equal(stolen.reason, 'not_owner');
});

test('intelligence badges unlock from verified skill, not from a client claim', () => {
  assert.deepEqual(intelligenceBadgesForClear({
    sequence: [0, 1, 3, 0, 1, 3],
    elapsedMs: fastRoundMs(6) + 40,
    clearedRound: 6,
  }), ['steady_hands']);
  assert.deepEqual(intelligenceBadgesForClear({
    sequence: [0, 1, 3, 0],
    elapsedMs: minRoundMs(4) + 10,
    clearedRound: 4,
  }), ['swift_recall']);
  assert.equal(intelligenceBadgesForClear({
    sequence: [0, 1, 3, 0],
    elapsedMs: fastRoundMs(4) + 1,
    clearedRound: 4,
  }).includes('swift_recall'), false);
  assert.deepEqual(intelligenceBadgesForClear({
    sequence: [0, 1, 2, 3, 0],
    elapsedMs: fastRoundMs(5) + 80,
    clearedRound: 5,
  }), ['purple_current']);
  assert.equal(intelligenceBadgesForClear({
    sequence: [0, 1, 3, 0, 1, 3, 0, 1],
    elapsedMs: fastRoundMs(8) + 80,
    clearedRound: 8,
  }).includes('long_current'), true);
  assert.equal(intelligenceBadgesForClear({
    sequence: [0, 1, 3, 0, 1, 3, 0, 1, 3, 0],
    elapsedMs: fastRoundMs(10) + 80,
    clearedRound: 10,
  }).includes('deep_recall'), true);
});

test('the progress API rejects a fake score and a replayed round', async () => {
  const store = memoryStore();
  const member = { subject: SUBJECT };
  const fake = await handleFishProgressPost(member, { score: 999999, bestRound: 12, badges: ['gold_gear'] }, store);
  assert.equal(fake.status, 400);
  assert.equal(store.rejects[0]?.reason, 'fake_score');
  assert.equal(store.progress.size, 0);

  const started = await handleFishGameStart(member, store, 3_000_000);
  assert.equal(started.status, 200);
  const startBody = await started.json() as { sessionId: string; sequence: number[] };
  const session = store.sessions.get(startBody.sessionId);
  assert.ok(session);
  const verified = await handleFishGameRound(member, {
    sessionId: startBody.sessionId,
    round: 1,
    taps: startBody.sequence,
  }, store, 3_000_000 + minRoundMs(1) + 30);
  assert.equal(verified.status, 200);
  const saved = store.progress.get(SUBJECT);
  assert.equal(saved?.score, 10);
  assert.equal(saved?.bestRound, 1);

  const replay = await handleFishGameRound(member, {
    sessionId: startBody.sessionId,
    round: 1,
    taps: startBody.sequence,
  }, store, 3_000_000 + minRoundMs(1) + 80);
  assert.equal(replay.status, 400);
  assert.equal(store.rejects.some(entry => entry.reason === 'replay'), true);
  assert.equal(store.progress.get(SUBJECT)?.score, 10);

  const claimed = await handleFishGameRound(member, {
    sessionId: startBody.sessionId,
    round: 2,
    taps: [0, 0],
    score: 5000,
  }, store, 3_000_000 + 10_000);
  assert.equal(claimed.status, 400);
  assert.equal(store.rejects.some(entry => entry.reason === 'fake_score'), true);

  const miss = await handleFishGameMiss(member, { sessionId: startBody.sessionId }, store);
  assert.equal(miss.status, 200);
});

test('reviewer candidate badges stay off until the owner enables them', () => {
  assert.equal(FISH_CANDIDATE_BADGES.every(badge => badge.enabled === false), true);
  assert.deepEqual(candidateBadgesForClear({
    sequence: [0, 1, 3, 0, 1, 3],
    elapsedMs: minRoundMs(6) + 20,
    clearedRound: 6,
    startBestRound: 3,
    priorScore: 40,
    gamesReachingFive: 3,
  }), []);
});

test('the migration keeps existing rows and removes direct authenticated writes', () => {
  const sql = readFileSync(new URL('supabase/migrations/20270101183000_fish_progress_server_only.sql', ROOT), 'utf8');
  assert.match(sql, /Not applied live/);
  assert.match(sql, /Do not delete or rewrite them/);
  assert.match(sql, /revoke insert, update, delete on table public.living_archive_progress from public, anon, authenticated/);
  assert.match(sql, /grant select on table public.living_archive_progress to authenticated/);
  assert.match(sql, /drop policy if exists living_archive_progress_insert_own/);
  assert.match(sql, /drop policy if exists living_archive_progress_update_own/);
  assert.match(sql, /first_sync/);
  assert.match(sql, /orbit_keeper/);
  assert.match(sql, /archive_pulse/);
  assert.match(sql, /gold_gear/);
  assert.match(sql, /steady_hands/);
  assert.match(sql, /swift_recall/);
  assert.match(sql, /purple_current/);
  assert.match(sql, /long_current/);
  assert.match(sql, /deep_recall/);
  assert.match(sql, /zero_drift/);
  assert.match(sql, /fast_current/);
  assert.match(sql, /deep_water/);
  assert.match(sql, /living_archive_game_rejects/);
  assert.doesNotMatch(sql, /delete from public\.living_archive_progress/i);
  assert.doesNotMatch(sql, /update public\.living_archive_progress/i);
  assert.equal(/\u2014/.test(sql), false);
});

test('the reject log stays append-only for the service role', () => {
  const sql = readFileSync(new URL('supabase/migrations/20270101185445_fish_rejects_append_only.sql', ROOT), 'utf8');
  assert.match(sql, /Already applied live/);
  assert.match(sql, /Do not apply this file from the app/);
  assert.match(sql, /revoke update, delete, truncate, references, trigger on table public.living_archive_game_rejects from service_role/);
  assert.match(sql, /grant select, insert on table public.living_archive_game_rejects to service_role/);
  assert.doesNotMatch(sql, /delete from public\.living_archive_game_rejects/i);
  assert.doesNotMatch(sql, /update public\.living_archive_game_rejects/i);
  assert.doesNotMatch(sql, /truncate public\.living_archive_game_rejects/i);
  assert.equal(/\u2014/.test(sql), false);
});
