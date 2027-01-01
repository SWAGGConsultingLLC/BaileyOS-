import { handleCanonVisit } from '@/lib/canon/visit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function OPTIONS(req: Request) {
  return handleCanonVisit(req);
}

export function POST(req: Request) {
  return handleCanonVisit(req);
}
