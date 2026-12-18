import { readPublicQuestion } from '@/lib/brew/catalog';
import { readVerification } from '@/lib/brew/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(_req: Request, context: { params: { id: string } }) {
  try {
    const question = await readPublicQuestion(context.params.id);
    if (!question) return Response.json({ error: 'That question is not on record.' }, { status: 404, headers: { 'Cache-Control': 'no-store' } });
    return Response.json(await readVerification(question.id), { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return Response.json({ error: 'The vote log could not be read.' }, { status: 500, headers: { 'Cache-Control': 'no-store' } });
  }
}
