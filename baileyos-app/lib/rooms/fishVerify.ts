/**
 * Server-side Signal Fish verification.
 * The server issues each round sequence. The client reports taps.
 * Score and badges are computed here. Client score posts are rejected.
 */

import {
  EMPTY_FISH_PROGRESS,
  FISH_FAST_TAP_MS,
  FISH_FLASH_MS,
  FISH_ROUND_MAX,
  FISH_SCORE_MAX,
  badgesForRound,
  mergeFishBadges,
  mergeFishProgress,
  nextSequenceStep,
  playableFishForRound,
  pointsForRound,
  fishCandidateEnabled,
  type FishBadgeId,
  type FishCandidateBadgeId,
  type FishIntelligenceBadgeId,
  type FishProgress,
} from './fishGame';

export { FISH_FLASH_MS };
export const FISH_MIN_TAP_MS = 80;
export const FISH_ROUND_MAX_MS = 15 * 60 * 1000;
export const FISH_SESSION_MAX_MS = 2 * 60 * 60 * 1000;

export const FISH_REJECT_REASONS = [
  'fake_score',
  'replay',
  'mismatch',
  'too_fast',
  'too_slow',
  'expired',
  'wrong_round',
  'unknown_session',
  'not_owner',
  'invalid_taps',
  'closed_session',
  'direct_write',
] as const;

export type FishRejectReason = (typeof FISH_REJECT_REASONS)[number];

export type FishGameSession = {
  id: string;
  subjectId: string;
  status: 'active' | 'failed' | 'expired' | 'closed';
  sequence: number[];
  badges: FishBadgeId[];
  expectedRound: number;
  issuedAtMs: number;
  startedAtMs: number;
  sessionScore: number;
  startBestRound: number;
};

export type FishRejectLog = {
  subjectId: string | null;
  sessionId: string | null;
  reason: FishRejectReason;
  round: number | null;
};

export type FishVerifyOk = {
  ok: true;
  session: FishGameSession;
  progress: FishProgress;
  gained: number;
  cleared: number;
  nextSequence: number[] | null;
};

export type FishVerifyFail = {
  ok: false;
  reason: FishRejectReason;
  session: FishGameSession | null;
};

export function fishCryptoRandom(): number {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return buf[0] / 2 ** 32;
}

export function isFishTap(value: unknown): value is number {
  return value === 0 || value === 1 || value === 2 || value === 3;
}

export function parseFishTaps(value: unknown): number[] | null {
  if (!Array.isArray(value) || value.length < 1 || value.length > FISH_ROUND_MAX) return null;
  const taps: number[] = [];
  for (const item of value) {
    if (!isFishTap(item)) return null;
    taps.push(item);
  }
  return taps;
}

export function minRoundMs(length: number): number {
  if (!Number.isInteger(length) || length < 1) return FISH_FLASH_MS;
  return length * FISH_FLASH_MS + length * FISH_MIN_TAP_MS;
}

export function fastRoundMs(length: number): number {
  if (!Number.isInteger(length) || length < 1) return FISH_FLASH_MS;
  return length * FISH_FLASH_MS + length * FISH_FAST_TAP_MS;
}

export function clientPostedScore(body: unknown): boolean {
  if (!body || typeof body !== 'object') return false;
  const row = body as Record<string, unknown>;
  return 'score' in row || 'bestRound' in row || 'best_round' in row || 'badges' in row;
}

export const FISH_FAST_CURRENT_TAP_MS = 1500;

export function playerTurnMs(length: number, elapsedMs: number): number {
  return elapsedMs - length * FISH_FLASH_MS;
}

export function candidateBadgesForClear(input: {
  sequence: readonly number[];
  elapsedMs: number;
  clearedRound: number;
  startBestRound: number;
  priorScore: number;
  gamesReachingFive: number;
}): FishCandidateBadgeId[] {
  const earned: FishCandidateBadgeId[] = [];
  const length = input.sequence.length;
  if (fishCandidateEnabled('zero_drift') && input.clearedRound >= 6) earned.push('zero_drift');
  if (
    fishCandidateEnabled('comeback')
    && input.startBestRound >= 1
    && input.clearedRound >= input.startBestRound + 2
  ) {
    earned.push('comeback');
  }
  if (fishCandidateEnabled('fast_current') && input.clearedRound >= 5) {
    const turnMs = playerTurnMs(length, input.elapsedMs);
    if (turnMs >= length * FISH_MIN_TAP_MS && turnMs <= length * FISH_FAST_CURRENT_TAP_MS) {
      earned.push('fast_current');
    }
  }
  if (fishCandidateEnabled('deep_water') && input.clearedRound >= 15) earned.push('deep_water');
  if (fishCandidateEnabled('steady_orbit') && input.gamesReachingFive >= 3) earned.push('steady_orbit');
  if (fishCandidateEnabled('first_light') && input.priorScore === 0 && input.startBestRound === 0) {
    earned.push('first_light');
  }
  return earned;
}

export function intelligenceBadgesForClear(input: {
  sequence: readonly number[];
  elapsedMs: number;
  clearedRound: number;
}): FishIntelligenceBadgeId[] {
  const earned: FishIntelligenceBadgeId[] = [];
  const length = input.sequence.length;
  if (length >= 6) earned.push('steady_hands');
  if (
    length >= 4
    && input.elapsedMs >= minRoundMs(length)
    && input.elapsedMs <= fastRoundMs(length)
  ) {
    earned.push('swift_recall');
  }
  if (input.sequence.includes(2)) earned.push('purple_current');
  if (input.clearedRound >= 8) earned.push('long_current');
  if (length >= 10) earned.push('deep_recall');
  return earned;
}

