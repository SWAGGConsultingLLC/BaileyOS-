import { serveRestoredPage } from '@/lib/restored-pages/serve';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function GET() {
  return serveRestoredPage('/mission-control/README.md');
}
