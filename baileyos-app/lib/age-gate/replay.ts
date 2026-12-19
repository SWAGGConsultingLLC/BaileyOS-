/**
 * Local-per-node replay protection bounded by the 72 h freshness window.
 * Presentation tokens stay on this node and expire with the freshness bound.
 */

import { FRESHNESS_MS } from './freshness';

export const REPLAY_KEY = 'baileyos_age_gate_replay_v1';

export type ReplayRecord = {
  token: string;
  seenAt: number;
  expiresAt: number;
};

function parseReplay(raw: string, now: number): ReplayRecord[] {
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((entry): entry is ReplayRecord => {
      if (!entry || typeof entry !== 'object') return false;
      const record = entry as Partial<ReplayRecord>;
      return typeof record.token === 'string'
        && record.token.length > 0
        && record.token.length <= 80
        && typeof record.seenAt === 'number'
        && typeof record.expiresAt === 'number'
        && record.expiresAt === record.seenAt + FRESHNESS_MS
        && now < record.expiresAt;
    });
  } catch {
    return [];
  }
}

export function readReplayLog(
  storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null,
  now: number,
): ReplayRecord[] {
  if (!storage) return [];
  const raw = storage.getItem(REPLAY_KEY);
  if (!raw) return [];
  const kept = parseReplay(raw, now);
  if (kept.length === 0) {
    storage.removeItem(REPLAY_KEY);
    return [];
  }
  storage.setItem(REPLAY_KEY, JSON.stringify(kept));
  return kept;
}

export function rememberPresentation(
  storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null,
  token: string,
  now: number,
): 'accepted' | 'replay' | 'rejected' {
  if (!storage) return 'rejected';
  if (!token || token.length > 80) return 'rejected';
  const current = readReplayLog(storage, now);
  if (current.some((entry) => entry.token === token)) return 'replay';
  const next = [...current, { token, seenAt: now, expiresAt: now + FRESHNESS_MS }];
  storage.setItem(REPLAY_KEY, JSON.stringify(next));
  return 'accepted';
}

export function clearReplayLog(storage: Pick<Storage, 'removeItem'> | null): void {
  storage?.removeItem(REPLAY_KEY);
}
