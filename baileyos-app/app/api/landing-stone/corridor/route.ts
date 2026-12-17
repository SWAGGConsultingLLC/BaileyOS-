import { corridorReport } from '@/lib/landing-stone/corridor';
import { listRulingBodies } from '@/lib/data-nest/rulings';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const log = await listRulingBodies();
  return Response.json(corridorReport(log), {
    headers: { 'Cache-Control': 'no-store' },
  });
}
