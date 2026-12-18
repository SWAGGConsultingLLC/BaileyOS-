import { readPublicQuestion } from '@/lib/brew/catalog';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(_req: Request, context: { params: { id: string } }) {
  try {
    const question = await readPublicQuestion(context.params.id);
    if (!question) return Response.json({ error: 'That question is not on record.' }, { status: 404, headers: { 'Cache-Control': 'no-store' } });
    return Response.json(question, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return Response.json({ error: 'The tally could not be read.' }, { status: 500, headers: { 'Cache-Control': 'no-store' } });
  }
}
