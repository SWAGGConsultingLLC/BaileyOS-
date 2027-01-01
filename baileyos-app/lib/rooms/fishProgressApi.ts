import { NextResponse } from 'next/server';
import { EMPTY_FISH_PROGRESS } from '@/lib/rooms/fishGame';
import type { FishProgressStore } from '@/lib/rooms/fishProgressStore';
import {
  clientPostedScore,
  failFishSession,
  startFishSession,
  verifyFishRound,
  type FishRejectReason,
} from '@/lib/rooms/fishVerify';

const PRIVATE = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' };

export type FishMember = { subject: string } | null;

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: PRIVATE });
}

async function reject(
  store: FishProgressStore,
  member: FishMember,
  reason: FishRejectReason,
  sessionId: string | null,
  round: number | null,
) {
  try {
    await store.logReject({
      subjectId: member?.subject ?? null,
      sessionId,
      reason,
      round,
    });
  } catch {
    /* keep the rejection even if the evidence write fails */
  }
}

export async function handleFishProgressGet(member: FishMember, store: FishProgressStore) {
  if (!member) return json({ error: 'Sign-in required.' }, 401);
  try {
    const progress = await store.readProgress(member.subject);
    return json(progress);
  } catch {
    return json(EMPTY_FISH_PROGRESS);
  }
}

export async function handleFishProgressPost(member: FishMember, body: unknown, store: FishProgressStore) {
  if (!member) return json({ error: 'Sign-in required.' }, 401);
  await reject(store, member, 'fake_score', null, null);
  if (clientPostedScore(body) || body != null) {
    return json({ error: 'Scores are saved only after a verified game.' }, 400);
  }
  return json({ error: 'Scores are saved only after a verified game.' }, 400);
}

export async function handleFishGameStart(member: FishMember, store: FishProgressStore, nowMs = Date.now()) {
  if (!member) return json({ error: 'Sign-in required.' }, 401);
  try {
    const progress = await store.readProgress(member.subject);
    await store.closeActiveSessions(member.subject);
    const session = startFishSession({
      id: crypto.randomUUID(),
      subjectId: member.subject,
      bestRound: progress.bestRound,
      badges: progress.badges,
      nowMs,
    });
    await store.insertSession(session);
    return json({
      sessionId: session.id,
      round: session.expectedRound,
      sequence: session.sequence,
    });
  } catch {
    return json({ error: 'The game could not start.' }, 503);
  }
}

export async function handleFishGameRound(
  member: FishMember,
  body: unknown,
  store: FishProgressStore,
  nowMs = Date.now(),
) {
  if (!member) return json({ error: 'Sign-in required.' }, 401);
  const row = body && typeof body === 'object' ? body as Record<string, unknown> : {};
  if (clientPostedScore(row)) {
    await reject(store, member, 'fake_score', typeof row.sessionId === 'string' ? row.sessionId : null, null);
    return json({ error: 'Scores are saved only after a verified game.' }, 400);
  }
  const sessionId = typeof row.sessionId === 'string' ? row.sessionId : '';
  const round = typeof row.round === 'number' ? row.round : Number(row.round);
  try {
    const session = sessionId ? await store.readSession(sessionId) : null;
    const progress = await store.readProgress(member.subject);
    const gamesReachingFive = await store.countGamesReachingRound(member.subject, 5);
    const result = verifyFishRound({
      session,
      subjectId: member.subject,
      round: row.round,
      taps: row.taps,
      nowMs,
      progress,
      gamesReachingFive,
    });
    if (!result.ok) {
      if (result.session) await store.updateSession(result.session);
      await reject(
        store,
        member,
        result.reason,
        sessionId || null,
        Number.isInteger(round) ? round : null,
      );
      return json({ error: 'This round could not be verified.', reason: result.reason }, 400);
    }
    await store.updateSession(result.session);
    await store.writeProgress(member.subject, result.progress);
    return json({
      progress: result.progress,
      sessionId: result.session.id,
      round: result.session.expectedRound,
      sequence: result.nextSequence,
      gained: result.gained,
      cleared: result.cleared,
    });
  } catch {
    return json({ error: 'This round could not be saved.' }, 503);
  }
}

export async function handleFishGameMiss(
  member: FishMember,
  body: unknown,
  store: FishProgressStore,
) {
  if (!member) return json({ error: 'Sign-in required.' }, 401);
  const row = body && typeof body === 'object' ? body as Record<string, unknown> : {};
  const sessionId = typeof row.sessionId === 'string' ? row.sessionId : '';
  try {
    const session = sessionId ? await store.readSession(sessionId) : null;
    if (!session || session.subjectId !== member.subject) {
      await reject(store, member, session ? 'not_owner' : 'unknown_session', sessionId || null, null);
      return json({ error: 'This round could not be verified.' }, 400);
    }
    if (session.status === 'active') {
      await store.updateSession(failFishSession(session));
      await reject(store, member, 'mismatch', session.id, session.expectedRound);
    }
    return json({ ok: true });
  } catch {
    return json({ error: 'This round could not be saved.' }, 503);
  }
}
