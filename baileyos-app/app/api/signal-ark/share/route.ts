import { handleShareVisit } from '@/lib/signal-ark/shareVisit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function OPTIONS(req: Request) {
  return handleShareVisit(req);
}

export function POST(req: Request) {
  return handleShareVisit(req);
}
