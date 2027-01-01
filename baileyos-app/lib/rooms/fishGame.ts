/**
 * Living Archive fish game.
 * Simon-style growing sequence of the original orbit fish.
 * Original sync tap order is blue, gold, then green.
 * Badges are recognition. No cash, no prizes.
 * Signed-out play is free and stores nothing.
 */

export const FISH_COLORS = {
  blue: { id: 0, label: 'APPROACHING', rgb: [0, 180, 255] as const },
  gold: { id: 1, label: 'CAUGHT', rgb: [201, 148, 58] as const },
  purple: { id: 2, label: 'TANGLED', rgb: [180, 0, 255] as const },
  green: { id: 3, label: 'RELEASED', rgb: [0, 200, 100] as const },
} as const;

export const BASE_SEQUENCE_FISH = [0, 1, 3] as const;
export const UNLOCK_FISH = 2;

export const FISH_PROGRESS_BADGES = [
  { id: 'first_sync', track: 'progress', round: 3, title: 'First Sync', unlock: 'Gear glow' },
  { id: 'orbit_keeper', track: 'progress', round: 5, title: 'Orbit Keeper', unlock: 'Purple fish' },
  { id: 'archive_pulse', track: 'progress', round: 8, title: 'Archive Pulse', unlock: 'Brighter trails' },
  { id: 'gold_gear', track: 'progress', round: 12, title: 'Gold Gear', unlock: 'Gold orbit ring' },
] as const;

export const FISH_INTELLIGENCE_BADGES = [
  {
    id: 'steady_hands',
    track: 'intelligence',
    title: 'Steady Hands',
    unlock: 'Clear a verified round of 6 or longer',
  },
  {
    id: 'swift_recall',
    track: 'intelligence',
    title: 'Swift Recall',
    unlock: 'Clear a verified round of 4 or longer in fast accurate time',
  },
  {
    id: 'purple_current',
    track: 'intelligence',
    title: 'Purple Current',
    unlock: 'Clear a verified round whose sequence includes the purple fish',
  },
  {
    id: 'long_current',
    track: 'intelligence',
    title: 'Long Current',
    unlock: 'Clear 8 verified rounds in one game with no miss',
  },
  {
    id: 'deep_recall',
    track: 'intelligence',
    title: 'Deep Recall',
    unlock: 'Clear a verified round of 10 or longer',
  },
] as const;

export const FISH_BADGES = FISH_PROGRESS_BADGES;

/** Reviewer candidates. Not approved. Leave enabled false until the owner says yes. */
export const FISH_CANDIDATE_BADGES = [
  {
    id: 'zero_drift',
    track: 'intelligence',
    title: 'Zero Drift',
    unlock: 'Reach round 6 or longer with zero mistaps in that game',
    enabled: false,
  },
  {
    id: 'comeback',
    track: 'intelligence',
    title: 'Comeback',
    unlock: 'Beat the prior verified best round by 2 or more in the same game',
    enabled: false,
  },
  {
    id: 'fast_current',
    track: 'intelligence',
    title: 'Fast Current',
    unlock: 'Clear round 5 or longer with the server-bounded tap window at most 1.5 seconds per tap',
    enabled: false,
  },
  {
    id: 'deep_water',
    track: 'progress',
    title: 'Deep Water',
    unlock: 'Reach round 15',
    enabled: false,
  },
  {
    id: 'steady_orbit',
    track: 'progress',
    title: 'Steady Orbit',
    unlock: 'Finish three verified games that each reach round 5 or longer',
    enabled: false,
  },
  {
    id: 'first_light',
    track: 'progress',
    title: 'First Light',
    unlock: 'Complete a first verified game',
    enabled: false,
  },
] as const;

export type FishProgressBadgeId = (typeof FISH_PROGRESS_BADGES)[number]['id'];
export type FishIntelligenceBadgeId = (typeof FISH_INTELLIGENCE_BADGES)[number]['id'];
export type FishCandidateBadgeId = (typeof FISH_CANDIDATE_BADGES)[number]['id'];
export type FishBadgeId = FishProgressBadgeId | FishIntelligenceBadgeId | FishCandidateBadgeId;

