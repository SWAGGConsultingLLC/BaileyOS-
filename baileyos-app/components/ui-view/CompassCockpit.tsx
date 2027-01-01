'use client';

import dynamic from 'next/dynamic';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { detectOperatingMode, readConnectionHint } from '@/lib/drone/continuity';
import { coarsen } from '@/lib/data-nest/geo';
import { browserSupabase, suiteSupabase } from '@/lib/supabaseBrowser';
import {
  cellsFromLiveData,
  emptyLiveMessage,
  hexFeatureCollection,
  pointsByHex,
  type LivePoint,
  type PlacementNeighborhood,
} from '@/lib/ui-view/hexGrid';
import { continuityBadge, hudSeats, lightLamp, type SlotStatus } from '@/lib/ui-view/hud';
import {
  DEFAULT_RADIUS_KM,
  clampRadiusKm,
  defaultCenter,
  filterSignals,
  formatBearing,
  hudPlaceLabel,
  liveSignalCountLabel,
  matchPlaceChip,
  viewBoxForRadius,
  type SearchCenter,
} from '@/lib/ui-view/search';
import {
  REFRESH_MS,
  changedHexIds,
  formatLocalStamp,
  nextBackoffMs,
  realtimeConfigured,
  shouldPauseStream,
  streamStatus,
} from '@/lib/ui-view/stream';
import {
  clearLocationLock,
  readLocationLock,
  writeLocationLock,
} from '@/lib/ui-view/locationLock';
import { hexInspect, type HexInspect } from '@/lib/ui-view/inspect';
import { memberFrame } from '@/lib/landing-stone/memberFrame';
import { HexInspector } from './HexInspector';
import { SignalFinderBar } from './SignalFinderBar';

const CompassMap = dynamic(() => import('./CompassMap'), { ssr: false });

type Lights = {
  consensus?: { state?: string };
  feed_health?: { state?: string };
  chain_integrity?: { state?: string };
};

