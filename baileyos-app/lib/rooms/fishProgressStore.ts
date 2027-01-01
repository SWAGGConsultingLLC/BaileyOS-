import { admin } from '@/lib/supabaseAdmin';
import {
  EMPTY_FISH_PROGRESS,
  progressFromRow,
  type FishBadgeId,
  type FishProgress,
} from '@/lib/rooms/fishGame';
import type { FishGameSession, FishRejectLog } from '@/lib/rooms/fishVerify';

export type FishProgressStore = {
  readProgress: (subjectId: string) => Promise<FishProgress>;
  writeProgress: (subjectId: string, progress: FishProgress) => Promise<void>;
  closeActiveSessions: (subjectId: string) => Promise<void>;
  insertSession: (session: FishGameSession) => Promise<void>;
  readSession: (sessionId: string) => Promise<FishGameSession | null>;
  updateSession: (session: FishGameSession) => Promise<void>;
  countGamesReachingRound: (subjectId: string, round: number) => Promise<number>;
  logReject: (entry: FishRejectLog) => Promise<void>;
};

function sessionFromRow(row: {
  id?: unknown;
  subject_id?: unknown;
  status?: unknown;
  sequence?: unknown;
  badges?: unknown;
  expected_round?: unknown;
  issued_at?: unknown;
  started_at?: unknown;
  session_score?: unknown;
  start_best_round?: unknown;
} | null): FishGameSession | null {
  if (!row || typeof row.id !== 'string' || typeof row.subject_id !== 'string') return null;
  const status = row.status;
  if (status !== 'active' && status !== 'failed' && status !== 'expired' && status !== 'closed') return null;
  const sequence = Array.isArray(row.sequence) ? row.sequence.map(Number) : [];
  const badges = Array.isArray(row.badges) ? row.badges.filter((badge): badge is FishBadgeId => typeof badge === 'string') as FishBadgeId[] : [];
  const expectedRound = Number(row.expected_round);
  const issuedAtMs = Date.parse(String(row.issued_at ?? ''));
  const startedAtMs = Date.parse(String(row.started_at ?? ''));
  const sessionScore = Number(row.session_score);
  if (!Number.isInteger(expectedRound) || !Number.isFinite(issuedAtMs) || !Number.isFinite(startedAtMs)) return null;
  return {
    id: row.id,
    subjectId: row.subject_id,
    status,
    sequence,
    badges,
    expectedRound,
    issuedAtMs,
    startedAtMs,
    sessionScore: Number.isInteger(sessionScore) ? sessionScore : 0,
    startBestRound: Number.isInteger(Number(row.start_best_round)) ? Number(row.start_best_round) : 0,
  };
}

export function supabaseFishStore(): FishProgressStore {
  return {
    async readProgress(subjectId) {
      const { data, error } = await admin()
        .from('living_archive_progress')
        .select('score, best_round, badges, updated_at')
        .eq('subject_id', subjectId)
        .maybeSingle();
      if (error) throw error;
      return progressFromRow(data);
    },
    async writeProgress(subjectId, progress) {
      const { error } = await admin().from('living_archive_progress').upsert({
        subject_id: subjectId,
        score: progress.score,
        best_round: progress.bestRound,
        badges: progress.badges,
        updated_at: progress.updatedAt ?? new Date().toISOString(),
      }, { onConflict: 'subject_id' });
      if (error) throw error;
    },
    async closeActiveSessions(subjectId) {
      const { error } = await admin()
        .from('living_archive_game_sessions')
        .update({ status: 'closed', updated_at: new Date().toISOString() })
        .eq('subject_id', subjectId)
        .eq('status', 'active');
      if (error) throw error;
    },
    async insertSession(session) {
      const { error } = await admin().from('living_archive_game_sessions').insert({
        id: session.id,
        subject_id: session.subjectId,
        status: session.status,
        sequence: session.sequence,
        badges: session.badges,
        expected_round: session.expectedRound,
        issued_at: new Date(session.issuedAtMs).toISOString(),
        started_at: new Date(session.startedAtMs).toISOString(),
        session_score: session.sessionScore,
        start_best_round: session.startBestRound,
        updated_at: new Date().toISOString(),
      });
      if (error) throw error;
    },
    async readSession(sessionId) {
      const { data, error } = await admin()
        .from('living_archive_game_sessions')
        .select('id, subject_id, status, sequence, badges, expected_round, issued_at, started_at, session_score, start_best_round')
        .eq('id', sessionId)
        .maybeSingle();
      if (error) throw error;
      return sessionFromRow(data);
    },
    async updateSession(session) {
      const { error } = await admin().from('living_archive_game_sessions').update({
        status: session.status,
        sequence: session.sequence,
        badges: session.badges,
        expected_round: session.expectedRound,
        issued_at: new Date(session.issuedAtMs).toISOString(),
        session_score: session.sessionScore,
        updated_at: new Date().toISOString(),
      }).eq('id', session.id);
      if (error) throw error;
    },
    async countGamesReachingRound(subjectId, round) {
      const { count, error } = await admin()
        .from('living_archive_game_sessions')
        .select('id', { count: 'exact', head: true })
        .eq('subject_id', subjectId)
        .gte('expected_round', round + 1);
      if (error) throw error;
      return count ?? 0;
    },
    async logReject(entry) {
      const { error } = await admin().from('living_archive_game_rejects').insert({
        subject_id: entry.subjectId,
        session_id: entry.sessionId,
        reason: entry.reason,
        round: entry.round,
      });
      if (error) throw error;
    },
  };
}

export function emptyFishProgress(): FishProgress {
  return { ...EMPTY_FISH_PROGRESS };
}
