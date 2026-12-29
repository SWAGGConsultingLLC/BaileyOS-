import { voteOption } from '@/lib/brew/question001';
import { readPublicQuestion } from '@/lib/brew/catalog';
import { choiceLabel } from '@/lib/brew/questions';
import { QuestionClosedError, readOwnVote, recordVote, subjectIsVerified } from '@/lib/brew/store';
import { acceptSuiteSession } from '@/lib/suite/accept';
import { markerFromCookieHeader } from '@/lib/suite/marker';
import { suiteConfig } from '@/lib/suite/verify';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function verifiedSubject(req: Request): Promise<{ ok: true; subject: string } | { ok: false; status: 401 }> {
  const config = suiteConfig();
  const header = req.headers.get('authorization') || '';
  const token = header.replace(/^Bearer\s+/i, '').trim();
  if (!config || !token) return { ok: false, status: 401 };
  const decision = await acceptSuiteSession(token, config, markerFromCookieHeader(req.headers.get('cookie')));
  if (!decision.ok) return { ok: false, status: 401 };
  try {
    if (!await subjectIsVerified(decision.subject)) return { ok: false, status: 401 };
  } catch {
    return { ok: false, status: 401 };
  }
  return { ok: true, subject: decision.subject };
}

async function publicQuestion(id: string): Promise<Awaited<ReturnType<typeof readPublicQuestion>> | Response> {
  try {
    return await readPublicQuestion(id);
  } catch {
    return Response.json({ error: 'The vote could not be read.' }, { status: 500 });
  }
}

export async function GET(req: Request, context: { params: { id: string } }) {
  const question = await publicQuestion(context.params.id);
  if (question instanceof Response) return question;
  if (!question) return Response.json({ error: 'That question is not on record.' }, { status: 404 });
  const who = await verifiedSubject(req);
  if (!who.ok) return Response.json({ error: 'Sign in required.' }, { status: 401 });
  try {
    const option = await readOwnVote(who.subject, question.id);
    return Response.json({ question: question.id, option, label: option ? choiceLabel(question.options, option) : null });
  } catch {
    return Response.json({ error: 'The vote could not be read.' }, { status: 500 });
  }
}

export async function POST(req: Request, context: { params: { id: string } }) {
  const question = await publicQuestion(context.params.id);
  if (question instanceof Response) return question;
  if (!question) return Response.json({ error: 'That question is not on record.' }, { status: 404 });
  const who = await verifiedSubject(req);
  if (!who.ok) return Response.json({ error: 'Sign in required.' }, { status: 401 });
  const body = await req.json().catch(() => null);
  const option = voteOption(body && typeof body === 'object' ? (body as { option?: unknown }).option : null);
  if (!option) return Response.json({ error: 'Choose A, B, or C.' }, { status: 400 });
  try {
    const saved = await recordVote(who.subject, option, question.id);
    return Response.json({
      question: question.id,
      recorded: true,
      option: saved.option,
      label: choiceLabel(question.options, saved.option),
      already: saved.already,
    });
  } catch (err) {
    if (err instanceof QuestionClosedError) {
      return Response.json(
        { error: err.message, closed: true, closes_at: err.closesAt },
        { status: 409 },
      );
    }
    return Response.json({ error: 'The vote could not be recorded.' }, { status: 500 });
  }
}
