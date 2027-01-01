import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { gateKind, gateOutcome } from '../gate/policy.ts';
import {
  FISH_HOW_TO_PLAY,
  FISH_INTELLIGENCE_BADGES,
  FISH_ROUND_MAX,
  FISH_SCORE_MAX,
  FISH_SIGN_IN_NOTE,
  PRIZE_NOTE,
  badgesForRound,
  cleanFishProgress,
  fishHitRadius,
  fishProgressSaveAllowed,
  mergeFishProgress,
  nextSequenceStep,
  orbitSpeed,
  playableFish,
  pointsForRound,
  tapCounterLabel,
  visualUnlocks,
} from './fishGame.ts';

const ROOT = new URL('../../', import.meta.url);

test('the fish game scores rounds and awards fixed non-cash badges', () => {
  assert.equal(pointsForRound(1), 10);
  assert.equal(pointsForRound(3), 30);
  assert.deepEqual(badgesForRound(2), []);
  assert.deepEqual(badgesForRound(3), ['first_sync']);
  assert.deepEqual(badgesForRound(5), ['first_sync', 'orbit_keeper']);
  assert.deepEqual(badgesForRound(12), ['first_sync', 'orbit_keeper', 'archive_pulse', 'gold_gear']);
  assert.equal(visualUnlocks(['first_sync']).gearGlow, true);
  assert.equal(visualUnlocks(['orbit_keeper']).purpleFish, true);
  assert.deepEqual(playableFish([]), [0, 1, 3]);
  assert.deepEqual(playableFish(['orbit_keeper']), [0, 1, 3, 2]);
  assert.deepEqual(nextSequenceStep([0, 1], [], () => 0), [0, 1, 0]);
  assert.equal(PRIZE_NOTE, 'Badges are recognition. No cash, no prizes.');
  assert.equal(FISH_INTELLIGENCE_BADGES.length, 5);
});

test('progress stores score, best round, progress badges, and intelligence badges', () => {
  assert.equal(cleanFishProgress({ score: 30, bestRound: 3, badges: ['first_sync'] })?.bestRound, 3);
  assert.equal(cleanFishProgress({ score: 30, bestRound: 3, badges: ['gold_gear'] }), null);
  assert.equal(cleanFishProgress({ score: -1, bestRound: 1, badges: [] }), null);
  assert.equal(cleanFishProgress({ score: FISH_SCORE_MAX + 1, bestRound: 3, badges: [] }), null);
  assert.equal(cleanFishProgress({ score: 30, bestRound: FISH_ROUND_MAX + 1, badges: [] }), null);
  assert.equal(cleanFishProgress({ score: 10, bestRound: 0, badges: [] }), null);
  assert.equal(cleanFishProgress({ score: 10, bestRound: 5, badges: [] }), null);
  assert.equal(cleanFishProgress({ score: 50, bestRound: 5, badges: ['first_sync', 'orbit_keeper'] })?.bestRound, 5);
  assert.deepEqual(
    cleanFishProgress({ score: 80, bestRound: 6, badges: ['first_sync', 'orbit_keeper', 'steady_hands'] })?.badges,
    ['first_sync', 'orbit_keeper', 'steady_hands'],
  );
  const merged = mergeFishProgress(
    { score: 10, bestRound: 1, badges: [], updatedAt: null },
    { score: 40, bestRound: 4, badges: ['first_sync', 'swift_recall'], updatedAt: null },
  );
  assert.equal(merged.score, 40);
  assert.equal(merged.bestRound, 4);
  assert.deepEqual(merged.badges, ['first_sync', 'swift_recall']);
});

test('the living archive game never grants age-gate access or a prize payout', () => {
  const room = readFileSync(new URL('components/rooms/LivingArchiveRoom.tsx', ROOT), 'utf8');
  const game = readFileSync(new URL('components/rooms/LivingArchiveFishGame.tsx', ROOT), 'utf8');
  const api = readFileSync(new URL('app/api/living-archive/progress/route.ts', ROOT), 'utf8');
  const member = readFileSync(new URL('lib/rooms/fishMember.ts', ROOT), 'utf8');
  const handlers = readFileSync(new URL('lib/rooms/fishProgressApi.ts', ROOT), 'utf8');
  assert.match(room, /PRIZE_NOTE/);
  assert.match(readFileSync(new URL('lib/rooms/fishGame.ts', ROOT), 'utf8'), /Badges are recognition. No cash, no prizes/);
  assert.match(room, /never opens the Age Gate/);
  assert.equal(room.includes('living-archive.html'), false);
  assert.equal(game.includes('baileyos_age_gate'), false);
  assert.equal(api.includes('baileyos_age_gate'), false);
  assert.match(member, /SUITE_COOKIE/);
  assert.match(handlers, /Sign-in required/);
  assert.equal(api.includes('OASIS_COOKIE'), false);
  assert.equal(/\u2014/.test(room + game + api + handlers), false);
});

