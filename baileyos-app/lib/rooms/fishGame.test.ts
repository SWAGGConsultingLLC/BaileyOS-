import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  PRIZE_NOTE,
  badgesForRound,
  cleanFishProgress,
  mergeFishProgress,
  nextSequenceStep,
  playableFish,
  pointsForRound,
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
  assert.equal(PRIZE_NOTE, 'Real prizes may come later.');
});

test('progress stores only score, best round, and earned badges', () => {
  assert.equal(cleanFishProgress({ score: 30, bestRound: 3, badges: ['first_sync'] })?.bestRound, 3);
  assert.equal(cleanFishProgress({ score: 30, bestRound: 3, badges: ['gold_gear'] }), null);
  assert.equal(cleanFishProgress({ score: -1, bestRound: 1, badges: [] }), null);
  const merged = mergeFishProgress(
    { score: 10, bestRound: 1, badges: [], updatedAt: null },
    { score: 40, bestRound: 4, badges: ['first_sync'], updatedAt: null },
  );
  assert.equal(merged.score, 40);
  assert.equal(merged.bestRound, 4);
  assert.deepEqual(merged.badges, ['first_sync']);
});

test('the living archive game never grants age-gate access or a prize payout', () => {
  const room = readFileSync(new URL('components/rooms/LivingArchiveRoom.tsx', ROOT), 'utf8');
  const game = readFileSync(new URL('components/rooms/LivingArchiveFishGame.tsx', ROOT), 'utf8');
  const api = readFileSync(new URL('app/api/living-archive/progress/route.ts', ROOT), 'utf8');
  assert.match(room, /PRIZE_NOTE/);
  assert.match(readFileSync(new URL('lib/rooms/fishGame.ts', ROOT), 'utf8'), /Real prizes may come later/);
  assert.match(room, /never opens the Age Gate/);
  assert.equal(room.includes('living-archive.html'), false);
  assert.equal(game.includes('baileyos_age_gate'), false);
  assert.equal(api.includes('baileyos_age_gate'), false);
  assert.match(api, /OASIS_COOKIE/);
  assert.equal(/\u2014/.test(room + game + api), false);
});
