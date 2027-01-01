import { handleCanonTotal } from '@/lib/canon/visit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function OPTIONS(req: Request) {
  return handleCanonTotal(req);
}

export function GET(req: Request) {
  return handleCanonTotal(req);
}
