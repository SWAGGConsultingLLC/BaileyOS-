'use client';

import React from 'react';
import {
  PLACE_CHIPS,
  RADIUS_BANDS_KM,
  SIGNAL_CATEGORIES,
  type SearchCenter,
} from '@/lib/ui-view/search';

export function SignalFinderBar({
  open,
  query,
  placeQuery,
  radiusKm,
  category,
  locked,
  locError,
  busy,
  center,
  resultCount,
  onToggle,
  onQuery,
  onPlaceQuery,
  onRadius,
  onCategory,
  onChip,
  onLookup,
  onLock,
  onUnlock,
}: {
  open: boolean;
  query: string;
  placeQuery: string;
  radiusKm: number;
  category: string | null;
  locked: boolean;
  locError: string | null;
  busy: boolean;
  center: SearchCenter;
  resultCount: number;
  onToggle: () => void;
  onQuery: (value: string) => void;
  onPlaceQuery: (value: string) => void;
  onRadius: (value: number) => void;
  onCategory: (value: string | null) => void;
  onChip: (name: string) => void;
  onLookup: () => void;
  onLock: () => void;
  onUnlock: () => void;
}) {
  return (
    <div className="pointer-events-auto w-full">
      <button
        type="button"
        className={`${open ? 'hidden' : 'inline-flex'} mb-1 min-h-11 items-center rounded-full border border-[#C9943A]/60 bg-black/70 px-3 font-mono text-[11px] tracking-[0.14em] text-[#C9943A] sm:hidden`}
        onClick={onToggle}
        aria-expanded={open}
      >
        Signal Finder search
      </button>
      <div className={`${open ? 'block' : 'hidden'} rounded-2xl border border-[#C9943A]/40 bg-black/80 p-2 sm:block`}>
        <button
          type="button"
          className="mb-1 inline-flex min-h-11 items-center rounded-full border border-[#C9943A]/60 px-3 font-mono text-[11px] tracking-[0.14em] text-[#C9943A] sm:hidden"
          onClick={onToggle}
        >
          Signal Finder hide
        </button>
        <div className="flex flex-wrap items-center gap-1">
          <p className="mr-1 hidden font-mono text-[10px] tracking-[0.16em] text-[#C9943A] sm:block">SIGNAL FINDER</p>
          <label className="sr-only" htmlFor="ui-view-place">Place or address</label>
          <input
            id="ui-view-place"
            value={placeQuery}
            onChange={(event) => onPlaceQuery(event.target.value)}
            placeholder="Place or street address"
            className="min-h-11 min-w-[10rem] flex-1 rounded-full border border-[#C9943A]/40 bg-transparent px-3 text-sm text-[#f2e2c4]"
          />
          <button type="button" className="min-h-11 rounded-full border border-[#C9943A]/60 px-3 text-sm" onClick={onLookup} disabled={busy}>
            Find
          </button>
          <label className="sr-only" htmlFor="ui-view-radius">Radius</label>
          <select
            id="ui-view-radius"
            className="min-h-11 rounded-full border border-[#C9943A]/40 bg-black/70 px-2 text-sm"
            value={radiusKm}
            onChange={(event) => onRadius(Number(event.target.value))}
          >
            {RADIUS_BANDS_KM.map((band) => (
              <option key={band} value={band}>{band} km</option>
            ))}
          </select>
          {locked ? (
            <button type="button" className="min-h-11 rounded-full border border-[#C9943A]/60 px-3 text-sm" onClick={onUnlock}>
              Unlock location
            </button>
          ) : (
            <button type="button" className="min-h-11 rounded-full bg-[#C9943A] px-3 text-sm font-semibold text-black" onClick={onLock}>
              Lock my location
            </button>
          )}
          <label className="sr-only" htmlFor="ui-view-signal">Filter live signals</label>
          <input
            id="ui-view-signal"
            value={query}
            onChange={(event) => onQuery(event.target.value)}
            placeholder="Filter live signals"
            className="min-h-11 w-40 shrink-0 rounded-full border border-[#C9943A]/40 bg-transparent px-3 text-sm text-[#f2e2c4]"
          />
        </div>
        <div className="mt-1 flex gap-1 overflow-x-auto pb-1">
          {PLACE_CHIPS.map((place) => (
            <button
              key={place.name}
              type="button"
              className={`min-h-11 shrink-0 rounded-full px-3 text-[11px] ${center.name === place.name && center.source !== 'lock' ? 'bg-[#C9943A] text-black' : 'border border-[#C9943A]/40 text-[#C9943A]'}`}
              onClick={() => onChip(place.name)}
            >
              {place.name}
            </button>
          ))}
          <button
            type="button"
            className={`min-h-11 shrink-0 rounded-full px-3 text-[11px] ${category == null ? 'bg-[#C9943A] text-black' : 'border border-[#C9943A]/40 text-[#C9943A]'}`}
            onClick={() => onCategory(null)}
          >
            all
          </button>
          {SIGNAL_CATEGORIES.map((name) => (
            <button
              key={name}
              type="button"
              className={`min-h-11 shrink-0 rounded-full px-3 text-[11px] ${category === name ? 'bg-[#C9943A] text-black' : 'border border-[#C9943A]/40 text-[#C9943A]'}`}
              onClick={() => onCategory(name)}
            >
              {name}
            </button>
          ))}
        </div>
        <p className="mt-1 hidden text-[11px] text-[#f2e2c4] sm:block">{resultCount} matching live signals. Coarsened lock lasts at most 28 days.</p>
        {locError && <p className="mt-1 text-[11px] text-amber-100">{locError}</p>}
      </div>
    </div>
  );
}
