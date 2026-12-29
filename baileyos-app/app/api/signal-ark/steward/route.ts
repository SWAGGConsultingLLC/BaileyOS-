import { stewardDepthAccess } from '@/lib/signal-ark/access';
import { loadInquiryIndex } from '@/lib/signal-ark/indexStore';
import { cleanLayerInput, MIGRATION_FILE, NOT_CONNECTED_NOTE, readArchiveLink, readLayerSettings, writeLayerSettings } from '@/lib/signal-ark/layers';
import { DEPTH_PLACE, revealAtDepth } from '@/lib/signal-ark/reveal';
import { readStewardGrant } from '@/lib/steward/store';
import { acceptSuiteSession } from '@/lib/suite/accept';
import { markerFromCookieHeader } from '@/lib/suite/marker';
import { suiteConfig } from '@/lib/suite/verify';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const NO_STORE = { 'Cache-Control': 'no-store' };

function tokenOf(req: Request): string {
  return (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '').trim();
}

async function stewardSubject(req: Request): Promise<{ status: 401 | 403 | 500; error: string } | { ok: true }> {
  const config = suiteConfig();
  const token = tokenOf(req);
  if (!config || !token) return { status: 401, error: 'Sign in required.' };
  const decision = await acceptSuiteSession(token, config, markerFromCookieHeader(req.headers.get('cookie')));
  if (!decision.ok) return { status: 401, error: 'Sign in required.' };
  try {
    const grant = await readStewardGrant(decision.subject);
    const access = stewardDepthAccess(decision.subject, grant);
    if (!access.ok) return { status: access.status, error: access.error };
    return { ok: true };
  } catch {
    return { status: 500, error: 'The panel could not be read.' };
  }
}

function panelBody(layers: Awaited<ReturnType<typeof readLayerSettings>>, archive: Awaited<ReturnType<typeof readArchiveLink>>, notice: string | null) {
  const reveal = revealAtDepth(loadInquiryIndex(), 'tied', layers.layers);
  reveal.archive = archive;
  return {
    connected: layers.connected,
    migration: MIGRATION_FILE,
    notice,
    places: DEPTH_PLACE,
    layers: layers.layers,
    inquiries: reveal.inquiries,
    ties: reveal.ties,
    archive: reveal.archive,
    retention: 'Nothing on this panel is written unless the layer table is connected. A future layer log stores no name, address, or subject, and rows older than 28 days are removed.',
  };
}

export async function GET(req: Request) {
  const who = await stewardSubject(req);
  if ('error' in who) return Response.json({ error: who.error }, { status: who.status, headers: NO_STORE });
  try {
    const layers = await readLayerSettings();
    const archive = await readArchiveLink();
    const notice = layers.connected ? null : NOT_CONNECTED_NOTE;
    return Response.json(panelBody(layers, archive, notice), { headers: NO_STORE });
  } catch {
    return Response.json({ error: 'The panel could not be read.' }, { status: 500, headers: NO_STORE });
  }
}

export async function POST(req: Request) {
  const who = await stewardSubject(req);
  if ('error' in who) return Response.json({ error: who.error }, { status: who.status, headers: NO_STORE });
  const body = await req.json().catch(() => null);
  const layers = cleanLayerInput(body);
  if (!layers) return Response.json({ error: 'The layer settings were not accepted.' }, { status: 400, headers: NO_STORE });
  const written = await writeLayerSettings(layers);
  const archive = await readArchiveLink();
  const current = written.saved ? { connected: true, layers } : await readLayerSettings();
  return Response.json({
    ...panelBody(current, archive, written.note),
    saved: written.saved,
    connected: written.connected && current.connected,
  }, { status: written.saved ? 200 : 409, headers: NO_STORE });
}