test('score and round limits reject absurd client posts', () => {
  assert.equal(FISH_SCORE_MAX, 1_000_000);
  assert.equal(FISH_ROUND_MAX, 200);
  assert.equal(cleanFishProgress({ score: 9999999, bestRound: 12, badges: [] }), null);
  assert.equal(cleanFishProgress({ score: 120, bestRound: 201, badges: [] }), null);
  const handlers = readFileSync(new URL('lib/rooms/fishProgressApi.ts', ROOT), 'utf8');
  assert.match(handlers, /Scores are saved only after a verified game/);
  assert.match(handlers, /fake_score/);
  assert.equal(handlers.includes('cleanFishProgress'), false);
});

test('signed-out play stores nothing and does not call the save API', () => {
  assert.equal(fishProgressSaveAllowed(false), false);
  assert.equal(fishProgressSaveAllowed(true), true);
  const game = readFileSync(new URL('components/rooms/LivingArchiveFishGame.tsx', ROOT), 'utf8');
  assert.equal(game.includes('localStorage.setItem'), false);
  assert.equal(game.includes('writeLocalFishProgress'), false);
  assert.match(game, /forgetLocalFishProgress/);
  assert.match(game, /\/api\/living-archive\/game\/round/);
  assert.equal(game.includes('bestRound: next.bestRound'), false);
  assert.equal(FISH_SIGN_IN_NOTE, 'Sign in to save your score and earn badges.');
  assert.match(game, /FISH_SIGN_IN_NOTE/);
});

test('the public fish page stays open and the Living Archive stays gated', () => {
  assert.equal(gateKind('/fish'), 'open');
  assert.equal(gateOutcome({ pathname: '/fish', hasSession: false, oasisMatches: false }).action, 'allow');
  assert.equal(gateKind('/living-archive'), 'oasis');
  assert.equal(gateOutcome({ pathname: '/living-archive', hasSession: false, oasisMatches: false }).action, 'redirect');
  assert.equal(gateOutcome({ pathname: '/living-archive', hasSession: true, oasisMatches: false }).action, 'redirect');
  const page = readFileSync(new URL('app/fish/page.tsx', ROOT), 'utf8');
  const archive = readFileSync(new URL('app/living-archive/page.tsx', ROOT), 'utf8');
  assert.match(page, /fishShareMetadata/);
  assert.equal(page.includes('index: false'), false);
  assert.match(archive, /index: false/);
  assert.match(archive, /LivingArchiveRoom/);
});

test('play stays readable: bigger fish, moving orbit, how to play, and tap counter', () => {
  const game = readFileSync(new URL('components/rooms/LivingArchiveFishGame.tsx', ROOT), 'utf8');
  assert.deepEqual([...FISH_HOW_TO_PLAY], [
    'Tap Start.',
    'Watch the fish light up in order.',
    'Tap them back in the same order. Each round adds one.',
  ]);
  assert.equal(tapCounterLabel({ accepting: true, tapped: 1, length: 4 }), 'Tap 2 of 4');
  assert.equal(orbitSpeed(false) > 0, true);
  assert.equal(orbitSpeed(true) > 0, true);
  assert.equal(orbitSpeed(true) < orbitSpeed(false), true);
  assert.equal(fishHitRadius(388, 388) >= 28, true);
  assert.match(game, /How to play/);
  assert.match(game, /orbitSpeed\(playRef\.current\.accepting\)/);
  assert.equal(game.includes('orbitAngle += 0'), false);
  assert.match(game, /colorName/);
  assert.match(game, /bestDist/);
  assert.match(game, /glowUntil/);
  assert.match(game, /FishSharePanel/);
  assert.equal(/\u2014/.test(game), false);
});
