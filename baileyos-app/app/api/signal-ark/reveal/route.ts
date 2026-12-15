import { readArchiveLink, readLayerSettings } from '@/lib/signal-ark/layers';
import { loadInquiryIndex } from '@/lib/signal-ark/indexStore';
import { parseDepth, revealAtDepth } from '@/lib/signal-ark/reveal';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const depth = parseDepth(new URL(req.url).searchParams.get('depth'));
  try {
    const layers = await readLayerSettings();
    const reveal = revealAtDepth(loadInquiryIndex(), depth, layers.layers);
    reveal.archive = await readArchiveLink();
    return Response.json(reveal, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return Response.json({ error: 'The canon evidence could not be read.' }, { status: 500, headers: { 'Cache-Control': 'no-store' } });
  }
}