type FeedItem = {
  id?: unknown;
  lat?: unknown;
  lon?: unknown;
  layer?: unknown;
  kind?: unknown;
  title?: unknown;
  sourceUrl?: unknown;
  sourceName?: unknown;
  issuedAt?: unknown;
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
  const [flyKey, setFlyKey] = useState(0);
  const [alignBearing, setAlignBearing] = useState<number | null>(null);
  const [center, setCenter] = useState<SearchCenter>(defaultCenter);
  const [homeCenter, setHomeCenter] = useState<SearchCenter>(defaultCenter);
  const [radiusKm, setRadiusKm] = useState(DEFAULT_RADIUS_KM);
  const [points, setPoints] = useState<LivePoint[]>([]);
  const [neighborhoods, setNeighborhoods] = useState<PlacementNeighborhood[]>([]);
  const [feedsLoaded, setFeedsLoaded] = useState(false);
  const [placementsLoaded, setPlacementsLoaded] = useState(false);
  const [feedNote, setFeedNote] = useState('Waiting for live feeds.');
  const [slots, setSlots] = useState<SlotStatus[]>([]);
  const [lights, setLights] = useState<Lights | null>(null);
  const [steward, setSteward] = useState({ signedIn: Boolean(token), steward: false });
  const [mode, setMode] = useState('online');
  const [searchOpen, setSearchOpen] = useState(false);
  const [placeQuery, setPlaceQuery] = useState('');
  const [signalQuery, setSignalQuery] = useState('');
  const [category, setCategory] = useState<string | null>(null);
  const [locked, setLocked] = useState(false);
  const [locError, setLocError] = useState<string | null>(null);
  const [lookupBusy, setLookupBusy] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);
  const [lastFetchOk, setLastFetchOk] = useState<boolean | null>(null);
  const [failures, setFailures] = useState(0);
  const [realtimeOn, setRealtimeOn] = useState(false);
  const [pulseUntil, setPulseUntil] = useState<Record<string, number>>({});
  const [selectedHex, setSelectedHex] = useState<string | null>(null);
  const previousCells = useRef<{ hex: string; count: number; kinds: string }[]>([]);
  const loadLiveRef = useRef<() => Promise<void>>(async () => undefined);

  const applyCenter = useCallback((next: SearchCenter, fly = true) => {
    setCenter(next);
    setSelectedHex(null);
    if (fly) setFlyKey((value) => value + 1);
  }, []);

  const loadLive = useCallback(async () => {
    const view = viewBoxForRadius(center, radiusKm);
    const placeQueryParams = new URLSearchParams({
      west: view.west.toFixed(2),
      south: view.south.toFixed(2),
      east: view.east.toFixed(2),
      north: view.north.toFixed(2),
    });
    let placeOk = false;
    try {
      const placeRes = await fetch(`/api/placements?${placeQueryParams}`, { cache: 'no-store' });
      const placeBody = await placeRes.json().catch(() => ({}));
      const rows = Array.isArray(placeBody.neighborhoods) ? placeBody.neighborhoods : [];
      setNeighborhoods(rows.flatMap((row: { hex?: unknown; phones?: unknown }) => (
        typeof row.hex === 'string' && typeof row.phones === 'number' ? [{ hex: row.hex, phones: row.phones }] : []
      )));
      placeOk = placeRes.ok;
      setPlacementsLoaded(true);
    } catch {
      setNeighborhoods([]);
      setPlacementsLoaded(true);
    }

    const headers: Record<string, string> = { 'content-type': 'application/json' };
    if (token) headers.authorization = `Bearer ${token}`;
    let feedOk = false;
    try {
      const feedRes = await fetch('/api/data-nest/feeds', {
        method: 'POST',
        headers,
        body: JSON.stringify({ lat: center.lat, lon: center.lon, radiusKm }),
      });
      if (feedRes.ok) {
        const feedBody = await feedRes.json().catch(() => ({}));
        const items = Array.isArray(feedBody.items) ? feedBody.items as FeedItem[] : [];
        setPoints(pointsFromItems(items));
        setFeedNote(items.length ? `${items.length} live feed items.` : 'Live feeds answered with no located items. This is not an all-clear.');
        setFeedsLoaded(true);
        feedOk = true;
      }
    } catch {
      /* ring fallback below uses the same live loaders */
    }

    if (!feedOk) {
      try {
        const ringRes = await fetch(`/api/landing-stone/cockpit/ring?lat=${center.lat}&lon=${center.lon}&radiusKm=${radiusKm}`, { cache: 'no-store' });
        const ringBody = await ringRes.json().catch(() => ({}));
        const items = Array.isArray(ringBody.items) ? ringBody.items as FeedItem[] : [];
        setPoints(pointsFromItems(items));
        setFeedNote(ringRes.ok
          ? (items.length ? `${items.length} live feed items from the cockpit ring.` : 'Live feeds answered with no located items. This is not an all-clear.')
          : 'Live feeds did not answer.');
        feedOk = ringRes.ok;
      } catch {
        setPoints([]);
        setFeedNote('Live feeds did not answer.');
      }
      setFeedsLoaded(true);
    }

    const ok = placeOk || feedOk;
    setLastFetchOk(ok);
    setFailures((count) => (ok ? 0 : count + 1));
    if (ok) setUpdatedAt(Date.now());
  }, [center, radiusKm, token]);

  loadLiveRef.current = loadLive;

  useEffect(() => {
    const lock = readLocationLock(typeof window === 'undefined' ? null : window.localStorage);
    if (!lock) return;
    setLocked(true);
    applyCenter({ lat: lock.lat, lon: lock.lon, name: 'coarsened area locked', source: 'lock' }, false);
  }, [applyCenter]);

  useEffect(() => {
    if (!token) return;
    let stop = false;
    fetch('/api/landing-stone/workspace', {
      cache: 'no-store',
      credentials: 'include',
      headers: { authorization: `Bearer ${token}` },
    }).then(async (res) => {
      const body = await res.json().catch(() => ({}));
      if (stop || !res.ok) return;
      const frame = memberFrame(body.nest?.place || null);
      const next: SearchCenter = frame.fallback
        ? defaultCenter()
        : { lat: frame.lat, lon: frame.lon, name: frame.label, source: 'lookup' };
      setHomeCenter(next);
      const lock = readLocationLock(typeof window === 'undefined' ? null : window.localStorage);
      if (!lock) applyCenter(next, false);
    }).catch(() => undefined);
    return () => { stop = true; };
  }, [token, applyCenter]);

  useEffect(() => {
    void loadLive();
  }, [loadLive]);

  useEffect(() => {
    let timer = 0;
    const tick = () => {
      const online = typeof navigator === 'undefined' ? true : navigator.onLine;
      if (shouldPauseStream(document.hidden, online)) {
        timer = window.setTimeout(tick, REFRESH_MS);
        return;
      }
      void loadLiveRef.current().finally(() => {
        timer = window.setTimeout(tick, nextBackoffMs(failures));
      });
    };
    timer = window.setTimeout(tick, nextBackoffMs(failures));
    return () => window.clearTimeout(timer);
  }, [failures]);

  useEffect(() => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!realtimeConfigured(url, key)) {
      setRealtimeOn(false);
      return;
    }
    const client = suiteSupabase() || browserSupabase();
    if (!client) {
      setRealtimeOn(false);
      return;
    }
    const channel = client
      .channel('ui-view-placements')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'placements' }, () => {
        if (shouldPauseStream(document.hidden, navigator.onLine)) return;
        void loadLiveRef.current();
      })
      .subscribe((status) => {
        setRealtimeOn(status === 'SUBSCRIBED');
      });
    return () => {
      setRealtimeOn(false);
      void client.removeChannel(channel);
    };
  }, []);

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
      setSteward({ signedIn: Boolean(token), steward: res.ok && body.steward === true });
      if (res.ok && body.lights) setLights(body.lights);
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

  const visiblePoints = useMemo(() => {
    const signals = points.map((point) => ({
      ...point,
      title: point.title || point.kind,
      layer: point.layer || point.kind,
    }));
    return filterSignals(signals, signalQuery, category);
  }, [points, signalQuery, category]);

  const visibleNeighborhoods = useMemo(() => {
    if (category && category !== 'placement') return [];
    if (!signalQuery.trim()) return neighborhoods;
    const needle = signalQuery.trim().toLowerCase();
    return neighborhoods.filter((row) => row.hex.toLowerCase().includes(needle) || 'placement'.includes(needle));
  }, [neighborhoods, signalQuery, category]);

  const cells = useMemo(() => cellsFromLiveData(visiblePoints, visibleNeighborhoods), [visiblePoints, visibleNeighborhoods]);
  const grouped = useMemo(() => pointsByHex(visiblePoints), [visiblePoints]);

  useEffect(() => {
    const seeds = cells.map((cell) => ({ hex: cell.hex, count: cell.count, kinds: cell.kinds.join(',') }));
    const changed = changedHexIds(previousCells.current, seeds);
    previousCells.current = seeds;
    if (!changed.length || !updatedAt) return;
    const until = Date.now() + 4500;
    setPulseUntil((current) => {
      const next = { ...current };
      for (const hex of changed) next[hex] = until;
      return next;
    });
  }, [cells, updatedAt]);

  const pulsing = useMemo(() => {
    const now = Date.now();
    return Object.entries(pulseUntil).flatMap(([hex, until]) => (until > now ? [hex] : []));
  }, [pulseUntil, updatedAt, cells]);

  useEffect(() => {
    if (!Object.keys(pulseUntil).length) return;
    const timer = window.setTimeout(() => {
      const now = Date.now();
      setPulseUntil((current) => Object.fromEntries(Object.entries(current).filter(([, until]) => until > now)));
    }, 4600);
    return () => window.clearTimeout(timer);
  }, [pulseUntil]);

  const hexes = useMemo(() => hexFeatureCollection(cells, pulsing).features, [cells, pulsing]);
  const empty = emptyLiveMessage({ feedsLoaded, placementsLoaded, hexCount: hexes.length });
  const seats = hudSeats(slots, steward);
  const badge = continuityBadge(mode);
  const consensus = lightLamp(lights?.consensus?.state, 'PENDING');
  const feedHealth = lightLamp(lights?.feed_health?.state, 'PENDING');
  const chain = lightLamp(lights?.chain_integrity?.state, 'PENDING');
  const configured = realtimeConfigured(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  const status = streamStatus({
    online: mode !== 'dark',
    degradedLink: mode === 'degraded',
    realtimeConfigured: configured,
    realtimeSubscribed: realtimeOn,
    lastFetchOk,
    consecutiveFailures: failures,
  });
  const matchCount = visiblePoints.length + visibleNeighborhoods.length;

  const readout: HexInspect | null = useMemo(() => {
    if (!selectedHex) return null;
    const cell = cells.find((row) => row.hex === selectedHex);
    const signals = (grouped.get(selectedHex) || []).map((point) => ({
      id: point.id,
      title: point.title || point.kind,
      kind: point.kind,
      sourceUrl: point.sourceUrl,
      sourceName: point.sourceName,
      issuedAt: point.issuedAt,
    }));
    return hexInspect({
      hex: selectedHex,
      count: cell?.count || signals.length,
      kinds: cell?.kinds || [],
      center,
      signals,
      updatedAt,
    });
  }, [selectedHex, cells, grouped, center, updatedAt]);

  async function lookupPlace() {
    const chip = matchPlaceChip(placeQuery);
    if (chip) {
      setLocked(false);
      clearLocationLock(window.localStorage);
      applyCenter(chip);
      setLocError(null);
      return;
    }
    if (placeQuery.trim().length < 3) {
      setLocError('Type a place or street address.');
      return;
    }
    setLookupBusy(true);
    try {
      const res = await fetch('/api/data-nest/place', {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: token ? `Bearer ${token}` : '' },
        body: JSON.stringify({ query: placeQuery }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || typeof data.lat !== 'number' || typeof data.lon !== 'number') {
        setLocError(typeof data.error === 'string' ? data.error : 'No match. Try a place chip or a street address.');
        return;
      }
      const cell = coarsen(data.lat, data.lon);
      setLocked(false);
      clearLocationLock(window.localStorage);
      applyCenter({
        lat: cell.lat,
        lon: cell.lon,
        name: typeof data.label === 'string' ? data.label : 'matched place',
        source: 'lookup',
      });
      setLocError(null);
    } catch {
      setLocError('Place lookup did not answer.');
    } finally {
      setLookupBusy(false);
    }
  }

  function lockLocation() {
    if (!navigator.geolocation) {
      setLocError('Location is not available in this browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition((pos) => {
      const lock = writeLocationLock(window.localStorage, pos.coords.latitude, pos.coords.longitude);
      if (!lock) {
        setLocError('The location fix could not be coarsened.');
        return;
      }
      setLocked(true);
      setLocError(null);
      applyCenter({ lat: lock.lat, lon: lock.lon, name: 'coarsened area locked', source: 'lock' });
    }, () => setLocError('Location permission was declined. Pick a place chip or type an address.'), {
      enableHighAccuracy: false,
      maximumAge: 15000,
      timeout: 15000,
    });
  }

  function unlockLocation() {
    clearLocationLock(window.localStorage);
    setLocked(false);
    applyCenter(homeCenter);
  }

  return (
    <section
      className={`${embedded ? 'relative h-full min-h-[80vh]' : 'fixed inset-0 z-50'} overflow-hidden bg-[#05080f] text-[#f2e2c4] ${searchOpen ? 'ui-view-search-open' : ''}`}
      aria-label="3D compass ui.view"
    >
      <CompassMap
        hexes={hexes}
        bearing={bearing}
        resetNorthKey={resetNorthKey}
        flyKey={flyKey}
        center={center}
        alignBearing={alignBearing}
        onBearing={setBearing}
        onHexClick={setSelectedHex}
      />

      <div className="pointer-events-none absolute inset-0">
        <div className="compass-bezel absolute left-1/2 top-[40%] aspect-square h-[min(78vw,62%)] -translate-x-1/2 -translate-y-1/2 rounded-full border-[10px] border-[#8a6230]" />
        <div className="absolute left-1/2 top-[40%] aspect-square h-[min(72vw,56%)] -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#C9943A]/50" />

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
          className="pointer-events-auto absolute left-1/2 top-[46%] flex h-28 w-10 -translate-x-1/2 items-start justify-center"
          style={{ transform: `translateX(-50%) rotate(${-bearing}deg)`, transformOrigin: '50% 100%' }}
          onClick={() => setResetNorthKey((value) => value + 1)}
          aria-label="Reset compass bearing to north"
        >
          <span className="block h-24 w-0 border-l-[7px] border-r-[7px] border-b-[88px] border-l-transparent border-r-transparent border-b-[#e0b15a] drop-shadow-[0_0_8px_rgba(224,177,90,0.8)]" />
        </button>

        <div className={`absolute inset-x-[8%] bottom-[12.2rem] text-center sm:bottom-[12.4rem] ${searchOpen ? 'hidden sm:block' : ''}`}>
          <div className="grid grid-cols-3 gap-1 px-2 font-mono text-[9px] tracking-[0.08em] text-[#C9943A] sm:text-[11px]">
            <p className="hud-chip">CONSENSUS<br /><span className="text-[#f2e2c4]">{consensus}</span></p>
            <p className="hud-chip">FEED HEALTH<br /><span className="text-[#f2e2c4]">{feedHealth}</span></p>
            <p className="hud-chip">CHAIN<br /><span className="text-[#f2e2c4]">{chain}</span></p>
          </div>
        </div>
      </div>

      <div className="pointer-events-auto absolute left-3 right-3 top-3 flex items-start justify-between gap-2">
        <div className="hud-chip max-w-[92%] sm:max-w-[70%]">
          <p className="font-mono text-[10px] tracking-[0.16em] text-[#C9943A]">UI.VIEW · {hudPlaceLabel(center)}</p>
          <p className="text-[11px] text-[#f2e2c4]">{empty || `${hexes.length} live hexes. ${feedNote}`}</p>
          <p className="text-[11px] text-[#C9943A]">Bearing {formatBearing(bearing)} · {liveSignalCountLabel(matchCount)}</p>
          <p className="font-mono text-[10px] tracking-[0.12em] text-white">{status} · {badge} · {formatLocalStamp(updatedAt)}</p>
        </div>
        {onClose && (
          <button type="button" className="min-h-11 rounded-full border border-[#C9943A]/60 bg-black/60 px-3 text-sm" onClick={onClose}>
            Close 3D
          </button>
        )}
      </div>

      <div className="pointer-events-auto absolute inset-x-2 bottom-[3.5rem] z-10 flex flex-col gap-1">
        {readout && (
          <HexInspector
            readout={readout}
            onClose={() => setSelectedHex(null)}
            onAlign={() => {
              setAlignBearing(null);
              window.setTimeout(() => {
                setAlignBearing(readout.bearingDeg);
                setBearing(readout.bearingDeg);
              }, 0);
            }}
          />
        )}
        {visiblePoints.length > 0 && (
          <div className="flex max-w-xl gap-1 overflow-x-auto">
            {visiblePoints.slice(0, 8).map((point) => (
              <button
                key={point.id}
                type="button"
                className="min-h-11 shrink-0 rounded-full border border-[#C9943A]/40 bg-black/70 px-3 text-[11px] text-[#f2e2c4]"
                onClick={() => {
                  const hex = cellsFromLiveData([point], [])[0]?.hex;
                  if (hex) setSelectedHex(hex);
                }}
              >
                {point.title || point.kind}
              </button>
            ))}
          </div>
        )}
        <SignalFinderBar
          open={searchOpen}
          query={signalQuery}
          placeQuery={placeQuery}
          radiusKm={radiusKm}
          category={category}
          locked={locked}
          locError={locError}
          busy={lookupBusy}
          center={center}
          resultCount={matchCount}
          onToggle={() => setSearchOpen((value) => !value)}
          onQuery={setSignalQuery}
          onPlaceQuery={setPlaceQuery}
          onRadius={(value) => setRadiusKm(clampRadiusKm(value))}
          onCategory={setCategory}
          onChip={(name) => {
            const chip = matchPlaceChip(name);
            if (!chip) return;
            setLocked(false);
            clearLocationLock(window.localStorage);
            setPlaceQuery(name);
            applyCenter(chip);
          }}
          onLookup={() => { void lookupPlace(); }}
          onLock={lockLocation}
          onUnlock={unlockLocation}
        />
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

function pointsFromItems(items: FeedItem[]): LivePoint[] {
  return items.flatMap((item) => {
    if (typeof item.lat !== 'number' || typeof item.lon !== 'number') return [];
    return [{
      id: typeof item.id === 'string' ? item.id : `${item.lat},${item.lon}`,
      lat: item.lat,
      lon: item.lon,
      kind: typeof item.layer === 'string' ? item.layer : typeof item.kind === 'string' ? item.kind : 'feed',
      title: typeof item.title === 'string' ? item.title : undefined,
      layer: typeof item.layer === 'string' ? item.layer : undefined,
      sourceUrl: typeof item.sourceUrl === 'string' ? item.sourceUrl : undefined,
      sourceName: typeof item.sourceName === 'string' ? item.sourceName : undefined,
      issuedAt: typeof item.issuedAt === 'string' ? item.issuedAt : null,
    }];
  });
}

function seatClass(cardinal: 'N' | 'E' | 'W' | 'S'): string {
  if (cardinal === 'N') return 'left-1/2 top-[20%] -translate-x-1/2 text-center sm:left-1/2 sm:top-[7%]';
  if (cardinal === 'S') return 'bottom-[33%] left-1/2 -translate-x-1/2 text-center';
  if (cardinal === 'W') return 'left-[6%] top-[40%] -translate-y-1/2 text-left';
  return 'right-[6%] top-[40%] -translate-y-1/2 text-right';
}
