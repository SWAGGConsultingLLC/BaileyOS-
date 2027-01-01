import { CONFIG } from '../../config';
import { loadLive, type LiveItem } from '../../data-nest/liveFeeds';
import type { NestSignal } from './types';

const EONET = 'https://eonet.gsfc.nasa.gov/api/v3/events?status=open&limit=20';

function isoNow(now: Date): string {
  return now.toISOString();
}

function liveSignal(item: LiveItem, now: Date): NestSignal {
  const source =
    item.layer === 'quakes' ? 'usgs'
      : item.layer === 'nws' || item.layer === 'observation' || item.layer === 'amber' || item.layer === 'silver' ? 'nws'
        : item.layer === 'roads' ? 'cdot'
          : item.layer === 'eonet' ? 'eonet'
            : item.layer === 'wfigs' ? 'wfigs'
              : item.sourceName.toLowerCase().replace(/[^a-z0-9]+/g, '_');
  return {
    source,
    kind: item.kind,
    occurred_at: item.issuedAt || isoNow(now),
    privacy_class: 'public_aggregate',
    region_h3: null,
    summary: `${item.title}. ${item.summary}`.slice(0, 400),
    ref: `${source}:${item.id}`,
  };
}

type EonetEvent = {
  id?: string;
  title?: string;
  description?: string | null;
  categories?: { title?: string }[];
  geometry?: { date?: string; coordinates?: unknown }[];
};

export async function loadEonet(fetchImpl: typeof fetch = fetch, now = new Date()): Promise<NestSignal[]> {
  try {
    const res = await fetchImpl(EONET, {
      headers: { Accept: 'application/json', 'User-Agent': 'BaileyOS-Nest/1.0' },
      signal: AbortSignal.timeout(12_000),
    });
    if (!res.ok) return [];
    const body = (await res.json()) as { events?: EonetEvent[] };
    const events = Array.isArray(body.events) ? body.events : [];
    return events.slice(0, 20).map((event, index) => {
      const when = event.geometry?.[0]?.date || isoNow(now);
      const category = event.categories?.[0]?.title || 'event';
      return {
        source: 'eonet',
        kind: 'natural_event',
        occurred_at: Number.isFinite(Date.parse(when)) ? new Date(when).toISOString() : isoNow(now),
        privacy_class: 'public_aggregate' as const,
        region_h3: null,
        summary: `${event.title || 'EONET event'} (${category})`.slice(0, 400),
        ref: `eonet:${event.id || index}`,
      };
    });
  } catch {
    return [];
  }
}

export async function loadLiveNestSignals(
  fetchImpl: typeof fetch = fetch,
  now = new Date(),
): Promise<NestSignal[]> {
  const origin = CONFIG.origin;
  const live = await loadLive(origin.lat, origin.lon, 80, fetchImpl).catch(() => null);
  const items = live?.items ?? [];
  const mapped = items.map((item) => liveSignal(item, now));
  if (mapped.some((row) => row.source === 'eonet')) return mapped;
  const eonet = await loadEonet(fetchImpl, now);
  return [...mapped, ...eonet];
}