export type FishProgress = {
  score: number;
  bestRound: number;
  badges: FishBadgeId[];
  updatedAt: string | null;
};

export const EMPTY_FISH_PROGRESS: FishProgress = {
  score: 0,
  bestRound: 0,
  badges: [],
  updatedAt: null,
};

export const PRIZE_NOTE = 'Badges are recognition. No cash, no prizes.';

/** Server and client sanity caps. A Simon round past 200 is not a real session. */
export const FISH_SCORE_MAX = 1_000_000;
export const FISH_ROUND_MAX = 200;
export const FISH_LOCAL_KEY = 'baileyos_fish_best';
export const FISH_SIGN_IN_NOTE = 'Sign in to save your score and earn badges.';
export const FISH_PUBLIC_PATH = '/fish';
export const FISH_HIT_MIN_CSS_PX = 28;
export const FISH_DRAW_SCALE = 0.12;
export const FISH_GLOW_SCALE = 0.17;
export const FISH_ORBIT_SPEED = 0.013;
export const FISH_ORBIT_SPEED_TURN = 0.01;
export const FISH_FLASH_MS = 620;
export const FISH_FAST_TAP_MS = 600;

export const FISH_HOW_TO_PLAY = [
  'Tap Start.',
  'Watch the fish light up in order.',
  'Tap them back in the same order. Each round adds one.',
] as const;

export const FISH_ALL_BADGE_IDS = [
  ...FISH_PROGRESS_BADGES.map(badge => badge.id),
  ...FISH_INTELLIGENCE_BADGES.map(badge => badge.id),
  ...FISH_CANDIDATE_BADGES.map(badge => badge.id),
] as const;

const BADGE_IDS = new Set<string>(FISH_ALL_BADGE_IDS);
const PROGRESS_BADGE_IDS = new Set<string>(FISH_PROGRESS_BADGES.map(badge => badge.id));
const INTELLIGENCE_BADGE_IDS = new Set<string>(FISH_INTELLIGENCE_BADGES.map(badge => badge.id));
const CANDIDATE_BADGE_IDS = new Set<string>(FISH_CANDIDATE_BADGES.map(badge => badge.id));

export function isFishBadgeId(value: unknown): value is FishBadgeId {
  return typeof value === 'string' && BADGE_IDS.has(value);
}

export function isFishProgressBadgeId(value: unknown): value is FishProgressBadgeId {
  return typeof value === 'string' && PROGRESS_BADGE_IDS.has(value);
}

export function isFishIntelligenceBadgeId(value: unknown): value is FishIntelligenceBadgeId {
  return typeof value === 'string' && INTELLIGENCE_BADGE_IDS.has(value);
}

export function isFishCandidateBadgeId(value: unknown): value is FishCandidateBadgeId {
  return typeof value === 'string' && CANDIDATE_BADGE_IDS.has(value);
}

export function fishCandidateEnabled(id: FishCandidateBadgeId): boolean {
  return FISH_CANDIDATE_BADGES.some(badge => badge.id === id && badge.enabled);
}

export function pointsForRound(round: number): number {
  if (!Number.isInteger(round) || round < 1) return 0;
  return round * 10;
}

export function badgesForRound(bestRound: number): FishProgressBadgeId[] {
  return FISH_PROGRESS_BADGES.filter(badge => bestRound >= badge.round).map(badge => badge.id);
}

export function orderedFishBadges(badges: readonly string[]): FishBadgeId[] {
  const have = new Set(badges.filter(isFishBadgeId));
  return FISH_ALL_BADGE_IDS.filter(id => have.has(id));
}

export function mergeFishBadges(bestRound: number, held: readonly string[]): FishBadgeId[] {
  return orderedFishBadges([
    ...badgesForRound(bestRound),
    ...held.filter(badge => isFishIntelligenceBadgeId(badge) || isFishCandidateBadgeId(badge)),
  ]);
}

