import { sharedSearchDocument } from '@/lib/signal-ark/share';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function GET(_req: Request, context: { params: { token: string } }) {
  const html = sharedSearchDocument(context.params.token);
  if (!html) {
    return new Response('This shared search could not be read.', {
      status: 404,
      headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' },
    });
  }
  return new Response(html, {
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
      'x-robots-tag': 'noindex, follow',
    },
  });
}
