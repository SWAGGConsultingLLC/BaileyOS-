import { NextResponse } from 'next/server';
import { moonDayUnlocked } from '@/lib/moon/cycle';
import { readMoonMember } from '@/lib/moon/member';
import { maskFromDays, moonProgressCookieHeader, signMoonProgress } from '@/lib/moon/progress';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const PRIVATE = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' };

export async function POST(req: Request) {
  const member = await readMoonMember();
  if (!member) return NextResponse.json({ error: 'Sign-in required.' }, { status: 401, headers: PRIVATE });

  let day = 0;
  try {
    const body = await req.json() as { day?: unknown };
    day = typeof body.day === 'number' ? body.day : Number(body.day);
  } catch {
    return NextResponse.json({ error: 'Choose a day.' }, { status: 400, headers: PRIVATE });
  }
  if (!Number.isInteger(day) || day < 1 || day > 28) {
    return NextResponse.json({ error: 'Choose a day from 1 to 28.' }, { status: 400, headers: PRIVATE });
  }
  if (!moonDayUnlocked(day)) {
    return NextResponse.json({ error: 'That day is still closed.' }, { status: 409, headers: PRIVATE });
  }

  const nextDays = new Set(member.progress.days);
  nextDays.add(day);
  const signed = await signMoonProgress(member.subject, maskFromDays(nextDays));
  if (!signed) {
    return NextResponse.json({ error: 'Progress could not be saved on this visit.' }, { status: 503, headers: PRIVATE });
  }

  const res = NextResponse.json({
    ok: true,
    days: [...nextDays].sort((a, b) => a - b),
    badge: nextDays.size === 28,
  }, { headers: PRIVATE });
  res.cookies.set(moonProgressCookieHeader(signed));
  return res;
}