export function visualUnlocks(badges: readonly string[]) {
  return {
    gearGlow: badges.includes('first_sync'),
    purpleFish: badges.includes('orbit_keeper'),
    brightTrails: badges.includes('archive_pulse'),
    goldRing: badges.includes('gold_gear'),
  };
}

export function playableFish(badges: readonly string[]): number[] {
  const fish: number[] = [...BASE_SEQUENCE_FISH];
  if (visualUnlocks(badges).purpleFish) fish.push(UNLOCK_FISH);
  return fish;
}

export function playableFishForRound(bestRound: number, badges: readonly string[]): number[] {
  if (bestRound >= 5 || badges.includes('orbit_keeper')) return playableFish(['orbit_keeper']);
  return playableFish(badges);
}

export function nextSequenceStep(sequence: readonly number[], badges: readonly string[], random = Math.random): number[] {
  const pool = playableFish(badges);
  const pick = pool[Math.floor(random() * pool.length)] ?? pool[0];
  return [...sequence, pick];
}

export function cleanFishProgress(input: {
  score?: unknown;
  bestRound?: unknown;
  badges?: unknown;
}): FishProgress | null {
  const score = typeof input.score === 'number' ? input.score : Number(input.score);
  const bestRound = typeof input.bestRound === 'number' ? input.bestRound : Number(input.bestRound);
  if (!Number.isInteger(score) || score < 0 || score > FISH_SCORE_MAX) return null;
  if (!Number.isInteger(bestRound) || bestRound < 0 || bestRound > FISH_ROUND_MAX) return null;
  if (bestRound === 0 && score !== 0) return null;
  if (bestRound > 0 && score < pointsForRound(bestRound)) return null;
  const badges = Array.isArray(input.badges) ? input.badges.filter(isFishBadgeId) : [];
  const earnedProgress = badgesForRound(bestRound);
  if (badges.some(badge => isFishProgressBadgeId(badge) && !earnedProgress.includes(badge))) return null;
  return {
    score,
    bestRound,
    badges: mergeFishBadges(bestRound, badges),
    updatedAt: null,
  };
}

export function fishProgressSaveAllowed(signedIn: boolean): boolean {
  return signedIn === true;
}

export function orbitSpeed(playerTurn: boolean): number {
  return playerTurn ? FISH_ORBIT_SPEED_TURN : FISH_ORBIT_SPEED;
}

export function fishHitRadius(canvasWidth: number, cssWidth: number): number {
  const width = Number.isFinite(canvasWidth) && canvasWidth > 0 ? canvasWidth : 1;
  const css = Number.isFinite(cssWidth) && cssWidth > 0 ? cssWidth : width;
  const scale = width / css;
  return Math.max(FISH_HIT_MIN_CSS_PX * scale, width * 0.12);
}

export function tapCounterLabel(input: { accepting: boolean; tapped: number; length: number }): string | null {
  if (!input.accepting || input.length < 1) return null;
  const next = Math.min(input.tapped + 1, input.length);
  return `Tap ${next} of ${input.length}`;
}

export function forgetLocalFishProgress(): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.removeItem(FISH_LOCAL_KEY);
  } catch {
    /* signed-out play stores nothing */
  }
}

export function mergeFishProgress(current: FishProgress, incoming: FishProgress): FishProgress {
  const bestRound = Math.max(current.bestRound, incoming.bestRound);
  const score = Math.max(current.score, incoming.score);
  return {
    score,
    bestRound,
    badges: mergeFishBadges(bestRound, [...current.badges, ...incoming.badges]),
    updatedAt: incoming.updatedAt ?? current.updatedAt,
  };
}

export function progressFromRow(row: {
  score?: unknown;
  best_round?: unknown;
  badges?: unknown;
  updated_at?: unknown;
} | null): FishProgress {
  if (!row) return { ...EMPTY_FISH_PROGRESS };
  const cleaned = cleanFishProgress({
    score: row.score,
    bestRound: row.best_round,
    badges: row.badges,
  });
  if (!cleaned) return { ...EMPTY_FISH_PROGRESS };
  return {
    ...cleaned,
    updatedAt: typeof row.updated_at === 'string' ? row.updated_at : null,
  };
}
