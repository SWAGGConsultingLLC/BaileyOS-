import { handleOraclePassages } from '@/lib/signal-ark/passageRoute';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function OPTIONS(req: Request) {
  return handleOraclePassages(req);
}

export function POST(req: Request) {
  return handleOraclePassages(req);
}
