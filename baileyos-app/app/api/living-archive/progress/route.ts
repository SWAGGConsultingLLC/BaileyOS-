import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { OASIS_COOKIE, SUITE_COOKIE } from '@/lib/gate/policy';
import { readSuiteSession } from '@/lib/gate/session';
import {
  EMPTY_FISH_PROGRESS,
  cleanFishProgress,
  mergeFishProgress,
  progressFromRow,
} from '@/lib/rooms/fishGame';
import { admin } from '@/lib/supabaseAdmin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const PRIVATE = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' };

async function memberOf() {
  const token = cookies().get(SUITE_COOKIE)?.value ?? '';
  const marker = cookies().get('baileyos_suite_signin')?.value ?? '';
  const oasis = cookies().get(OASIS_COOKIE)?.value ?? '';
  if (!token) return null;
  const session = await readSuiteSession(token, marker);
  if (!session || oasis !== session.subject) return null;
  return session;
}

export async function GET() {
  const member = await memberOf();
  if (!member) return NextResponse.json({ error: 'Sign-in required.' }, { status: 401, headers: PRIVATE });
  try {
    const { data, error } = await admin()
      .from('living_archive_progress')
      .select('score, best_round, badges, updated_at')
      .eq('subject_id', member.subject)
      .maybeSingle();
    if (error) throw error;
    return NextResponse.json(progressFromRow(data), { headers: PRIVATE });
  } catch {
    return NextResponse.json(EMPTY_FISH_PROGRESS, { headers: PRIVATE });
  }
}

export async function POST(req: Request) {
  const member = await memberOf();
  if (!member) return NextResponse.json({ error: 'Sign-in required.' }, { status: 401, headers: PRIVATE });

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Progress could not be saved.' }, { status: 400, headers: PRIVATE });
  }
  const incoming = cleanFishProgress((body && typeof body === 'object') ? body as Record<string, unknown> : {});
  if (!incoming) {
    return NextResponse.json({ error: 'Progress could not be saved.' }, { status: 400, headers: PRIVATE });
  }

  try {
    const currentRead = await admin()
      .from('living_archive_progress')
      .select('score, best_round, badges, updated_at')
      .eq('subject_id', member.subject)
      .maybeSingle();
    if (currentRead.error) throw currentRead.error;
    const merged = mergeFishProgress(progressFromRow(currentRead.data), incoming);
    const updatedAt = new Date().toISOString();
    const { error } = await admin().from('living_archive_progress').upsert({
      subject_id: member.subject,
      score: merged.score,
      best_round: merged.bestRound,
      badges: merged.badges,
      updated_at: updatedAt,
    }, { onConflict: 'subject_id' });
    if (error) throw error;
    return NextResponse.json({ ...merged, updatedAt }, { headers: PRIVATE });
  } catch {
    return NextResponse.json({ error: 'Progress could not be saved.' }, { status: 503, headers: PRIVATE });
  }
}
