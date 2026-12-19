'use client';

import dynamic from 'next/dynamic';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { detectOperatingMode, readConnectionHint } from '@/lib/drone/continuity';
import {
  GRAND_JUNCTION,
  GRAND_JUNCTION_VIEW,
  cellsFromLiveData,
  emptyLiveMessage,
  hexFeatureCollection,
  type LivePoint,
  type PlacementNeighborhood,
} from '@/lib/ui-view/hexGrid';
import { continuityBadge, hudSeats, lightLamp, type SlotStatus } from '@/lib/ui-view/hud';

const CompassMap = dynamic(() => import('./CompassMap'), { ssr: false });

type Lights = {
  consensus?: { state?: string };
  feed_health?: { state?: string };
  chain_integrity?: { state?: string };
};

export function CompassCockpit({
  token,
  onClose,
  embedded = false,
}: {
  token?: string | null;
  onClose?: () => void;
  embedded?: boolean;
}) {
  const [bearing, setBearing] = useState(0);
  const [resetNorthKey, setResetNorthKey] = useState(0);
  const [points, setPoints] = useState<LivePoint[]>([]);
  const [neighborhoods, setNeighborhoods] = useState<PlacementNeighborhood[]>([]);
  const [feedsLoaded, setFeedsLoaded] = useState(false);
  const [placementsLoaded, setPlacementsLoaded] = useState(false);
  const [feedNote, setFeedNote] = useState('Waiting for live feeds.');
  const [slots, setSlots] = useState<SlotStatus[]>([]);
  const [lights, setLights] = useState<Lights | null>(null);
  const [steward, setSteward] = useState({ signedIn: Boolean(token), steward: false });
  const [mode, setMode] = useState('online');

  const loadLive = useCallback(async () => {
    const view = GRAND_JUNCTION_VIEW;
    const placeQuery = new URLSearchParams({
      west: view.west.toFixed(2),
      south: view.south.toFixed(2),
      east: view.east.toFixed(2),
      north: view.north.toFixed(2),
    });
    try {
      const placeRes = await fetch(`/api/placements?${placeQuery}`, { cache: 'no-store' });
      const placeBody = await placeRes.json().catch(() => ({}));
      const rows = Array.isArray(placeBody.neighborhoods) ? placeBody.neighborhoods : [];
      setNeighborhoods(rows.flatMap((row: { hex?: unknown; phones?: unknown }) => (
        typeof row.hex === 'string' && typeof row.phones === 'number' ? [{ hex: row.hex, phones: row.phones }] : []
      )));
      setPlacementsLoaded(true);
    } catch {
      setNeighborhoods([]);
      setPlacementsLoaded(true);
    }

    const headers: Record<string, string> = { 'content-type': 'application/json' };
    if (token) headers.authorization = `Bearer ${token}`;
    try {
      const feedRes = await fetch('/api/data-nest/feeds', {
        method: 'POST',
        headers,
        body: JSON.stringify({ lat: 39.06, lon: -108.55, radiusKm: 80 }),
      });
      if (feedRes.ok) {
        const feedBody = await feedRes.json().catch(() => ({}));
        const items = Array.isArray(feedBody.items) ? feedBody.items : [];
        setPoints(items.flatMap((item: { id?: unknown; lat?: unknown; lon?: unknown; layer?: unknown; kind?: unknown }) => {
          if (typeof item.lat !== 'number' || typeof item.lon !== 'number') return [];
          return [{
            id: typeof item.id === 'string' ? item.id : `${item.lat},${item.lon}`,
            lat: item.lat,
            lon: item.lon,
            kind: typeof item.layer === 'string' ? item.layer : typeof item.kind === 'string' ? item.kind : 'feed',
          }];
        }));
        setFeedNote(items.length ? `${items.length} live feed items.` : 'Live feeds answered with no located items. This is not an all-clear.');
        setFeedsLoaded(true);
        return;
      }
    } catch {
      /* ring fallback below uses the same live loaders */
    }

    try {
      const ringRes = await fetch('/api/landing-stone/cockpit/ring?lat=39.06&lon=-108.55', { cache: 'no-store' });
      const ringBody = await ringRes.json().catch(() => ({}));
      const items = Array.isArray(ringBody.items) ? ringBody.items : [];
      setPoints(items.flatMap((item: { id?: unknown; lat?: unknown; lon?: unknown; layer?: unknown }) => {
        if (typeof item.lat !== 'number' || typeof item.lon !== 'number') return [];
        return [{
          id: typeof item.id === 'string' ? item.id : `${item.lat},${item.lon}`,
          lat: item.lat,
          lon: item.lon,
          kind: typeof item.layer === 'string' ? item.layer : 'feed',
        }];
      }));
      setFeedNote(ringRes.ok
        ? (items.length ? `${items.length} live feed items from the cockpit ring.` : 'Live feeds answered with no located items. This is not an all-clear.')
        : 'Live feeds did not answer.');
    } catch {
      setPoints([]);
      setFeedNote('Live feeds did not answer.');
    }
    setFeedsLoaded(true);
  }, [token]);

  useEffect(() => {
    void loadLive();
    const timer = window.setInterval(() => { void loadLive(); }, 30000);
    return () => window.clearInterval(timer);
  }, [loadLive]);

  useEffect(() => {
    fetch('/api/landing-stone/slots', { cache: 'no-store' }).then(async (res) => {
      const body = await res.json().catch(() => ({}));
      setSlots(Array.isArray(body.slots) ? body.slots : []);
    }).catch(() => setSlots([]));
    fetch('/api/data-nest/continuity', { cache: 'no-store' }).then(async (res) => {
      const body = await res.json().catch(() => ({}));
      setLights(res.ok ? body : null);
    }).catch(() => setLights(null));
    fetch('/api/landing-stone/cockpit', {
      cache: 'no-store',
      headers: token ? { authorization: `Bearer ${token}` } : {},
    }).then(async (res) => {
      const body = await res.json().catch(() => ({}));
      setSteward({ signedIn: Boolean(token), steward: body.steward === true });
      if (body.lights) setLights(body.lights);
    }).catch(() => undefined);
  }, [token]);

  useEffect(() => {
    const nav = navigator as Navigator & { connection?: { effectiveType?: string; downlink?: number; rtt?: number; saveData?: boolean } };
    const apply = () => setMode(detectOperatingMode(readConnectionHint(nav)));
    apply();
    window.addEventListener('online', apply);
    window.addEventListener('offline', apply);
    return () => {
      window.removeEventListener('online', apply);
      window.removeEventListener('offline', apply);
    };
  }, []);

  const cells = useMemo(() => cellsFromLiveData(points, neighborhoods), [points, neighborhoods]);
  const hexes = useMemo(() => hexFeatureCollection(cells).features, [cells]);
  const empty = emptyLiveMessage({ feedsLoaded, placementsLoaded, hexCount: hexes.length });
  const seats = hudSeats(slots, steward);
  const badge = continuityBadge(mode);
  const consensus = lightLamp(lights?.consensus?.state, 'PENDING');
  const feedHealth = lightLamp(lights?.feed_health?.state, 'PENDING');
  const chain = lightLamp(lights?.chain_integrity?.state, 'PENDING');

  return (
    <section
      className={`${embedded ? 'relative h-full min-h-[80vh]' : 'fixed inset-0 z-50'} overflow-hidden bg-[#05080f] text-[#f2e2c4]`}
      aria-label="3D compass ui.view"
    >
      <CompassMap hexes={hexes} bearing={bearing} resetNorthKey={resetNorthKey} onBearing={setBearing} />

      <div className="pointer-events-none absolute inset-0">
        <div className="compass-bezel absolute left-1/2 top-[46%] aspect-square h-[min(86vw,78%)] -translate-x-1/2 -translate-y-1/2 rounded-full border-[10px] border-[#8a6230]" />
        <div className="absolute left-1/2 top-[46%] aspect-square h-[min(80vw,72%)] -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#C9943A]/50" />

        {seats.map((seat) => (
          <p
            key={seat.cardinal}
            className={`hud-chip absolute font-mono text-[10px] tracking-[0.14em] text-[#C9943A] sm:text-xs ${seatClass(seat.cardinal)}`}
          >
            {seat.cardinal} - {seat.name}
            <span className="mt-0.5 block text-[9px] tracking-normal text-[#f2e2c4]">{seat.status}</span>
          </p>
        ))}

        <button
          type="button"
          className="pointer-events-auto absolute left-1/2 top-[52%] flex h-28 w-10 -translate-x-1/2 items-start justify-center"
          style={{ transform: `translateX(-50%) rotate(${-bearing}deg)`, transformOrigin: '50% 100%' }}
          onClick={() => setResetNorthKey((value) => value + 1)}
          aria-label="Reset compass bearing to north"
        >
          <span className="block h-24 w-0 border-l-[7px] border-r-[7px] border-b-[88px] border-l-transparent border-r-transparent border-b-[#e0b15a] drop-shadow-[0_0_8px_rgba(224,177,90,0.8)]" />
        </button>

        <div className="absolute inset-x-[10%] bottom-[4.6rem] text-center">
          <svg viewBox="0 0 320 54" className="mx-auto w-full max-w-md" aria-hidden="true">
            <path d="M24 10 Q160 58 296 10" fill="none" stroke="#C9943A" strokeWidth="2" />
          </svg>
          <div className="-mt-8 grid grid-cols-3 gap-1 px-2 font-mono text-[9px] tracking-[0.08em] text-[#C9943A] sm:text-[11px]">
            <p className="hud-chip">CONSENSUS<br /><span className="text-[#f2e2c4]">{consensus}</span></p>
            <p className="hud-chip">FEED HEALTH<br /><span className="text-[#f2e2c4]">{feedHealth}</span></p>
            <p className="hud-chip">CHAIN INTEGRITY<br /><span className="text-[#f2e2c4]">{chain}</span></p>
          </div>
          <p className="hud-chip mx-auto mt-1 inline-flex font-mono text-xs tracking-[0.16em] text-white">Online / Degraded / Dark · {badge}</p>
        </div>
      </div>

      <div className="pointer-events-auto absolute left-3 right-3 top-3 flex items-start justify-between gap-2">
        <div className="hud-chip max-w-[80%]">
          <p className="font-mono text-[10px] tracking-[0.16em] text-[#C9943A]">UI.VIEW · {GRAND_JUNCTION.name}</p>
          <p className="text-xs text-[#f2e2c4]">{empty || `${hexes.length} live hexes. ${feedNote}`}</p>
        </div>
        {onClose && (
          <button type="button" className="min-h-11 rounded-full border border-[#C9943A]/60 bg-black/60 px-3 text-sm" onClick={onClose}>
            Close 3D
          </button>
        )}
      </div>

      <nav className="pointer-events-auto absolute bottom-2 left-2 right-2 grid grid-cols-4 gap-1" aria-label="Cockpit links">
        <a className="inline-flex min-h-11 items-center justify-center rounded-full border border-[#C9943A]/40 bg-black/70 px-1 text-[10px] text-[#C9943A]" href="/age-gate">Age Gate</a>
        <a className="inline-flex min-h-11 items-center justify-center rounded-full border border-[#C9943A]/40 bg-black/70 px-1 text-[10px] text-[#C9943A]" href="/drone">Drone</a>
        <a className="inline-flex min-h-11 items-center justify-center rounded-full border border-[#C9943A]/40 bg-black/70 px-1 text-[10px] text-[#C9943A]" href="/landing-stone/cockpit">Cockpit</a>
        <a className="inline-flex min-h-11 items-center justify-center rounded-full border border-[#C9943A]/40 bg-black/70 px-1 text-[10px] text-[#C9943A]" href="/data-nest">Data Nest</a>
      </nav>
    </section>
  );
}

function seatClass(cardinal: 'N' | 'E' | 'W' | 'S'): string {
  if (cardinal === 'N') return 'left-1/2 top-[11%] -translate-x-1/2 text-center';
  if (cardinal === 'S') return 'bottom-[22%] left-1/2 -translate-x-1/2 text-center';
  if (cardinal === 'W') return 'left-[6%] top-[46%] -translate-y-1/2 text-left';
  return 'right-[6%] top-[46%] -translate-y-1/2 text-right';
}
