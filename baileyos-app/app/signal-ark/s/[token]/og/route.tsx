import { ImageResponse } from 'next/og';
import { decodeSharedSearchToken } from '@/lib/signal-ark/share';
import { SharedSearchOgCard } from '@/lib/signal-ark/searchOg';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function GET(_req: Request, context: { params: { token: string } }) {
  const search = decodeSharedSearchToken(context.params.token);
  if (!search) {
    return new Response('This shared search could not be read.', {
      status: 404,
      headers: {
        'content-type': 'text/plain; charset=utf-8',
        'cache-control': 'no-store',
        'x-robots-tag': 'noindex, follow',
      },
    });
  }
  return new ImageResponse(<SharedSearchOgCard search={search} />, {
    width: 1200,
    height: 630,
    headers: {
      'cache-control': 'public, max-age=3600',
      'x-robots-tag': 'noindex, follow',
    },
  });
}
