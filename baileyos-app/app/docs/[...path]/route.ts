import { restoredPageFromDocsSlug } from '@/lib/restored-pages/catalog';
import { serveRestoredPage } from '@/lib/restored-pages/serve';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function GET(_request: Request, context: { params: { path: string[] } }) {
  const restored = restoredPageFromDocsSlug(context.params.path);
  if (!restored) return new Response('Not found', { status: 404, headers: { 'x-robots-tag': 'noindex' } });
  return serveRestoredPage(restored);
}
