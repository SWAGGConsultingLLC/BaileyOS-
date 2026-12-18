import { readActiveBrewQuestion } from '@/lib/brew/catalog';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    return Response.json(await readActiveBrewQuestion(), { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return Response.json({ error: 'The question could not be read.' }, { status: 500 });
  }
}
