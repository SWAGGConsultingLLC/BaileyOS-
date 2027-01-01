import { handleGateEvent } from '@/lib/gate/event';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function OPTIONS(req: Request) {
  return handleGateEvent(req);
}

export function POST(req: Request) {
  return handleGateEvent(req);
}