export function awardVerifiedRound(
  current: FishProgress,
  cleared: number,
  nowIso: string,
  intelligence: readonly string[] = [],
): FishProgress {
  const gained = pointsForRound(cleared);
  const bestRound = Math.max(current.bestRound, cleared);
  const score = Math.min(FISH_SCORE_MAX, current.score + gained);
  return {
    score,
    bestRound,
    badges: mergeFishBadges(bestRound, [...current.badges, ...intelligence]),
    updatedAt: nowIso,
  };
}

function sessionBadges(bestRound: number, badges: readonly string[]): FishBadgeId[] {
  return mergeFishBadges(bestRound, badges);
}

export function startFishSession(input: {
  id: string;
  subjectId: string;
  bestRound: number;
  badges: readonly string[];
  nowMs: number;
  random?: () => number;
}): FishGameSession {
  const badges = sessionBadges(input.bestRound, input.badges);
  const poolBadges = playableFishForRound(input.bestRound, badges).includes(2)
    ? ['orbit_keeper']
    : badgesForRound(input.bestRound);
  const sequence = nextSequenceStep([], poolBadges, input.random ?? fishCryptoRandom);
  return {
    id: input.id,
    subjectId: input.subjectId,
    status: 'active',
    sequence,
    badges,
    expectedRound: 1,
    issuedAtMs: input.nowMs,
    startedAtMs: input.nowMs,
    sessionScore: 0,
    startBestRound: input.bestRound,
  };
}

export function verifyFishRound(input: {
  session: FishGameSession | null;
  subjectId: string;
  round: unknown;
  taps: unknown;
  nowMs: number;
  progress: FishProgress;
  gamesReachingFive?: number;
  random?: () => number;
}): FishVerifyOk | FishVerifyFail {
  const session = input.session;
  if (!session) return { ok: false, reason: 'unknown_session', session: null };
  if (session.subjectId !== input.subjectId) {
    return { ok: false, reason: 'not_owner', session };
  }
  if (session.status !== 'active') {
    return { ok: false, reason: session.status === 'expired' ? 'expired' : 'closed_session', session };
  }
  if (input.nowMs - session.startedAtMs > FISH_SESSION_MAX_MS) {
    return { ok: false, reason: 'expired', session: { ...session, status: 'expired' } };
  }

  const round = typeof input.round === 'number' ? input.round : Number(input.round);
  if (!Number.isInteger(round) || round < 1 || round > FISH_ROUND_MAX) {
    return { ok: false, reason: 'wrong_round', session };
  }
  if (round < session.expectedRound) {
    return { ok: false, reason: 'replay', session };
  }
  if (round !== session.expectedRound || session.sequence.length !== round) {
    return { ok: false, reason: 'wrong_round', session };
  }

  const taps = parseFishTaps(input.taps);
  if (!taps || taps.length !== session.sequence.length) {
    return { ok: false, reason: 'invalid_taps', session };
  }

  const elapsed = input.nowMs - session.issuedAtMs;
  if (elapsed < minRoundMs(session.sequence.length)) {
    return { ok: false, reason: 'too_fast', session: { ...session, status: 'failed' } };
  }
  if (elapsed > FISH_ROUND_MAX_MS) {
    return { ok: false, reason: 'too_slow', session: { ...session, status: 'expired' } };
  }

  for (let i = 0; i < session.sequence.length; i += 1) {
    if (taps[i] !== session.sequence[i]) {
      return { ok: false, reason: 'mismatch', session: { ...session, status: 'failed' } };
    }
  }

  const nowIso = new Date(input.nowMs).toISOString();
  const intelligence = intelligenceBadgesForClear({
    sequence: session.sequence,
    elapsedMs: elapsed,
    clearedRound: round,
  });
  const candidates = candidateBadgesForClear({
    sequence: session.sequence,
    elapsedMs: elapsed,
    clearedRound: round,
    startBestRound: session.startBestRound,
    priorScore: input.progress.score,
    gamesReachingFive: (input.gamesReachingFive ?? 0) + (session.expectedRound < 6 && round >= 5 ? 1 : 0),
  });
  const progress = awardVerifiedRound(input.progress, round, nowIso, [...intelligence, ...candidates]);
  const gained = pointsForRound(round);
  const nextBadges = progress.badges;
  const atCap = round >= FISH_ROUND_MAX;
  const poolBadges = playableFishForRound(progress.bestRound, nextBadges).includes(2)
    ? ['orbit_keeper']
    : nextBadges;
  const nextSequence = atCap
    ? null
    : nextSequenceStep(session.sequence, poolBadges, input.random ?? fishCryptoRandom);

  const nextSession: FishGameSession = atCap
    ? { ...session, status: 'closed', badges: nextBadges, sessionScore: session.sessionScore + gained }
    : {
      ...session,
      sequence: nextSequence ?? session.sequence,
      badges: nextBadges,
      expectedRound: round + 1,
      issuedAtMs: input.nowMs,
      sessionScore: session.sessionScore + gained,
    };

  return {
    ok: true,
    session: nextSession,
    progress,
    gained,
    cleared: round,
    nextSequence,
  };
}

export function failFishSession(session: FishGameSession): FishGameSession {
  return { ...session, status: session.status === 'active' ? 'failed' : session.status };
}

export function emptyProgress(): FishProgress {
  return { ...EMPTY_FISH_PROGRESS };
}

export function mergeSavedProgress(current: FishProgress, incoming: FishProgress): FishProgress {
  return mergeFishProgress(current, incoming);
}
